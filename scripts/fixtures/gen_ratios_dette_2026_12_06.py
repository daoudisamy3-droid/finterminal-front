"""Produit `scripts/fixtures/ratios_dette_2026_12_06.json` du front (F82).

Copié ici pour la traçabilité ; il ne tourne PAS depuis le front. Lancé depuis
la racine de `finterminal-back` :

    .venv/Scripts/python <ce fichier> <chemin du json>

La VRAIE route `get_ratios` (`app/routes/ticker.py`) est montée dans une
application FastAPI avec le VRAI routeur et le VRAI `YFinanceService`, réseau
réel (même montage que `gen_ratios_ev_ebitda_2026_11_28.py`).

- TTAN, MPWR : `debtToEquity` sous 5 (donc sous 0,05 en ratio) ;
- EOG : témoin au-dessus de 5.

Trois cas DÉRIVÉS, aucun titre mesuré ne les portant :
- `negative:EOG` : fonds propres négatifs (le signe de `debtToEquity` d'EOG est
  retourné) ;
- `absent:TTAN` : le corps TTAN privé de `debtToEquity` ;
- `ratio_key:TTAN` : la clé `debtEquityRatio` (déjà un ratio) à la place de
  `debtToEquity`, avec la valeur 6,2 pour passer l'ancienne borne de 5.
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

SYMBOLS = ["TTAN", "MPWR", "EOG"]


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
            "(TTAN, MPWR, EOG). Derives : negative:EOG (signe de debtToEquity "
            "retourne), absent:TTAN (debtToEquity retire), ratio_key:TTAN "
            "(debtEquityRatio = 6.2 a la place). Voir gen_ratios_dette_2026_12_06.py"
        )
    }
    for s in SYMBOLS:
        out[s] = await get(app, s)

    negative = copy.deepcopy(out["EOG"])
    negative["data"]["debtToEquity"] = -negative["data"]["debtToEquity"]
    out["negative:EOG"] = negative

    absent = copy.deepcopy(out["TTAN"])
    del absent["data"]["debtToEquity"]
    out["absent:TTAN"] = absent

    ratio = copy.deepcopy(absent)
    ratio["data"]["debtEquityRatio"] = 6.2
    out["ratio_key:TTAN"] = ratio

    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=2, default=str)
    for k, b in out.items():
        if k.startswith("_"):
            continue
        d = b["data"]
        print(k, b.get("source"), d.get("debtToEquity"), d.get("debtEquityRatio"))


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1]))
