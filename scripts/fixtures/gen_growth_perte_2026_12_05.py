"""Produit `scripts/fixtures/growth_perte_2026_12_05.json` du front (F73).

Copie ici pour la tracabilite ; il ne tourne PAS depuis le front. Lance depuis
la racine de `finterminal-back` (`main` apres `#881`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

La VRAIE route `GET /ticker/{s}/growth-estimates`, montee avec le vrai routeur
et le vrai `YFinanceService` (reseau reel). Aucune ligne modifiee.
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

SYMBOLS = ["NAVN", "ARDX", "AIXA.DE", "AAPL"]


async def call(symbol):
    app = FastAPI()
    app.include_router(routes.router)
    yf = YFinanceService(cache=Cache())
    app.dependency_overrides[routes.get_services] = lambda: (None, None, yf)
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://exemple") as c:
        r = await c.get(f"/api/v1/ticker/{symbol}/growth-estimates", timeout=300)
    r.raise_for_status()
    return r.json()


async def main(out_path):
    out = {
        "_provenance": (
            "route reelle get_growth_estimates du back (main apres #881), appelee par HTTP, "
            "vrai YFinanceService, reseau reel, le 2026-12-05 ; voir gen_growth_perte_2026_12_05.py"
        )
    }
    for symbol in SYMBOLS:
        out[symbol] = await call(symbol)
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, separators=(",", ":"))
    for symbol in SYMBOLS:
        for p in out[symbol]["data"]["periods"]:
            sys.stdout.write(
                f"{symbol} {p['period']} {p['stock_trend']} {p['stock_base_eps']} "
                f"{p['stock_estimate_eps']} {p['eps_currency']} {p['base_not_positive']}\n"
            )


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1]))
