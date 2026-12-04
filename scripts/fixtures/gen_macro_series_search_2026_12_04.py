"""Produit `macro_series_search_2026_12_04.json` du front (F59).

Copié ici pour la traçabilité ; il ne tourne PAS depuis le front. Lancé depuis
la racine de `finterminal-back` (`main` au 2026-12-04) :

    .venv/Scripts/python <ce fichier> <json des corps>

Les corps sortent de la VRAIE route `macro_series_search` (`app/routes/macro.py`)
avec le VRAI `FredClient` (sa `search_series`), seul `FredClient._get` étant
remplacé : le poste n'a pas de `FRED_API_KEY`. Il relit les réponses brutes de
`series/search` que le back a figées le 2026-12-03 avec la clé
(`docs/phase0/recherche-fred-brut.json`, R27-0). Une question absente du gel
fait échouer le script.

SIMULÉ, et nommé : le refus de paramètre de FRED (`fred_refuses`, `_get` lève
`FredParameterError`). Les refus 422 de forme passent par HTTP sur le vrai
routeur, sans client.
"""

import asyncio
import json
import os
import sys
from types import SimpleNamespace

sys.path.insert(0, os.getcwd())

from fastapi import FastAPI, HTTPException
from fastapi.testclient import TestClient

from app.cache import Cache
from app.routes import macro as routes
from app.services.fred import FredClient, FredParameterError

GEL = "docs/phase0/recherche-fred-brut.json"


def gel_calls():
    with open(GEL, encoding="utf-8") as fh:
        gel = json.load(fh)
    return gel["read_at"], {(c["query"], c["order_by"], c["limit"]): c["body"] for c in gel["calls"]}


class ReplayFred(FredClient):
    """Le vrai client ; seul `_get` relit le gel au lieu d'appeler l'API."""

    def __init__(self, cache, bodies, *, api_key="replay", refusal=None):
        super().__init__(api_key=api_key, cache=cache)
        self.bodies = bodies
        self.refusal = refusal

    async def _get(self, endpoint, params, cache_namespace, cache_id, ttl_key, **kw):
        assert endpoint == "/series/search", endpoint
        if self.refusal:
            raise FredParameterError(self.refusal)
        return self.bodies[(params["search_text"], params["order_by"], params["limit"])]


async def search(fred, cache, q):
    request = SimpleNamespace(app=SimpleNamespace(state=SimpleNamespace(fred=fred, cache=cache)))
    try:
        return await routes.macro_series_search(request, q=q, order_by="search_rank", limit=20)
    except HTTPException as exc:
        return {"status_code": exc.status_code, "detail": exc.detail}


def refusals():
    app = FastAPI()
    app.include_router(routes.router)
    client = TestClient(app)
    out = {}
    for name, url in {
        "blank_query": "/api/v1/macro/us/series/search?q=%20%20",
        "query_too_long": "/api/v1/macro/us/series/search?q=" + "a" * 201,
    }.items():
        r = client.get(url)
        out[name] = {"status_code": r.status_code, "body": r.json()}
    return out


async def main(path):
    read_at, bodies = gel_calls()
    cache = Cache()
    await cache.connect()
    fred = ReplayFred(cache, bodies)
    try:
        out = {
            "_provenance": (
                "vraie route macro_series_search du back le 2026-12-04, vrai FredClient dont "
                f"seul _get relit le gel docs/phase0/recherche-fred-brut.json (lu chez FRED le {read_at}) ; "
                "refus FRED simule ; refus de forme par HTTP sur le vrai routeur ; "
                "voir gen_macro_series_search_2026_12_04.py"
            ),
            "unemployment": await search(fred, cache, "unemployment rate"),
            "wti": await search(fred, cache, "WTI crude oil price"),
            "none_found": await search(fred, cache, "zzqxjwv"),
            "no_client": await search(None, cache, "gold price"),
            "no_key": await search(ReplayFred(cache, bodies, api_key=None), cache, "silver price"),
            "fred_refuses": await search(
                ReplayFred(cache, bodies, refusal="Bad Request. Variable search_text is not valid."),
                cache,
                "copper price",
            ),
            **refusals(),
        }
    finally:
        await fred.close()
    with open(path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=2)
        fh.write("\n")
    for key, body in out.items():
        if key == "_provenance":
            continue
        print(key, body.get("source"), body.get("count"), body.get("returned"),
              body.get("observation_end_over_2y"), body.get("status_code"))
    for key in ("unemployment", "wti"):
        print(key, [(r["id"], r["series_key"], r["observation_end"]) for r in out[key]["data"]])


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1]))
