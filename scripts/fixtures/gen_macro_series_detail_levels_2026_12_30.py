"""Produit `scripts/fixtures/macro_series_detail_levels_2026_12_30.json` du front (F184).

Copie ici pour la tracabilite ; il ne tourne PAS depuis le front. Lance depuis
la racine de `finterminal-back` (`main` apres `#1513`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

Meme montage que `gen_macro_series_detail_2026_12_30.py` (F183) : la VRAIE route
`GET /api/v1/macro/us/series/{key}/detail`, le VRAI routeur, le VRAI
`FredClient` (`get_series_observations`, `get_series_history`,
`get_realtime_observations`, cache) et `macro_level_detail.build`. Seul l'appel
HTTP (`FredClient._get`) est remplace, le poste n'ayant pas de `FRED_API_KEY` :

- une serie : export public `fredgraph.csv?id=<SERIE>` (plus recentes d'abord,
  coupees a `limit`, case vide rendue « . » — les dates sans valeur se
  comptent donc comme dans l'API) ;
- une lecture ALFRED (`realtime_start` dans les parametres, series revisees) :
  les dates de millesime sont relevees sur `alfred.stlouisfed.org/series/
  downloaddata?seid=<SERIE>`, celles a partir de la date de l'observation sont
  lues par `alfredgraph.csv` (douze colonnes au plus par requete, chaque
  colonne demandee verifiee presente), et chaque millesime qui publie ou
  change la valeur rend une ligne `{date, realtime_start, value}` — la forme de
  l'API. Une date relevee qui n'est pas un millesime rend la valeur du
  millesime en vigueur, donc aucune ligne de plus.

Cas REELS : NONFARM_PAYROLLS (tendance, aucun rang, revisee), CAPACITY_UTILIZATION
(en %, variation en points, un rang, revisee), JOB_OPENINGS (milliers, revisee),
CORPORATE_PROFITS_AFTER_TAX (trimestrielle, Md$, tendance, revisee), RRP_ON
(quotidienne, Md$, touche zero, dates sans valeur), CONSUMER_SENTIMENT (publiee
par trimestre avant 1978 : trous), INITIAL_CLAIMS (personnes), FED_BALANCE_SHEET
(hebdomadaire, M$), VIX (indice, un rang), SAHM_RULE (points de pourcentage).
Cas SIMULES, nommes dans `_provenance` :
  ALFRED_MUET   NONFARM_PAYROLLS, la lecture ALFRED ne repond pas.
Et HORS_PANNEAU : la route reelle repond 422 sur NBER_RECESSION (corps garde).
"""

import asyncio
import csv
import io
import json
import os
import re
import sys

sys.path.insert(0, os.getcwd())

import httpx  # noqa: E402
from curl_cffi import requests as cffi  # noqa: E402
from fastapi import FastAPI  # noqa: E402

from app.cache import Cache  # noqa: E402
from app.routes import macro as routes  # noqa: E402
from app.services.fred import FredClient  # noqa: E402

REAL = (
    "NONFARM_PAYROLLS", "CAPACITY_UTILIZATION", "JOB_OPENINGS", "CORPORATE_PROFITS_AFTER_TAX",
    "RRP_ON", "CONSUMER_SENTIMENT", "INITIAL_CLAIMS", "FED_BALANCE_SHEET", "VIX", "SAHM_RULE",
)
ALFRED_COLUMNS = 12


def _text(url):
    resp = cffi.get(url, impersonate="chrome124", timeout=180)
    resp.raise_for_status()
    return resp.text


def read_fredgraph(series_id):
    rows = list(csv.reader(io.StringIO(_text(f"https://fred.stlouisfed.org/graph/fredgraph.csv?id={series_id}"))))
    return [(d, v if v.strip() else ".") for d, v in rows[1:] if d]


