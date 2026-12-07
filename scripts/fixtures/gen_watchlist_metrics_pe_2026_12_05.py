"""Produit `scripts/fixtures/watchlist_metrics_pe_2026_12_05.json` du front (F69).

Copié ici pour la traçabilité ; il ne tourne PAS depuis le front. Lancé depuis
la racine de `finterminal-back` (`main` après `#874`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

La VRAIE route `GET /api/v1/portfolio/watchlist/metrics`, montée avec le vrai
routeur et les vrais `RiskService`, `YFinanceService` et `EcbClient` (réseau
réel), sur une base SQLite d'EXEMPLE en mémoire qui suit quatre titres publics :
TTAN, ARDX, NAVN (sociétés en perte) et RS (PER servi). Rien n'est simulé.
"""

import asyncio
import json
import os
import sys

sys.path.insert(0, os.getcwd())

import httpx
from fastapi import FastAPI
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine
from sqlalchemy.pool import StaticPool

from app.cache import Cache
from app.db.database import get_db
from app.db.models import WatchlistItem
from app.routes import watchlist as routes
from app.services.ecb import EcbClient
from app.services.risk import RiskService
from app.services.yfinance_service import YFinanceService

SYMBOLS = ["TTAN", "ARDX", "NAVN", "RS"]


async def main(out_path):
    engine = create_async_engine("sqlite+aiosqlite://", poolclass=StaticPool)
    async with engine.begin() as conn:
        await conn.run_sync(WatchlistItem.__table__.create)
    sessions = async_sessionmaker(engine, expire_on_commit=False)
    async with sessions() as db:
        db.add_all([WatchlistItem(symbol=s) for s in SYMBOLS])
        await db.commit()

    async def example_db():
        async with sessions() as db:
            yield db

    cache = Cache()
    ecb = EcbClient(cache=cache)
    yf = YFinanceService(cache=cache)
    app = FastAPI()
    app.include_router(routes.router)
    app.dependency_overrides[get_db] = example_db
    app.state.cache = cache
    app.state.yfinance = yf
    app.state.risk = RiskService(cache=cache, yfinance=yf, ecb=ecb)

    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://exemple") as c:
        r = await c.get("/api/v1/portfolio/watchlist/metrics", timeout=300)
    assert r.status_code == 200, r.status_code
    body = r.json()

    out = {
        "_provenance": (
            "route reelle GET /portfolio/watchlist/metrics du back (main apres #874), appelee par HTTP, "
            "sources reelles, le 2026-12-05, sur une base SQLite d'EXEMPLE (TTAN, ARDX, NAVN, RS) ; "
            "voir gen_watchlist_metrics_pe_2026_12_05.py"
        ),
        "NOMINAL": body,
    }
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=2)
    sys.stdout.write(f"shape {body['shape_version']}\n")
    for item in body["items"]:
        sys.stdout.write(
            f"{item['symbol']} {item['pe_ratio']} {item['pe_ratio_unavailable_reason']}\n"
        )


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1]))
