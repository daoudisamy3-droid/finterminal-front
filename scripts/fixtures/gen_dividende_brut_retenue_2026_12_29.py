"""Produit `scripts/fixtures/dividende_brut_retenue_2026_12_29.json` (F177).

Copié ici pour la traçabilité ; il ne tourne PAS depuis le front. Lancé depuis
la racine de `finterminal-back` (`main` au 2026-12-29, après `#1445`, lot 22-3b) :

    .venv/Scripts/python <ce fichier> <chemin du json>

Le VRAI routeur est monté sur une base SQLite EN MÉMOIRE (jamais la production),
avec les six règles de la base déclarées dans `Transaction` ; vrais `FXService`,
`EcbClient`, `YFinanceService` et `PortfolioService` (réseau réel). Montants
d'EXEMPLE. Le geste rejoué est celui de l'écran : un dividende saisi avec brut
et retenue, modifié en renvoyant les deux champs, puis vidé par deux `null` ;
et les refus que la saisie peut rencontrer, chacun tel que la route le sert.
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


def dividend(net, gross=None, tax=None, *, with_fields=True, notes=None):
    body = {
        "date": "2026-08-03", "transaction_type": "DIVIDEND", "ticker": "EOG",
        "company": "EOG Resources, Inc.", "isin": "US26875P1012",
        "currency": "USD", "net_cash_flow": net, "notes": notes,
    }
    if with_fields:
        body["dividend_gross_amount"] = gross
        body["dividend_withholding_tax"] = tax
    return body


async def main(out_path):
    # Les six règles sont dans le CREATE TABLE de `create_all` depuis 22-3b :
    # SQLite les applique comme Postgres.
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

        async def refused(body):
            r = await c.post(f"{base}/transactions", json=body)
            return {"sent": body, "status": r.status_code, "body": r.json()}

        created = await call("POST", "/transactions", json=dividend(0.32, 0.38, 0.06))
        tx_id = created["id"]
        edited = await call(
            "PUT", f"/transactions/{tx_id}",
            json=dividend(0.32, 0.38, 0.05, notes="relevé de septembre"),
        )
        kept = await call(
            "PUT", f"/transactions/{tx_id}",
            json=dividend(0.32, with_fields=False, notes="sans les deux champs"),
        )
        cleared = await call(
            "PUT", f"/transactions/{tx_id}", json=dividend(0.32, None, None)
        )
        without = await call("POST", "/transactions", json=dividend(0.66, None, None))
        rows = await call("GET", "/transactions")

        refusals = {
            "gross_only": await refused(dividend(0.32, 0.38, None)),
            "tax_above_gross": await refused(dividend(0.32, 0.38, 0.40)),
            "net_above_gross": await refused(dividend(0.50, 0.38, 0.06)),
            "negative_gross": await refused(dividend(0.32, -0.38, 0.06)),
        }
    await engine.dispose()

    out = {
        "_provenance": (
            "routes reelles POST, PUT et GET /transactions du back (main au "
            f"2026-12-29, apres #1445, lot 22-3b), le {date.today().isoformat()} ; "
            "base SQLite d'exemple en memoire, montants d'EXEMPLE ; vrais services "
            "(reseau reel) ; voir gen_dividende_brut_retenue_2026_12_29.py"
        ),
        "created": created,
        "edited": edited,
        "kept_when_absent": kept,
        "cleared": cleared,
        "without_fields": without,
        "rows": rows,
        "refusals": refusals,
    }
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=2)
    for key in ("created", "edited", "kept_when_absent", "cleared", "without_fields"):
        row = out[key]
        print(key, row["dividend_gross_amount"], row["dividend_withholding_tax"])
    for key, r in refusals.items():
        print(key, r["status"])


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1]))
