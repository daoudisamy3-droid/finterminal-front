"""Produit `scripts/fixtures/fund_book_taux_2026_12_21.json` du front (F161).

Ne tourne PAS depuis le front. Lancé depuis la racine de `finterminal-back`
(`main` à `e9570dbf`, D240) :

    .venv/Scripts/python <ce fichier> <chemin du json>

Le payload sort de la VRAIE route `get_fund_book`, sur une base SQLite en mémoire
créée par les vraies tables, après le VRAI job du soir. Seules les sources de
cours et de change sont des doubles : la BCE ne rend aucun taux, ce qui est le
cas observé par D240. `EXA` (dollar) est fictif, exprès.
"""

import asyncio
import json
import os
import sys

sys.path.insert(0, os.getcwd())
from datetime import date, datetime, timezone
from types import SimpleNamespace

from sqlalchemy import insert
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.db import database as db_module
from app.db.models import Base, FundPosition, FundProposal
from app.routes import fund as fund_routes
from app.services.fund_book import FundBookService
from app.services.fund_journal import PENDING_REASON_NO_SESSION_YET

UTC = timezone.utc
SESSIONS = [date(2026, 11, d) for d in (9, 10, 11)]


class FakeYF:
    async def get_history(self, symbol, period="max", interval="1d", *, auto_adjust=True):
        return [{"Date": d.isoformat(), "Close": 100.0 + i} for i, d in enumerate(SESSIONS)]

    async def get_info(self, symbol):
        return {"currency": "USD", "exchangeTimezoneName": "America/New_York"}


class MuteEcb:
    async def get_eurusd_reference_rates(self, start, end):
        return {}


async def main(out):
    engine = create_async_engine("sqlite+aiosqlite:///:memory:")
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    factory = async_sessionmaker(engine, expire_on_commit=False, class_=AsyncSession)

    async with factory() as session:
        res = await session.execute(insert(FundProposal).values(
            recorded_at=datetime(2026, 11, 9, 14, 0, tzinfo=UTC), symbol="EXA",
            role="analyste-tech", action="BUY", conviction=4, horizon_days=180,
            notional_eur=1000.0,
            thesis="Exemple : ligne en dollars, taux de change non lu."))
        await session.execute(insert(FundPosition).values(
            proposal_id=res.inserted_primary_key[0], symbol="EXA", quote_symbol="EXA",
            pending_reason=PENDING_REASON_NO_SESSION_YET))
        await session.commit()

    service = FundBookService(factory, FakeYF(), MuteEcb())
    for d in SESSIONS:
        await service.run_evening(now=datetime(d.year, d.month, d.day, 23, 30, tzinfo=UTC))

    db_module.AsyncSessionLocal = factory
    request = SimpleNamespace(app=SimpleNamespace(state=SimpleNamespace(yfinance=FakeYF())))
    book = await fund_routes.get_fund_book(request)
    db_module.AsyncSessionLocal = None
    await engine.dispose()

    payload = {
        "_provenance": "route reelle du back sur base SQLite d'exemple, BCE sans taux (simulee), "
                       "voir gen_fund_book_taux_2026_12_21.py",
        "book": book,
    }
    with open(out, "w", encoding="utf-8") as fh:
        json.dump(payload, fh, ensure_ascii=False, indent=2, default=str)
    print("ok", [line["pending_reason"] for line in book["data"]["lines"]])


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1]))
