"""Produit `scripts/fixtures/commodities_desaccord_2026_12_11.json` du front (F110).

Copie ici pour la tracabilite ; il ne tourne PAS depuis le front. Lance depuis
la racine de `finterminal-back` (`main` apres `#1004`, D148) :

    .venv/Scripts/python <ce fichier> <chemin du json>

Corps de la VRAIE route `/api/v1/markets/commodities`, montee avec le vrai
routeur et le vrai `YFinanceService` (reseau), cache vide, sans TwelveData.
Rien n'est modifie ni simule : le Brent doit y sortir refuse parce que la
source nomme un contrat et en cote un autre.

Sort en 3 sans rien ecrire si le Brent n'est pas refuse ou si tout l'est (une
panne se lirait alors comme un desaccord).
"""

import asyncio
import json
import os
import sys
from datetime import datetime, timezone

sys.path.insert(0, os.getcwd())

import httpx
from fastapi import FastAPI

from app.cache import Cache
from app.routes import markets
from app.services.yfinance_service import YFinanceService


async def call(yfinance):
    app = FastAPI()
    app.include_router(markets.router)
    app.state.cache = Cache()
    app.state.yfinance = yfinance
    app.state.twelvedata = None
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://exemple") as c:
        r = await c.get("/api/v1/markets/commodities", timeout=300)
    return {"http_status": r.status_code, "body": r.json()}


async def main(out_path):
    served = await call(YFinanceService(cache=Cache()))
    data = served["body"]["data"]
    refused = sorted(n for n, e in data.items() if e.get("closes_basis") == "futures_contract_unavailable")
    print(served["http_status"], len(data), json.dumps(refused))
    if "BRENT" not in refused or len(refused) == len(data):
        print("Brent non refuse, ou tout refuse : rien d'ecrit")
        sys.exit(3)
    out = {
        "_provenance": (
            "vraie route /api/v1/markets/commodities du back (main apres #1004), vrai "
            "YFinanceService (reseau), lu le "
            f"{datetime.now(timezone.utc).strftime('%Y-%m-%dT%H:%MZ')} ; rien de simule ; "
            "voir gen_commodities_desaccord_2026_12_11.py"
        ),
        "commodities": served,
    }
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=1)


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1]))
