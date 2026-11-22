"""Produit `macro_series_keys_2026_11_22.json` et `macro_series_2026_11_22.json` du front.

Copié ici pour la traçabilité ; il ne tourne PAS depuis le front. Lancé depuis
la racine de `finterminal-back` (`main` au 2026-11-22, `03671a4`) :

    .venv/Scripts/python <ce fichier> <json des clés> <json des corps>

LES CLÉS : lues dans le registre du back lui-même — `FredClient.SERIES`,
`LABELS`, `NOTES` et `macro_extended.spec_for` (unité, fréquence) pour les
États-Unis, `EcbClient.SERIES` et `LABELS` pour la zone euro, dans l'ordre du
back. Aucune clé n'est tapée à la main côté front.

LES CORPS sortent des VRAIES routes `macro_series` et `macro_series_eu`
(`app/routes/macro.py`) :

- zone euro : le VRAI `EcbClient` (réseau réel, API SDMX de la BCE) ;
- FRED : le VRAI `FredClient` (sa `get_series_observations`, son cache), seul
  l'appel HTTP (`FredClient._get`) est remplacé — le poste n'a pas de
  `FRED_API_KEY` (doctrine du back). Chaque requête est relue sur l'export
  PUBLIC `fredgraph.csv` (même base, sans clé, lu par `curl_cffi`), avec la
  même question : `cosd`/`coed` pour les bornes, `transformation` pour
  `units`, `fq`/`fam` pour la fréquence et l'agrégation. La réponse est rendue
  à `_get` sous la forme `series/observations` de l'API : plus récentes
  d'abord, coupées à `limit`, une case vide de l'export rendue `"."` comme le
  fait l'API. Les champs `realtime_start`/`realtime_end` de l'API ne sont pas
  dans l'export : le front ne les lit pas.

Les refus (400 clé inconnue, 422 de la route, 422 de FastAPI) passent par
HTTP, par l'application FastAPI montée avec le vrai routeur, sans client
(la validation précède tout appel).
"""

import asyncio
import csv
import io
import json
import os
import sys
from datetime import date
from types import SimpleNamespace

sys.path.insert(0, os.getcwd())

from curl_cffi import requests as cffi
from fastapi import FastAPI, HTTPException
from fastapi.testclient import TestClient

from app.cache import Cache
from app.routes import macro as routes
from app.services import macro_extended as mx
from app.services.ecb import EcbClient
from app.services.fred import FredClient

# `frequency` de l'API -> `fq` de l'export (seules celles rejouées ici).
FQ = {"m": "Monthly", "q": "Quarterly", "a": "Annual"}


def read_fredgraph(params):
    query = {"id": params["series_id"]}
    if "observation_start" in params:
        query["cosd"] = params["observation_start"]
    if "observation_end" in params:
        query["coed"] = params["observation_end"]
    if "units" in params:
        query["transformation"] = params["units"]
    if "frequency" in params:
        query["fq"] = FQ[params["frequency"]]
    if "aggregation_method" in params:
        query["fam"] = params["aggregation_method"]
    resp = cffi.get(
        "https://fred.stlouisfed.org/graph/fredgraph.csv",
        params=query,
        impersonate="chrome124",
        timeout=60,
    )
    resp.raise_for_status()
    rows = list(csv.reader(io.StringIO(resp.text)))
    # En-tête `observation_date,<SÉRIE>`, ordre croissant ; une case vide est
    # le « . » de l'API.
    return [(d, v if v.strip() else ".") for d, v in rows[1:] if d]


class ReplayFred(FredClient):
    """Le vrai client ; seul `_get` lit l'export public au lieu de l'API."""

    def __init__(self, cache, *, api_key="replay"):
        super().__init__(api_key=api_key, cache=cache)

    async def _get(self, endpoint, params, cache_namespace, cache_id, ttl_key):
        if self.api_key is None:
            return await super()._get(endpoint, params, cache_namespace, cache_id, ttl_key)
        assert endpoint == "/series/observations", endpoint
        rows = list(reversed(read_fredgraph(params)))  # sort_order=desc
        rows = rows[: int(params["limit"])]
        return {"observations": [{"date": d, "value": v} for d, v in rows]}


def request_for(fred=None, ecb=None, cache=None):
    return SimpleNamespace(app=SimpleNamespace(state=SimpleNamespace(fred=fred, ecb=ecb, cache=cache)))


