"""Produit `scripts/fixtures/dividendes_valorisation_2026_12_06.json` du front (F84).

Copié ici pour la traçabilité ; il ne tourne PAS depuis le front. Lancé depuis
la racine de `finterminal-back` :

    .venv/Scripts/python <ce fichier> <chemin du json>

Les VRAIES routes `get_dividends_splits` et `get_ratios`
(`app/routes/ticker.py`) sont montées dans une application FastAPI avec le VRAI
routeur et le VRAI `YFinanceService`, réseau réel (même montage que
`gen_ratios_dette_2026_12_06.py`).

- EOG : versements trimestriels et exceptionnels, historique depuis 1990 ;
- AIXA.DE : versement annuel, avec des années sans rien ;
- TTAN : aucun versement.

Un cas DÉRIVÉ, FMP ne répondant pas hors production :
- `liste:EOG` : les versements d'EOG réécrits sous la forme liste de FMP
  (`{date, adjDividend}`).
"""

import asyncio
import json
import os
import sys

sys.path.insert(0, os.getcwd())

import httpx
from fastapi import FastAPI

from app.cache import Cache
from app.routes import ticker as routes
from app.services.yfinance_service import YFinanceService

SYMBOLS = ["EOG", "AIXA.DE", "TTAN"]


def make_app():
    app = FastAPI()
    app.include_router(routes.router)
    cache = Cache()
    app.state.cache = cache
    from app.services.fmp import FMPService

    # Sans clé : la jambe FMP lève, le repli yfinance répond.
    app.state.fmp = FMPService(api_key=None, cache=cache)
    app.state.edgar = None
    app.state.yfinance = YFinanceService(cache=cache)
    return app


async def get(app, symbol, family):
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://exemple") as c:
        r = await c.get(f"/api/v1/ticker/{symbol}/{family}", timeout=300)
    r.raise_for_status()
    return r.json()


async def main(out_path):
    app = make_app()
    out = {
        "_provenance": (
            "routes reelles get_dividends_splits et get_ratios du back, vrai "
            "YFinanceService, reseau reel (EOG, AIXA.DE, TTAN). Derive : liste:EOG "
            "(forme liste de FMP). Voir gen_dividendes_valorisation_2026_12_06.py"
        )
    }
    for s in SYMBOLS:
        out[s] = await get(app, s, "dividends-splits")
    out["ratios:EOG"] = await get(app, "EOG", "ratios")

    out["liste:EOG"] = {
        "source": "fmp",
        "data": {
            "dividends": [
                {"date": d[:10], "adjDividend": v}
                for d, v in out["EOG"]["data"]["dividends"].items()
            ],
            "splits": None,
        },
    }

    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=1, default=str)
    for s in SYMBOLS:
        d = out[s]["data"]["dividends"]
        print(s, out[s].get("source"), len(d), list(d.items())[-6:])


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1]))
