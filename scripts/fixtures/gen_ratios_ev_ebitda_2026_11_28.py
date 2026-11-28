"""Produit `scripts/fixtures/ratios_ev_ebitda_2026_11_28.json` du front (F40).

Copié ici pour la traçabilité ; il ne tourne PAS depuis le front. Lancé depuis
la racine de `finterminal-back` :

    .venv/Scripts/python <ce fichier> <chemin du json>

La VRAIE route `get_ratios` (`app/routes/ticker.py`) est montée dans une
application FastAPI avec le VRAI routeur et le VRAI `YFinanceService`, réseau
réel (même montage que `gen_ratios_amounts_2026_11_16.py`).

- TTAN : EBITDA négatif, multiple EV/EBITDA négatif ;
- EOG : témoin, EBITDA et multiple positifs.

Deux cas DÉRIVÉS, aucun titre mesuré ne les portant :
- `ev_negative:EOG` : valeur d'entreprise négative sur un EBITDA positif (le
  signe de `enterpriseValue` et du multiple d'EOG est retourné) ;
- `no_amounts:TTAN` : le corps TTAN privé du bloc `amounts` (voie FMP).
"""

import asyncio
import copy
import json
import os
import sys

sys.path.insert(0, os.getcwd())

import httpx
from fastapi import FastAPI

from app.cache import Cache
from app.routes import ticker as routes
from app.services.yfinance_service import YFinanceService

SYMBOLS = ["TTAN", "EOG"]


def make_app():
    app = FastAPI()
    app.include_router(routes.router)
    cache = Cache()
    app.state.cache = cache
    app.state.fmp = None
    app.state.edgar = None
    app.state.yfinance = YFinanceService(cache=cache)
    return app


async def get(app, symbol):
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://exemple") as c:
        r = await c.get(f"/api/v1/ticker/{symbol}/ratios", timeout=300)
    r.raise_for_status()
    return r.json()


async def main(out_path):
    app = make_app()
    out = {
        "_provenance": (
            "route reelle get_ratios du back, vrai YFinanceService, reseau reel "
            "(TTAN, EOG). Derives : ev_negative:EOG (signe de enterpriseValue et "
            "enterpriseToEbitda retourne), no_amounts:TTAN (bloc amounts retire). "
            "Voir gen_ratios_ev_ebitda_2026_11_28.py"
        )
    }
    for s in SYMBOLS:
        out[s] = await get(app, s)

    derived = copy.deepcopy(out["EOG"])
    derived["data"]["enterpriseToEbitda"] = -derived["data"]["enterpriseToEbitda"]
    derived["data"]["amounts"]["enterpriseValue"] = -derived["data"]["amounts"]["enterpriseValue"]
    out["ev_negative:EOG"] = derived

    bare = copy.deepcopy(out["TTAN"])
    del bare["data"]["amounts"]
    out["no_amounts:TTAN"] = bare

    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=2, default=str)
    for k, b in out.items():
        if k.startswith("_"):
            continue
        d = b["data"]
        print(k, b.get("source"), d.get("enterpriseToEbitda"), (d.get("amounts") or {}).get("ebitda"))


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1]))
