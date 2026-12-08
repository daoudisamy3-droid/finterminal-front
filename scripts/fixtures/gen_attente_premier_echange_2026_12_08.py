"""Produit `scripts/fixtures/attente_premier_echange_2026_12_08.json` (F106).

Copié ici pour la traçabilité ; il ne tourne PAS depuis le front. Lancé depuis
la racine de `finterminal-back` (`main` après `#973`, D140, `/summary` en `v19`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

Les VRAIES routes `GET /portfolio/summary` et `GET /portfolio/benchmark` sont
montées avec le vrai routeur et appelées par HTTP, sur une base SQLite EN MÉMOIRE (jamais la production) remplie
d'opérations d'EXEMPLE ; cours, divisions et change viennent des vrais services
(réseau réel). Rien n'est rendu muet : la raison sort du vrai cours et du vrai
plan de divisions.

Carnet : `0SZ.F` achetée le 01/12/2026, avant la division qu'elle prend le
08/12/2026 (mesuré en D135-0 : aucun échange de la journée sur cette place),
et `AIXA.DE` détenue, valorisée, comme témoin.

Cas :
- `split_scale` : les deux lignes ;
- `valued` : `AIXA.DE` seule.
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
from app.services.ecb import EcbClient
from app.services.fx import FXService
from app.services.portfolio_service import PortfolioService
from app.services.yfinance_service import YFinanceService


def op(d, kind, ticker, quantity, price, currency, fx, fees=1.0):
    gross = quantity * price
    return Transaction(
        date=d, transaction_type=kind, ticker=ticker,
        company=f"Société d'exemple {ticker}", quantity=quantity, unit_price=price,
        currency=currency, fees=fees, fx_rate_to_eur=fx,
        net_cash_flow=-(gross + fees) if kind == "BUY" else gross - fees,
    )


def witness():
    return [op(date(2026, 3, 9), "BUY", "AIXA.DE", 3, 20.0, "EUR", 1.0)]


def book():
    return witness() + [op(date(2026, 12, 1), "BUY", "0SZ.F", 10, 0.5, "EUR", 1.0)]


async def call(rows):
    engine = create_async_engine("sqlite+aiosqlite:///:memory:")
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    factory = async_sessionmaker(engine, expire_on_commit=False, class_=AsyncSession)
    async with factory() as s:
        s.add_all(rows)
        await s.commit()
    cache = Cache()
    ecb = EcbClient(cache=cache)
    fx = FXService(cache=cache, ecb=ecb)
    app = FastAPI()
    app.include_router(routes.router)
    app.state.portfolio = PortfolioService(
        cache=cache, fx=fx, yfinance=YFinanceService(cache=cache)
    )

    async def _db():
        async with factory() as db:
            yield db

    app.dependency_overrides[get_db] = _db
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://exemple") as c:
        out = {}
        for name in ("summary", "benchmark"):
            r = await c.get(f"/api/v1/portfolio/{name}", timeout=300)
            out[name] = {"_http_status": r.status_code, "body": r.json()}
    # La courbe ne sert pas ici : des centaines de points par cas.
    out["benchmark"]["body"]["points"] = []
    await ecb.close()
    await engine.dispose()
    return out


async def main(out_path):
    out = {
        "_provenance": (
            "routes reelles GET /portfolio/summary et /portfolio/benchmark du back (main apres #973), le "
            f"{date.today().isoformat()} ; base SQLite en memoire, operations d'exemple, "
            "cours, divisions et change reels ; benchmark.points vide ; voir gen_attente_premier_echange_2026_12_08.py"
        ),
        "split_scale": await call(book()),
        "valued": await call(witness()),
    }
    with open(out_path, "w", encoding="utf-8", newline="\n") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=2)
        fh.write("\n")
    for key, case in out.items():
        if key.startswith("_"):
            continue
        s = case["summary"]
        sys.stdout.write(
            json.dumps(
                {
                    "cas": key,
                    "http": [s["_http_status"], case["benchmark"]["_http_status"]],
                    "version": s["body"].get("shape_version"),
                    "ouvertes": [
                        [p["ticker"], p["quantity"], p["current_price_native"],
                         p.get("price_priced_at"), p["current_value_eur"],
                         p.get("valuation_unavailable_reason")]
                        for p in s["body"].get("open_positions", [])
                    ],
                    "non_valorisees": s["body"].get("totals", {}).get("unpriced_lines"),
                },
                ensure_ascii=True,
            )
            + "\n"
        )


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1]))
