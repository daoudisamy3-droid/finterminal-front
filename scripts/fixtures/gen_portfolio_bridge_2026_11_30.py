"""Produit `scripts/fixtures/portfolio_bridge_2026_11_30.json` du front (F44).

Copié ici pour la traçabilité ; il ne tourne PAS depuis le front. Lancé depuis
la racine de `finterminal-back` (`main` après `#727`, forme v3) :

    .venv/Scripts/python <ce fichier> <chemin du json>

La VRAIE route `GET /portfolio/performance`, montée avec le vrai routeur et le
vrai `PortfolioService`, `YFinanceService`, `FXService` et `EcbClient` (réseau
réel), sur un SQLite en mémoire rempli de transactions d'EXEMPLE sur des titres
publics (KO, JNJ, AIXA.DE) — jamais le vrai portefeuille. Cas :

- `content` : le pont complet, fixing BCE compris ;
- `ecb_unavailable` : les taux de référence BCE rendus muets (SIMULÉ par un
  enveloppeur de `EcbClient` qui lève sur ce seul appel) ;
- `bridge_refused` : le pont refusé (`bridge_curve_mismatch`), SIMULÉ en
  remplaçant `build_bridge` par le refus du module ; le reste du corps est réel ;
- `empty` : aucune transaction (`unavailable_reason` à la racine).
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
from app.services.ecb import EcbClient
from app.services.fx import FXService
from app.services.performance_bridge import REASON_CURVE_MISMATCH, bridge_unavailable
from app.services.portfolio_service import PortfolioService
from app.services.yfinance_service import YFinanceService

# (date, type, ticker, quantité, prix, devise, taux vers EUR, frais, net natif)
BOOK = [
    (date(2026, 3, 9), "BUY", "KO", 2, 70.0, "USD", 0.86, 1.15, -141.15),
    (date(2026, 3, 9), "BUY", "AIXA.DE", 6, 20.0, "EUR", 1.0, 1.0, -121.0),
    (date(2026, 4, 13), "BUY", "JNJ", 1, 235.0, "USD", 0.855, 1.17, -236.17),
    (date(2026, 6, 1), "BUY", "KO", 1, 78.0, "USD", 0.86, 0.0, -78.0),
    (date(2026, 7, 1), "DIVIDEND", "KO", None, None, "USD", 0.865, 0.0, 1.55),
    (date(2026, 8, 17), "SELL", "AIXA.DE", 2, 25.0, "EUR", 1.0, 1.0, 49.0),
    (date(2026, 9, 9), "DIVIDEND", "JNJ", None, None, "USD", 0.86, 0.0, 1.30),
]


class SilentEcbRates:
    """Le vrai client BCE, muet sur les seuls taux de référence."""

    def __init__(self, real):
        self.real = real

    async def get_eurusd_reference_rates(self, *args, **kwargs):
        raise RuntimeError("fixing rendu muet par le generateur")

    def __getattr__(self, name):
        return getattr(self.real, name)


def rows():
    return [
        Transaction(
            date=d, transaction_type=kind, ticker=ticker,
            company=f"Société d'exemple {ticker}", quantity=q, unit_price=p,
            currency=cur, fees=fees, net_cash_flow=ncf, fx_rate_to_eur=fx,
        )
        for d, kind, ticker, q, p, cur, fx, fees, ncf in BOOK
    ]


async def call(book, ecb_wrapper=None):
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
    app.state.ecb = ecb_wrapper(ecb) if ecb_wrapper else ecb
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
            "route reelle get_performance du back (main apres #727, forme v3), appelee par HTTP "
            f"sur une base SQLite d'exemple, sources reelles, le {today} ; fixing muet et pont "
            "refuse SIMULES ; voir gen_portfolio_bridge_2026_11_30.py"
        ),
        "content": await call(rows()),
        "ecb_unavailable": await call(rows(), SilentEcbRates),
    }
    real_build = portfolio_service.build_bridge
    portfolio_service.build_bridge = lambda *a, **k: bridge_unavailable(REASON_CURVE_MISMATCH)
    out["bridge_refused"] = await call(rows())
    portfolio_service.build_bridge = real_build
    out["empty"] = await call([])

    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=2, default=str)
    for k, v in out.items():
        if k.startswith("_"):
            continue
        b = v["body"]
        bridge = b.get("bridge") or {}
        sys.stdout.write(
            f"{k} {v['_http_status']} {b.get('unavailable_reason')} {bridge.get('unavailable_reason')} "
            f"{bridge.get('states_twr_pct')} {(b.get('twr') or {}).get('cumulative_pct')} "
            f"ecb={(bridge.get('ecb_fixing') or {}).get('gap_vs_served_twr_pp')} "
            f"{(bridge.get('ecb_fixing') or {}).get('unavailable_reason')} "
            f"fx={bridge.get('fx_by_line_pp')}\n"
        )


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1]))
