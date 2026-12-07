"""Produit `scripts/fixtures/forex_soir_2026_12_07.json` du front (F105).

Copie ici pour la tracabilite ; il ne tourne PAS depuis le front. Lance depuis
la racine de `finterminal-back` (`main` apres `#969`), du lundi au jeudi entre
17:00 a New York et minuit a Londres (22:00-24:00 UTC en hiver) :

    .venv/Scripts/python <ce fichier> <chemin du json>

- `forex` : corps de la VRAIE route `/api/v1/markets/forex`, montee avec le vrai
  routeur et le vrai `YFinanceService` (reseau), cache vide, sans TwelveData.
  Rien n'est modifie. Hors de la fenetre, aucune ligne ne sort en
  `last_row.is_price: false` : le script sort en 3 sans rien ecrire.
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
        r = await c.get("/api/v1/markets/forex", timeout=300)
    return {"http_status": r.status_code, "body": r.json()}


async def main(out_path):
    out = {
        "_provenance": (
            "vraie route /api/v1/markets/forex du back (main apres #969), vrai "
            "YFinanceService (reseau), lu le "
            f"{datetime.now(timezone.utc).strftime('%Y-%m-%dT%H:%MZ')} ; "
            "voir gen_forex_soir_2026_12_07.py"
        ),
        "forex": await call(YFinanceService(cache=Cache())),
    }
    data = out["forex"]["body"]["data"]
    for name, entry in data.items():
        e = entry or {}
        print(name, e.get("price"), e.get("price_time"), json.dumps(e.get("last_row")))
    if not data or any(((e or {}).get("last_row") or {}).get("is_price") is not False for e in data.values()):
        print("une ligne n'est pas arretee a 17:00 : rien d'ecrit")
        sys.exit(3)
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=1)


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1]))
