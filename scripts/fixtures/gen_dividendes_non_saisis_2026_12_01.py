"""Produit `scripts/fixtures/dividendes_non_saisis_2026_12_01.json` (F51).

Copié ici pour la traçabilité ; il ne tourne PAS depuis le front. Lancé depuis
la racine de `finterminal-back` (`main` après `#785`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

La VRAIE route `GET /portfolio/dividends/unrecorded` est montée avec le vrai
routeur et appelée par HTTP, sur une base SQLite EN MÉMOIRE (jamais la
production) remplie d'opérations d'EXEMPLE ; les montants par action viennent
du vrai `YFinanceService` (réseau réel). La route lit l'horloge UTC.

Cas :
- `lines` : des oublis (RIO, EOG), un versement pas encore en retard (MSFT,
  acheté en octobre) et un dividende d'EOG saisi, qui ne paraît donc pas ;
- `mute` : le même carnet, la source rendue muette sur RIO seul ;
- `mute_all_clear` : un carnet dont la seule ligne est muette ;
- `mixed` : une ligne achetée en deux devises (`currency` null) ;
- `empty` : carnet vide.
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
from app.services.yfinance_service import YFinanceService

URL = "/api/v1/portfolio/dividends/unrecorded"


class SilentOn:
    """Le vrai service, muet sur un symbole : la route doit le nommer."""

    def __init__(self, real, silent_symbol):
        self.real = real
        self.silent_symbol = silent_symbol

    async def get_dividends(self, symbol):
        if symbol == self.silent_symbol:
            raise RuntimeError("source rendue muette par le generateur")
        return await self.real.get_dividends(symbol)

    def __getattr__(self, name):
        return getattr(self.real, name)


def buy(d, ticker, isin, quantity, currency="USD"):
    return Transaction(
        date=d, transaction_type="BUY", ticker=ticker, isin=isin,
        company=f"Société d'exemple {ticker}", quantity=quantity, unit_price=50.0,
        currency=currency, fees=0.0, net_cash_flow=-50.0 * quantity,
        fx_rate_to_eur=1.0 if currency == "EUR" else 0.86,
    )


def book():
    return [
        buy(date(2026, 7, 1), "RIO", "US7672041008", 2),
        buy(date(2026, 7, 1), "EOG", "US26875P1012", 3),
        Transaction(
            date=date(2026, 8, 16), transaction_type="DIVIDEND", ticker="EOG",
            isin="US26875P1012", company="Société d'exemple EOG", currency="USD",
            dividend_amount=2.5, net_cash_flow=2.5, fees=0.0, fx_rate_to_eur=0.86,
        ),
        buy(date(2026, 10, 1), "MSFT", "US5949181045", 1),
    ]


async def call(rows, yfinance):
    engine = create_async_engine("sqlite+aiosqlite:///:memory:")
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    factory = async_sessionmaker(engine, expire_on_commit=False, class_=AsyncSession)
    async with factory() as s:
        s.add_all(rows)
        await s.commit()
    app = FastAPI()
    app.include_router(routes.router)
    app.state.cache = Cache()
    app.state.yfinance = yfinance

    async def _db():
        async with factory() as db:
            yield db

    app.dependency_overrides[get_db] = _db
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://exemple") as c:
        r = await c.get(URL, timeout=300)
    await engine.dispose()
    return {"_http_status": r.status_code, "body": r.json()}


async def main(out_path):
    real = YFinanceService(cache=Cache())
    out = {
        "_provenance": (
            "route reelle GET /portfolio/dividends/unrecorded du back (main apres #785), le "
            f"{date.today().isoformat()} ; base SQLite en memoire, operations d'exemple, montants "
            "par action du vrai YFinanceService ; voir gen_dividendes_non_saisis_2026_12_01.py"
        ),
        "lines": await call(book(), real),
        "mute": await call(book(), SilentOn(real, "RIO")),
        "mute_all_clear": await call(
            [buy(date(2026, 7, 1), "RIO", "US7672041008", 2)], SilentOn(real, "RIO")
        ),
        "mixed": await call(
            [
                buy(date(2026, 7, 1), "RIO", "US7672041008", 2),
                buy(date(2026, 7, 2), "RIO", "US7672041008", 1, currency="EUR"),
            ],
            real,
        ),
        "empty": await call([], real),
    }
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=2)
        fh.write("\n")
    for key, case in out.items():
        if key.startswith("_"):
            continue
        sys.stdout.write(f"{key} {case['_http_status']} {json.dumps(case['body'])}\n")


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1]))
