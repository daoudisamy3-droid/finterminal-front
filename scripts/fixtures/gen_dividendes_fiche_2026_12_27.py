"""Produit `scripts/fixtures/dividendes_fiche_2026_12_27.json` du front (F165).

Copié ici pour la traçabilité ; il ne tourne PAS depuis le front. Lancé depuis
la racine de `finterminal-back` :

    .venv/Scripts/python <ce fichier> <chemin du json>

La VRAIE route `get_dividends_splits` (`app/routes/ticker.py`) est montée dans
une application FastAPI avec le VRAI routeur et le VRAI `YFinanceService`,
réseau réel (même montage que `gen_dividendes_valorisation_2026_12_06.py`).

- RIO (détenue) : un acompte et un solde par an, de montants différents ;
- EOG (détenue) : trimestriel, avec des versements exceptionnels en 2021-2023 ;
- O : mensuel.

FMP ne répond pas hors production (pas de clé sur le poste). Sa forme liste,
la seule qui porte `paymentDate` et `frequency`, vient donc du MCP de
production :
- `prod:KO` : corps de `ticker_dividends_splits("KO")` lu au MCP le
  2026-12-27 à 02:20 UTC, recopié champ pour champ (`source: "fmp"`).

Un cas DÉRIVÉ, aucune division ne tombant dans les cinq lignes servies :
- `division:KO` : le corps de `prod:KO` où `dividend` vaut deux fois
  `adjDividend` avant le 2026-06-01, comme si une division 2 pour 1 avait eu
  lieu ce jour-là ; `adjDividend` inchangé.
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

SYMBOLS = ["RIO", "EOG", "O"]

PROD_KO = {
    "source": "fmp",
    "data": {
        "dividends": [
            {"symbol": "KO", "date": "2026-12-01", "recordDate": "2026-12-01", "paymentDate": "2026-12-15", "declarationDate": "2026-10-15", "adjDividend": 0.53, "dividend": 0.53, "yield": 2.255799106192807, "frequency": "Quarterly"},
            {"symbol": "KO", "date": "2026-09-15", "recordDate": "2026-09-15", "paymentDate": "2026-10-01", "declarationDate": "2026-07-15", "adjDividend": 0.53, "dividend": 0.53, "yield": 2.367264119039567, "frequency": "Quarterly"},
            {"symbol": "KO", "date": "2026-06-15", "recordDate": "2026-06-15", "paymentDate": "2026-07-01", "declarationDate": "2026-04-30", "adjDividend": 0.53, "dividend": 0.53, "yield": 2.57075763193672, "frequency": "Quarterly"},
            {"symbol": "KO", "date": "2026-03-13", "recordDate": "2026-03-13", "paymentDate": "2026-04-01", "declarationDate": "2026-02-19", "adjDividend": 0.53, "dividend": 0.53, "yield": 2.6635634859063875, "frequency": "Quarterly"},
            {"symbol": "KO", "date": "2025-12-01", "recordDate": "2025-12-01", "paymentDate": "2025-12-15", "declarationDate": "2025-10-16", "adjDividend": 0.51, "dividend": 0.51, "yield": 2.835302293259208, "frequency": "Quarterly"},
        ],
        "splits": [
            {"symbol": "KO", "date": "2012-08-13", "numerator": 2, "denominator": 1, "splitType": "stock-split"},
            {"symbol": "KO", "date": "1996-05-13", "numerator": 2, "denominator": 1, "splitType": "stock-split"},
            {"symbol": "KO", "date": "1992-05-12", "numerator": 2, "denominator": 1, "splitType": "stock-split"},
            {"symbol": "KO", "date": "1990-05-14", "numerator": 2, "denominator": 1, "splitType": "stock-split"},
            {"symbol": "KO", "date": "1986-07-01", "numerator": 3, "denominator": 1, "splitType": "stock-split"},
        ],
    },
    "symbol": "KO",
    "family": "dividends_splits",
}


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
            "route reelle get_dividends_splits du back, vrai YFinanceService, "
            "reseau reel (RIO, EOG, O) ; prod:KO lu au MCP de production le "
            "2026-12-27 ; derive : division:KO. Voir gen_dividendes_fiche_2026_12_27.py"
        )
    }
    for s in SYMBOLS:
        out[s] = await get(app, s, "dividends-splits")
        if out[s].get("source") != "yfinance":
            print(s, "source inattendue", out[s].get("source"))
            sys.exit(3)

    out["prod:KO"] = PROD_KO
    derived = copy.deepcopy(PROD_KO)
    for row in derived["data"]["dividends"]:
        if row["date"] < "2026-06-01":
            row["dividend"] = round(row["adjDividend"] * 2, 4)
    out["division:KO"] = derived

    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=1, default=str)
    for s in SYMBOLS:
        d = out[s]["data"]["dividends"]
        print(s, out[s].get("source"), len(d), list(d.items())[-4:])


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1]))
