"""Produit `scripts/fixtures/plus_values_2026_12_01.json` (F52).

Copié ici pour la traçabilité ; il ne tourne PAS depuis le front. Lancé depuis
la racine de `finterminal-back` (`main` après `#790`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

La VRAIE route `GET /portfolio/capital-gains` est montée avec le vrai routeur et
appelée par HTTP, sur une base SQLite EN MÉMOIRE (jamais la production) remplie
d'opérations d'EXEMPLE ; le change vient du vrai `EcbClient` et les splits du
vrai `YFinanceService` (réseau réel). La route lit l'horloge UTC.

Cas :
- `lines` : un gain, une perte à produit net négatif (frais plus grands que la
  vente), un achat et une vente le même jour ;
- `unavailable` : une vente sans ISIN et une vente de plus que le stock ;
- `ecb_mute` : la BCE rendue muette ;
- `splits_mute` : les splits rendus muets ;
- `empty` : un carnet sans aucune vente.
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
from app.services.yfinance_service import YFinanceService

URL = "/api/v1/portfolio/capital-gains"
MSFT = "US5949181045"
KO = "US1912161007"


class MuteEcb:
    async def get_eurusd_reference_rates(self, *args, **kwargs):
        return None


class MuteSplits:
    def __init__(self, real):
        self.real = real

    async def get_splits(self, symbol):
        raise RuntimeError("source rendue muette par le generateur")

    def __getattr__(self, name):
        return getattr(self.real, name)


def op(d, kind, ticker, isin, quantity, price, fees=1.0, currency="USD"):
    flow = quantity * price
    return Transaction(
        date=d, transaction_type=kind, ticker=ticker, isin=isin,
        company=f"Société d'exemple {ticker}", quantity=quantity, unit_price=price,
        currency=currency, fees=fees,
        net_cash_flow=-(flow + fees) if kind == "BUY" else flow - fees,
        fx_rate_to_eur=1.0 if currency == "EUR" else 0.86,
    )


def book():
    return [
        op(date(2026, 3, 2), "BUY", "MSFT", MSFT, 2, 400.0),
        op(date(2026, 5, 4), "SELL", "MSFT", MSFT, 1, 430.0),
        op(date(2026, 8, 6), "SELL", "MSFT", MSFT, 0.001, 420.0),
        op(date(2026, 9, 1), "BUY", "KO", KO, 3, 70.0),
        op(date(2026, 9, 1), "SELL", "KO", KO, 1, 71.0),
    ]


def broken():
    return [
        op(date(2026, 3, 2), "BUY", "MSFT", MSFT, 1, 400.0),
        op(date(2026, 5, 4), "SELL", "MSFT", MSFT, 2, 430.0),
        op(date(2026, 6, 1), "BUY", "KO", None, 2, 70.0),
        op(date(2026, 7, 1), "SELL", "KO", None, 1, 75.0),
    ]


async def call(rows, yfinance, ecb):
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
    app.state.ecb = ecb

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
    ecb = EcbClient(cache=Cache())
    out = {
        "_provenance": (
            "route reelle GET /portfolio/capital-gains du back (main apres #790), le "
            f"{date.today().isoformat()} ; base SQLite en memoire, operations d'exemple, change "
            "du vrai EcbClient ; voir gen_plus_values_2026_12_01.py"
        ),
        "lines": await call(book(), real, ecb),
        "unavailable": await call(broken(), real, ecb),
        "ecb_mute": await call(book()[:2], real, MuteEcb()),
        "splits_mute": await call(book()[:2], MuteSplits(real), ecb),
        "empty": await call(book()[:1], real, ecb),
    }
    await ecb.close()
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=2)
        fh.write("\n")
    for key, case in out.items():
        if key.startswith("_"):
            continue
        lines = [
            (r["ticker"], r["l524_result_eur"], r["unavailable_reason"], r["to_verify"])
            for r in case["body"].get("lines", [])
        ]
        sys.stdout.write(f"{key} {case['_http_status']} {lines}\n")


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1]))