async def us(fred, key, **kw):
    full = dict(
        observation_start=None, observation_end=None, units=None,
        frequency=None, aggregation_method=None, limit=None,
    )
    full.update(kw)
    try:
        return await routes.macro_series(key, request_for(fred=fred), **full)
    except HTTPException as exc:
        return {"status_code": exc.status_code, "detail": exc.detail}


async def eu(ecb, key, **kw):
    full = dict(start_period=None, limit=None)
    full.update(kw)
    return await routes.macro_series_eu(key, request_for(ecb=ecb), **full)


def refusals():
    app = FastAPI()
    app.include_router(routes.router)
    client = TestClient(app)
    out = {}
    for name, url in {
        "us_unknown_key": "/api/v1/macro/us/series/FOO",
        "us_aggregation_without_frequency": "/api/v1/macro/us/series/CPI?aggregation_method=avg",
        "us_units_refused_by_fastapi": "/api/v1/macro/us/series/CPI?units=xx",
        "eu_unknown_key": "/api/v1/macro/eu/series/FOO",
    }.items():
        r = client.get(url)
        out[name] = {"status_code": r.status_code, "body": r.json()}
    return out


def keys():
    us_keys = {}
    for key, sid in FredClient.SERIES.items():
        spec = mx.spec_for(key)
        us_keys[key] = {
            "id": sid,
            "label": FredClient.LABELS[key],
            "unit": spec.unit if spec else None,
            "frequency": spec.frequency if spec else None,
            "note": FredClient.NOTES.get(key),
        }
    eu_keys = {key: {"id": sid, "label": EcbClient.LABELS[key]} for key, sid in EcbClient.SERIES.items()}
    return {"us": us_keys, "eu": eu_keys}


async def main(keys_path, bodies_path):
    cache = Cache()
    await cache.connect()
    fred = ReplayFred(cache)
    ecb = EcbClient(cache=cache)
    try:
        bodies = {
            "_provenance": (
                "routes reelles du back (macro_series, macro_series_eu) le 2026-11-22 : "
                "vrai EcbClient (reseau reel) ; vrai FredClient dont seul _get relit "
                "l'export public fredgraph.csv (pas de cle FRED sur le poste) ; refus "
                "par HTTP sur le vrai routeur ; voir gen_macro_series_2026_11_22.py"
            ),
            "us_cpi_default": await us(fred, "CPI"),
            "us_breakeven_10y": await us(fred, "BREAKEVEN_10Y", observation_start=date(2026, 10, 1)),
            "us_ccc_oas": await us(fred, "CCC_OAS", limit=30),
            "us_unemployment_pc1_q": await us(
                fred, "UNEMPLOYMENT", observation_start=date(2024, 1, 1),
                units="pc1", frequency="q", aggregation_method="avg",
            ),
            "us_fred_key_missing": await us(ReplayFred(cache, api_key=None), "CPI"),
            "us_no_client": await us(None, "CPI"),
            "eu_hicp": await eu(ecb, "HICP", start_period=date(2024, 4, 1)),
            "eu_no_client": await eu(None, "HICP"),
            **refusals(),
        }
    finally:
        await ecb.close()
        await fred.close()
    with open(keys_path, "w", encoding="utf-8") as fh:
        json.dump(keys(), fh, ensure_ascii=False, indent=2)
        fh.write("\n")
    with open(bodies_path, "w", encoding="utf-8") as fh:
        json.dump(bodies, fh, ensure_ascii=False, indent=2, default=str)
        fh.write("\n")
    b = bodies["us_breakeven_10y"]
    print(
        "ok", len(FredClient.SERIES), len(EcbClient.SERIES),
        bodies["us_cpi_default"]["source"], bodies["us_cpi_default"]["count"],
        b["count"], [o["date"] for o in b["data"] if o["value"] == "."],
        bodies["us_unemployment_pc1_q"]["data"][:2],
        bodies["eu_hicp"]["source"],
        bodies["us_fred_key_missing"]["source"], bodies["eu_no_client"]["source"],
        [bodies[k]["status_code"] for k in ("us_unknown_key", "us_aggregation_without_frequency",
                                            "us_units_refused_by_fastapi", "eu_unknown_key")],
    )


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1], sys.argv[2]))
