"""Produit `scripts/fixtures/watchlist_metrics_raisons_2026_12_29.json` du front (F171-5, Z2-11).

Lancé depuis la racine de `finterminal-back` (`main` à `661d4439`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

1. `NOMINAL` : la VRAIE route `GET /api/v1/portfolio/watchlist/metrics`, vrai
   routeur, vrais `RiskService`, `YFinanceService`, `EcbClient` (réseau réel),
   sur une base SQLite d'EXEMPLE qui suit NVO (cours en USD, comptes en DKK :
   D264) et EOG (témoin). Rien n'est simulé.
2. `GARCH` : des lignes produites par le vrai `build_row` du back, dont le bloc
   GARCH sort du vrai `fit_garch` sur des rendements CONSTRUITS pour le faire
   échouer (série constante, valeur infinie). Les rendements sont fabriqués ;
   la raison est celle que le vrai code rend.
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
from app.services.risk import fit_garch, RiskService
from app.services.watchlist_metrics import build_row
from app.services.yfinance_service import YFinanceService

SYMBOLS = ["NVO", "EOG"]


async def nominal():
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
    return r.json()


def garch_rows():
    cases = {
        "CONSTANTE": [0.0] * 1200,
        "INFINIE": [0.001] * 1199 + [float("inf")],
    }
    rows = []
    for name, returns in cases.items():
        fit = fit_garch(returns)
        payload = {
            "as_of": "2026-12-28",
            "currency": "USD",
            "garch": {
                "volatility": None,
                "degraded_reason": fit.get("degraded_reason"),
                "sessions_used": len(returns),
            },
        }
        row = build_row(name, ("yfinance", None), ("yfinance", payload))
        rows.append(row)
    return rows


def main(out_path):
    body = asyncio.run(nominal())
    out = {
        "_provenance": (
            "NOMINAL : route reelle GET /portfolio/watchlist/metrics du back (main 661d4439), "
            "sources reelles, le 2026-12-29, base SQLite d'EXEMPLE (NVO, EOG). "
            "GARCH : lignes du vrai build_row, bloc GARCH du vrai fit_garch sur des rendements "
            "CONSTRUITS (constants ; un infini). Voir gen_watchlist_metrics_raisons_2026_12_29.py"
        ),
        "NOMINAL": body,
        "GARCH": rows_or_empty(),
    }
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=2)
    for item in body["items"]:
        sys.stdout.write(
            f"{item['symbol']} pe={item['pe_ratio']} {item['pe_ratio_unavailable_reason']} "
            f"vol={item['volatility_annualized_pct']} {item['volatility_unavailable_reason']}\n"
        )
    for item in out["GARCH"]:
        sys.stdout.write(f"{item['symbol']} {item['volatility_unavailable_reason']}\n")


def rows_or_empty():
    return garch_rows()


if __name__ == "__main__":
    main(sys.argv[1])
