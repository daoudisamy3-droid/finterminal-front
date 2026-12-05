"""Produit `scripts/fixtures/forex_base_2026_12_05.json` du front (F78).

Copie ici pour la tracabilite ; il ne tourne PAS depuis le front. Lance depuis
la racine de `finterminal-back` (`main` apres `#889`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

- `forex` : corps de la VRAIE route `/api/v1/markets/forex`, montee avec le vrai
  routeur et le vrai `YFinanceService` (reseau), cache vide, sans TwelveData.
- `forex_sans_heures` : meme route, la lecture des barres d'une heure rendue
  vide (`_hourly_bars` -> None) : le repli nomme `fx_daily_bar_near_open`.
  Rien d'autre n'est modifie.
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


class SansHeures(YFinanceService):
    """Le vrai service, la requete des barres d'une heure ne rend rien."""

    @staticmethod
    def _hourly_bars(ticker, period):
        return None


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
            "vraie route /api/v1/markets/forex du back (main apres #889), vrai "
            "YFinanceService (reseau), lu le "
            f"{datetime.now(timezone.utc).strftime('%Y-%m-%dT%H:%MZ')} ; forex_sans_heures : "
            "barres d'une heure rendues vides ; voir gen_forex_base_2026_12_05.py"
        ),
        "forex": await call(YFinanceService(cache=Cache())),
        "forex_sans_heures": await call(SansHeures(cache=Cache())),
    }
    attendu = {
        "forex": "last_hourly_bar_before_17h_new_york",
        "forex_sans_heures": "fx_daily_bar_near_open",
    }
    for key, basis in attendu.items():
        data = out[key]["body"]["data"]
        bases = {n: (e or {}).get("closes_basis") for n, e in data.items()}
        print(key, out[key]["http_status"], len(data), json.dumps(sorted(set(map(str, bases.values())))))
        if set(bases.values()) != {basis}:
            print("base inattendue : rien d'ecrit")
            sys.exit(3)
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=1)


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1]))
