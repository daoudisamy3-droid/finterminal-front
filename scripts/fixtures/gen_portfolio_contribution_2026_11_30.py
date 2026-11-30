"""Produit `scripts/fixtures/portfolio_contribution_2026_11_30.json` du front (F46).

Copié ici pour la traçabilité ; il ne tourne PAS depuis le front. Lancé depuis
la racine de `finterminal-back` (`main` après `#730`, forme v4) :

    .venv/Scripts/python <ce fichier> <chemin du json>

La VRAIE route `GET /portfolio/performance`, montée avec le vrai routeur et le
vrai `PortfolioService`, `YFinanceService`, `FXService` et `EcbClient` (réseau
réel), sur un SQLite en mémoire rempli de transactions d'EXEMPLE sur des titres
publics — jamais le vrai portefeuille. AIXTRON est saisi sous deux cotations
(AIXA.DE et AIXA.F, même ISIN) pour le regroupement ; JNJ est sans ISIN. Cas :

- `content` : le bloc `active_contribution` complet ;
- `refused` : le bloc refusé (`contribution_does_not_close`), SIMULÉ en
  remplaçant `build_active_contribution` par le refus du module ; le reste du
  corps est réel ;
- `empty` : aucune transaction.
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
from app.services import portfolio_service
from app.services.active_contribution import REASON_DOES_NOT_CLOSE, contribution_unavailable
from app.services.ecb import EcbClient
from app.services.fx import FXService
from app.services.portfolio_service import PortfolioService
from app.services.yfinance_service import YFinanceService

ISINS = {"KO": "US1912161007", "AIXA.DE": "DE000A0WMPJ6", "AIXA.F": "DE000A0WMPJ6", "JNJ": None}

# (date, type, ticker, quantité, prix, devise, taux vers EUR, frais, net natif)
BOOK = [
    (date(2026, 3, 9), "BUY", "KO", 2, 70.0, "USD", 0.86, 1.15, -141.15),
    (date(2026, 3, 9), "BUY", "AIXA.DE", 6, 20.0, "EUR", 1.0, 1.0, -121.0),
    (date(2026, 4, 13), "BUY", "JNJ", 1, 235.0, "USD", 0.855, 1.17, -236.17),
    (date(2026, 5, 4), "BUY", "AIXA.F", 3, 30.0, "EUR", 1.0, 1.0, -91.0),
    (date(2026, 6, 1), "BUY", "KO", 1, 78.0, "USD", 0.86, 0.0, -78.0),
    (date(2026, 7, 1), "DIVIDEND", "KO", None, None, "USD", 0.865, 0.0, 1.55),
    (date(2026, 8, 17), "SELL", "AIXA.DE", 2, 25.0, "EUR", 1.0, 1.0, 49.0),
]


def rows():
    return [
        Transaction(
            date=d, transaction_type=kind, ticker=ticker, isin=ISINS[ticker],
            company=f"Société d'exemple {ticker}", quantity=q, unit_price=p,
            currency=cur, fees=fees, net_cash_flow=ncf, fx_rate_to_eur=fx,
        )
        for d, kind, ticker, q, p, cur, fx, fees, ncf in BOOK
    ]


async def call(book):
    engine = create_async_engine("sqlite+aiosqlite:///:memory:")
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    factory = async_sessionmaker(engine, expire_on_commit=False, class_=AsyncSession)
    async with factory() as s:
        for row in book:
            s.add(row)
        await s.commit()

    cache = Cache()
    ecb = EcbClient(cache=cache)
    fx = FXService(cache=cache, ecb=ecb)
    app = FastAPI()
    app.include_router(routes.router)
    app.state.cache = cache
    app.state.yfinance = YFinanceService(cache=cache)
    app.state.fx = fx
    app.state.ecb = ecb
    app.state.portfolio = PortfolioService(cache=cache, fx=fx, yfinance=app.state.yfinance)

    async def _db():
        async with factory() as db:
            yield db

    app.dependency_overrides[get_db] = _db
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://exemple") as c:
        r = await c.get("/api/v1/portfolio/performance", timeout=300)
    await engine.dispose()
    return {"_http_status": r.status_code, "body": r.json()}


async def main(out_path):
    today = date.today().isoformat()
    out = {
        "_provenance": (
            "route reelle get_performance du back (main apres #730, forme v4), appelee par HTTP "
            f"sur une base SQLite d'exemple, sources reelles, le {today} ; bloc refuse SIMULE ; "
            "voir gen_portfolio_contribution_2026_11_30.py"
        ),
        "content": await call(rows()),
    }
    real_build = portfolio_service.build_active_contribution
    portfolio_service.build_active_contribution = lambda *a, **k: contribution_unavailable(
        REASON_DOES_NOT_CLOSE
    )
    out["refused"] = await call(rows())
    portfolio_service.build_active_contribution = real_build
    out["empty"] = await call([])

    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=2, default=str)
    for k, v in out.items():
        if k.startswith("_"):
            continue
        b = v["body"]
        block = b.get("active_contribution") or {}
        sys.stdout.write(
            f"{k} {v['_http_status']} {b.get('shape_version')} {b.get('unavailable_reason')} "
            f"{block.get('unavailable_reason')} gap={block.get('active_gap_pp')} "
            f"worst={block.get('worst_link_gap')} by_isin={block.get('by_isin')}\n"
        )
        for line in block.get("lines") or []:
            sys.stdout.write(f"  {json.dumps(line)}\n")


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1]))
