"""Produit `scripts/fixtures/transactions_change_2026_11_28.json` (F33).

Copié ici pour la traçabilité ; il ne tourne PAS depuis le front. Lancé depuis
la racine de `finterminal-back` (`main` au 2026-11-28, après `#656`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

Le VRAI routeur est monté sur une base SQLite EN MÉMOIRE (jamais la production),
mouvements de trésorerie d'EXEMPLE ; vrais `FXService`, `EcbClient`,
`YFinanceService` et `PortfolioService` (réseau réel). Le geste rejoué est celui
de l'écran : deux versements et un retrait sont saisis, puis le retrait et le
versement en dollars sont REQUALIFIÉS par `PUT` en sortie et entrée de change.
`before` et `after` sont les blocs servis par `GET /summary` de part et d'autre ;
`refused` est le 422 d'une sortie de change saisie en négatif.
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
from app.db.models import Base
from app.routes import portfolio as routes
from app.services.ecb import EcbClient
from app.services.fx import FXService
from app.services.portfolio_service import PortfolioService
from app.services.yfinance_service import YFinanceService


def movement(kind, amount, currency="EUR"):
    return {
        "date": "2026-03-03", "transaction_type": kind,
        "currency": currency, "net_cash_flow": amount,
    }


async def main(out_path):
    engine = create_async_engine("sqlite+aiosqlite:///:memory:")
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    factory = async_sessionmaker(engine, expire_on_commit=False, class_=AsyncSession)

    app = FastAPI()
    app.include_router(routes.router)
    cache = Cache()
    app.state.cache = cache
    app.state.fx = FXService(cache=cache, ecb=EcbClient(cache=cache))
    app.state.yfinance = YFinanceService(cache=cache)
    app.state.portfolio = PortfolioService(
        cache=cache, fx=app.state.fx, yfinance=app.state.yfinance
    )

    async def _db():
        async with factory() as db:
            yield db

    app.dependency_overrides[get_db] = _db
    base = "/api/v1/portfolio"
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://exemple", timeout=300) as c:

        async def call(method, path, **kw):
            r = await c.request(method, f"{base}{path}", **kw)
            r.raise_for_status()
            return r.json()

        async def totals():
            body = await call("GET", "/summary")
            t = body["totals"]
            return {
                "fx_as_of": body["fx_as_of"],
                "cash_eur": t["cash_eur"],
                "cash_unavailable_reason": t["cash_unavailable_reason"],
                "cash_diagnostics": t["cash_diagnostics"],
            }

        ids = {}
        for key, body in (
            ("versement", movement("DEPOSIT", 200.0)),
            ("sortie", movement("WITHDRAWAL", 72.74)),
            ("entree", movement("DEPOSIT", 83.93, "USD")),
        ):
            ids[key] = (await call("POST", "/transactions", json=body))["id"]
        before = await totals()
        await call("PUT", f"/transactions/{ids['sortie']}",
                   json=movement("FX_CONVERSION_OUT", 72.74))
        await call("PUT", f"/transactions/{ids['entree']}",
                   json=movement("FX_CONVERSION_IN", 83.93, "USD"))
        after = await totals()
        rows = await call("GET", "/transactions")
        refused = await c.post(f"{base}/transactions", json=movement("FX_CONVERSION_OUT", -10.0))
    await engine.dispose()

    out = {
        "_provenance": (
            "routes reelles POST, PUT et GET /transactions et GET /summary du back "
            f"(main au 2026-11-28, apres #656), le {date.today().isoformat()} ; base SQLite "
            "d'exemple en memoire ; vrais services (reseau reel) ; voir "
            "gen_transactions_change_2026_11_28.py"
        ),
        "rows": rows,
        "before": before,
        "after": after,
        "refused": {"status": refused.status_code, "body": refused.json()},
    }
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=2)
    for row in rows:
        print(row["id"], row["transaction_type"], row["currency"], row["net_cash_flow"])
    print(before["cash_eur"], after["cash_eur"], refused.status_code)


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1]))
