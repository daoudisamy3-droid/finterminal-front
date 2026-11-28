"""Produit `scripts/fixtures/transactions_fx_source_2026_11_28.json` (F31).

Copié ici pour la traçabilité ; il ne tourne PAS depuis le front. Lancé depuis
la racine de `finterminal-back` (`main` au 2026-11-28, après `#650`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

Le VRAI routeur est monté sur une base SQLite EN MÉMOIRE (jamais la production),
transactions d'EXEMPLE sur des titres publics ; vrais `FXService` et `EcbClient`
(réseau réel). Les cinq provenances que la table peut porter :
- `auto_bce` : saisie datée d'un jour publié ;
- `auto_cours` : saisie datée du jour du passage, sans fixing (un samedi) ;
- `manual` : taux fourni à la saisie ;
- `auto` : ligne ancienne, rejouée par `POST /transactions/bulk` ;
- une ligne en EUR (taux 1, jamais affiché).
La sortie est le corps de `GET /transactions`, tel que servi.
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


def line(day, ticker, currency="USD", **extra):
    return {
        "date": day, "transaction_type": "BUY", "ticker": ticker,
        "company": f"Société d'exemple {ticker}", "quantity": 2, "unit_price": 100.0,
        "currency": currency, "fees": 1.0, "net_cash_flow": -201.0, **extra,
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

    async def _db():
        async with factory() as db:
            yield db

    app.dependency_overrides[get_db] = _db
    today = date.today().isoformat()
    base = "/api/v1/portfolio/transactions"
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://exemple", timeout=300) as c:
        r = await c.post(f"{base}/bulk", json=[line("2025-01-06", "RIO", fx_rate_to_eur=0.96, fx_rate_source="auto")])
        r.raise_for_status()
        for body in (
            line("2026-11-26", "EOG"),
            line(today, "CRWD"),
            line("2026-11-25", "NVO", fx_rate_to_eur=0.91),
            line("2026-11-24", "AIXA.DE", currency="EUR"),
        ):
            r = await c.post(base, json=body)
            r.raise_for_status()
        listed = await c.get(base)
        listed.raise_for_status()
    await engine.dispose()

    out = {
        "_provenance": (
            "routes reelles POST /transactions, POST /transactions/bulk et GET /transactions "
            f"du back (main au 2026-11-28), le {today} ; base SQLite d'exemple en memoire ; "
            "vrais FXService et EcbClient (reseau reel) ; voir "
            "gen_transactions_fx_source_2026_11_28.py"
        ),
        "_today": today,
        "rows": listed.json(),
    }
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=2)
    for row in out["rows"]:
        print(row["ticker"], row["date"], row["currency"], row["fx_rate_to_eur"], row["fx_rate_source"])


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1]))
