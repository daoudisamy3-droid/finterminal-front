"""Produit `scripts/fixtures/portfolio_fx_macro_2026_11_22.json` du front (F2-f).

Copié ici pour la traçabilité ; il ne tourne PAS depuis le front. Lancé depuis
la racine de `finterminal-back` (`main` au 2026-11-22) :

    .venv/Scripts/python <ce fichier> <chemin du json>

Les DEUX vraies routes de F2-f — `GET /portfolio/fx/eurusd` et
`GET /portfolio/macro-context` — sont montées dans une application FastAPI avec
le VRAI routeur et appelées par HTTP.

Taux du jour, vrai `FXService` (réseau réel) :
- `fx` : le taux servi ;
- `fx_silent` : la source rendue muette (le service rend `None`, ce que le vrai
  `get_eurusd_rate_current` fait quand yfinance échoue) — `rate` et
  `usd_to_eur` à `null`, toujours 200.

Contexte macro, vrai `YFinanceService` (réseau réel), base SQLite en mémoire
remplie de transactions d'EXEMPLE sur des titres publics — jamais le vrai
portefeuille :
- `macro` : EOG (indice et trois matières), RIO (indice et deux matières),
  AIXA (indice seul), AIXA.DE et TMDX (aucun rapprochement : `index_ref: null`,
  `commodities: []`) ;
- `macro_empty` : aucune ligne ouverte (`positions_with_index: []`, 200).
"""

import asyncio
import json
import os
import sys
from datetime import date

sys.path.insert(0, os.getcwd())

import httpx
from fastapi import FastAPI
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.cache import Cache
from app.db.database import get_db
from app.db.models import Base, Transaction
from app.routes import portfolio as routes
from app.services.fx import FXService
from app.services.yfinance_service import YFinanceService

BOOK = [("EOG", "USD"), ("RIO", "USD"), ("AIXA", "EUR"), ("AIXA.DE", "EUR"), ("TMDX", "USD")]


class SilentFX:
    """Le service muet : `get_eurusd_rate_current` rend `None`, comme le vrai
    quand yfinance échoue (il journalise et rend `None`, sans lever)."""

    async def get_eurusd_rate_current(self):
        return None


async def make_app(rows, *, yfinance=None, fx=None):
    engine = create_async_engine("sqlite+aiosqlite:///:memory:")
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    factory = async_sessionmaker(engine, expire_on_commit=False, class_=AsyncSession)
    async with factory() as s:
        for row in rows:
            s.add(row)
        await s.commit()

    app = FastAPI()
    app.include_router(routes.router)
    app.state.cache = Cache()
    app.state.yfinance = yfinance
    app.state.fx = fx

    async def _db():
        async with factory() as db:
            yield db

    app.dependency_overrides[get_db] = _db
    return app, engine


async def call(app, path):
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://exemple") as c:
        r = await c.get(path, timeout=300)
    return {"_http_status": r.status_code, "body": r.json()}


def book_rows():
    return [
        Transaction(
            date=date(2025, 6, 2), transaction_type="BUY", ticker=tk,
            company=f"Société d'exemple {tk}", quantity=2, unit_price=50.0,
            currency=cur, fees=1.0, net_cash_flow=-101.0,
            fx_rate_to_eur=0.9 if cur == "USD" else 1.0,
        )
        for tk, cur in BOOK
    ]


async def main(out_path):
    today = date.today().isoformat()
    out = {
        "_provenance": (
            "routes reelles get_fx_eurusd et macro_context du back (main au 2026-11-22), "
            f"appelees par HTTP le {today} ; vrais FXService et YFinanceService (reseau reel), "
            "base SQLite d'exemple ; voir gen_portfolio_fx_macro_2026_11_22.py"
        ),
        "_today": today,
    }
    FX = "/api/v1/portfolio/fx/eurusd"
    MC = "/api/v1/portfolio/macro-context"

    app, engine = await make_app([], fx=FXService(cache=Cache()))
    out["fx"] = await call(app, FX)
    await engine.dispose()
    app, engine = await make_app([], fx=SilentFX())
    out["fx_silent"] = await call(app, FX)
    await engine.dispose()

    real = YFinanceService(cache=Cache())
    app, engine = await make_app(book_rows(), yfinance=real)
    out["macro"] = await call(app, MC)
    await engine.dispose()
    app, engine = await make_app([], yfinance=real)
    out["macro_empty"] = await call(app, MC)
    await engine.dispose()

    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=2, default=str)
    for k, v in out.items():
        if k.startswith("_"):
            continue
        print(k, v["_http_status"], json.dumps(v["body"], ensure_ascii=False)[:300])


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1]))