def realtime_rows(series_id, obs_date):
    """Les lignes ALFRED d'une observation : une par millesime qui la publie ou la change."""
    page = _text(f"https://alfred.stlouisfed.org/series/downloaddata?seid={series_id}")
    candidates = sorted(d for d in set(re.findall(r"\b(\d{4}-\d{2}-\d{2})\b", page)) if d >= obs_date)
    values = []
    for i in range(0, len(candidates), ALFRED_COLUMNS):
        chunk = candidates[i : i + ALFRED_COLUMNS]
        url = (
            "https://alfred.stlouisfed.org/graph/alfredgraph.csv?id="
            + ",".join([series_id] * len(chunk))
            + "&vintage_date="
            + ",".join(chunk)
        )
        table = list(csv.reader(io.StringIO(_text(url))))
        header = table[0]
        wanted = [f"{series_id}_{d.replace('-', '')}" for d in chunk]
        assert header[1:] == wanted, (header, wanted)  # plafond muet de colonnes : refuse
        line = next((r for r in table[1:] if r and r[0] == obs_date), None)
        for j, d in enumerate(chunk):
            values.append((d, (line[j + 1].strip() if line else "") or None))
    rows, previous = [], None
    for d, v in values:
        if v is not None and v != previous:
            rows.append({"date": obs_date, "realtime_start": d, "realtime_end": "9999-12-31", "value": v})
        if v is not None:
            previous = v
    return rows


class ReplayFred(FredClient):
    """Le vrai client ; seul `_get` lit les exports publics au lieu de l'API."""

    def __init__(self, csv_by_id, cache, *, api_key="replay", mute_realtime=False):
        super().__init__(api_key=api_key, cache=cache)
        self._csv = csv_by_id
        self._mute_realtime = mute_realtime
        self.realtime_read = {}

    async def _get(self, endpoint, params, cache_namespace, cache_id, ttl_key, *, use_cache=True):
        assert endpoint == "/series/observations", endpoint
        sid = params["series_id"]
        if "realtime_start" in params:
            if self._mute_realtime:
                return None
            rows = realtime_rows(sid, params["observation_start"])
            self.realtime_read[sid] = rows
            return {"count": len(rows), "observations": rows}
        rows = list(reversed(self._csv[sid]))  # sort_order=desc
        rows = rows[: int(params["limit"])]
        return {"observations": [{"date": d, "value": v} for d, v in rows]}


async def make_app(csv_by_id, **kw):
    cache = Cache()
    await cache.connect()
    app = FastAPI()
    app.include_router(routes.router)
    app.state.cache = cache
    app.state.fred = ReplayFred(csv_by_id, cache, **kw)
    return app


async def get(app, key, expected=200):
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://exemple") as c:
        r = await c.get(f"/api/v1/macro/us/series/{key}/detail", timeout=600)
    assert r.status_code == expected, (key, r.status_code, r.text[:200])
    return r.json()


async def main(out_path):
    wanted = sorted({FredClient.SERIES[k] for k in REAL})
    csv_by_id = {sid: read_fredgraph(sid) for sid in wanted}
    out = {
        "_provenance": (
            "route reelle /api/v1/macro/us/series/{key}/detail du back (main apres #1513), vrai "
            "FredClient, seul _get remplace : chaque serie lue sur l'export public fredgraph.csv, "
            "chaque lecture ALFRED sur alfredgraph.csv (millesimes releves sur downloaddata), le "
            "2026-12-30 (pas de cle FRED sur le poste). REELS : " + ", ".join(REAL) + ". "
            "SIMULE : ALFRED_MUET (NONFARM_PAYROLLS, lecture ALFRED muette). "
            "HORS_PANNEAU : le 422 reel sur NBER_RECESSION. Voir gen_macro_series_detail_levels_2026_12_30.py"
        ),
        "series_read": wanted,
    }
    app = await make_app(csv_by_id)
    for key in REAL:
        out[key] = await get(app, key)
    out["ALFRED_MUET"] = await get(await make_app(csv_by_id, mute_realtime=True), "NONFARM_PAYROLLS")
    out["HORS_PANNEAU"] = await get(app, "NBER_RECESSION", expected=422)
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, separators=(",", ":"))
    for key in REAL:
        d = out[key]["data"]
        p = d["percentile"]
        rev = d["revisions"]
        print(
            key, d["series_id"], d["first_date"], d["last_date"], d["last_value"], d["change_unit"],
            d["change_pct_unavailable_reason"], d["percentile_rule"], p and p["full"]["rank"],
            len(d["gaps"]), d["missing_values"] and d["missing_values"]["count"],
            rev and json.dumps(rev["last_value"]),
        )
    print("ALFRED_MUET", json.dumps(out["ALFRED_MUET"]["data"]["revisions"]["last_value"]))
    print("HORS_PANNEAU", len(out["HORS_PANNEAU"]["detail"]["valid_keys"]))
    print("realtime", json.dumps(app.state.fred.realtime_read)[:600])


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1]))
