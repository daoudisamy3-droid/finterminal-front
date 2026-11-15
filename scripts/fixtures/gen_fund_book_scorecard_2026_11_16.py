"""Produit `scripts/fixtures/fund_book_scorecard_2026_11_16.json` du front.

Copié ici pour la traçabilité ; il ne tourne PAS depuis le front. Lancé depuis
la racine de `finterminal-back` (`main` au 2026-11-16, `ca402c2`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

Les payloads sortent des VRAIES routes `get_fund_book` et `get_fund_scorecard`
(`app/routes/fund.py`), sur une base SQLite en mémoire créée par les vraies
tables, remplie par des propositions insérées comme le fait
`scripts.record_proposal`, puis valorisée par le VRAI job du soir
(`FundBookService.run_evening`), un soir par séance. Seules les SOURCES de
cours et de change sont des doubles (les mêmes que `tests/test_fund_book.py`) :
les symboles `EXA`, `EXB`, `EXC.T`, `EXD` sont fictifs, exprès, pour qu'aucune
valeur d'exemple ne puisse être lue comme le cours d'un vrai titre.

`unreachable` sort de la vraie route avec `AsyncSessionLocal = None`. Les
réponses de PRODUCTION (livre vide) sont à part, dans `fund_prod_2026_11_16.json`.
"""

import asyncio
import json
import os
import sys

sys.path.insert(0, os.getcwd())
from datetime import date, datetime, timezone
from types import SimpleNamespace

from sqlalchemy import insert, select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.db import database as db_module
from app.db.models import Base, FundPosition, FundProposal
from app.routes import fund as fund_routes
from app.services.fund_book import FundBookService
from app.services.fund_journal import PENDING_REASON_NO_SESSION_YET

UTC = timezone.utc

SESSIONS = [date(2026, 11, d) for d in (9, 10, 11, 12, 13)]
CLOSES = {
    "EXA": [100.0, 104.0, 103.0, 108.0, 111.0],
    "EXB": [50.0, 49.0, 47.5, 46.0, 46.5],
    "EXD": [20.0, 20.4, 20.2, 20.9, 21.1],
    "EXC.T": [3000.0, 3010.0, 3050.0, 3020.0, 3060.0],
    "ISDW.L": [10.0, 10.05, 10.02, 10.10, 10.12],
}
CURRENCY = {"EXA": "USD", "EXB": "USD", "EXD": "USD", "EXC.T": "JPY", "ISDW.L": "USD"}


class FakeYF:
    async def get_history(self, symbol, period="max", interval="1d", *, auto_adjust=True):
        return [
            {"Date": d.isoformat(), "Close": c}
            for d, c in zip(SESSIONS, CLOSES[symbol])
        ]

    async def get_info(self, symbol):
        return {"currency": CURRENCY[symbol], "exchangeTimezoneName": "America/New_York"}


class FakeEcb:
    async def get_eurusd_reference_rates(self, start, end):
        return {start.isoformat(): 1.16}


async def add(factory, *, recorded_at, symbol, role, conviction, horizon, thesis,
              action="BUY", position=True):
    async with factory() as session:
        res = await session.execute(insert(FundProposal).values(
            recorded_at=recorded_at, symbol=symbol, role=role, action=action,
            conviction=conviction, horizon_days=horizon, notional_eur=1000.0,
            thesis=thesis))
        pid = res.inserted_primary_key[0]
        if position:
            await session.execute(insert(FundPosition).values(
                proposal_id=pid, symbol=symbol, quote_symbol=symbol,
                pending_reason=PENDING_REASON_NO_SESSION_YET))
        await session.commit()
    return pid


async def main(out):
    engine = create_async_engine("sqlite+aiosqlite:///:memory:")
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    factory = async_sessionmaker(engine, expire_on_commit=False, class_=AsyncSession)

    await add(factory, recorded_at=datetime(2026, 11, 9, 14, 0, tzinfo=UTC), symbol="EXA",
              role="analyste-tech", conviction=4, horizon=180,
              thesis="Exemple : marge brute en hausse sur quatre trimestres.")
    await add(factory, recorded_at=datetime(2026, 11, 9, 14, 5, tzinfo=UTC), symbol="EXB",
              role="analyste-energie", conviction=2, horizon=90,
              thesis="Exemple : stocks en baisse, valorisation sous la médiane.")
    await add(factory, recorded_at=datetime(2026, 11, 10, 14, 0, tzinfo=UTC), symbol="EXC.T",
              role="analyste-tech", conviction=3, horizon=365,
              thesis="Exemple : ligne cotée en yen, hors des devises du livre.")
    exit_id = await add(factory, recorded_at=datetime(2026, 11, 11, 21, 0, tzinfo=UTC),
                        symbol="EXB", role="analyste-energie", conviction=2, horizon=90,
                        thesis="Exemple : solde de la ligne.", action="EXIT", position=False)
    async with factory() as session:
        pos = (await session.execute(
            select(FundPosition).where(FundPosition.symbol == "EXB"))).scalar_one()
        pos.exit_proposal_id = exit_id
        session.add(pos)
        await session.commit()
    await add(factory, recorded_at=datetime(2026, 11, 13, 22, 0, tzinfo=UTC), symbol="EXD",
              role="analyste-sante", conviction=5, horizon=180,
              thesis="Exemple : proposée après la clôture du vendredi.")

    service = FundBookService(factory, FakeYF(), FakeEcb())
    for d in SESSIONS:
        await service.run_evening(now=datetime(d.year, d.month, d.day, 23, 30, tzinfo=UTC))

    db_module.AsyncSessionLocal = factory
    request = SimpleNamespace(app=SimpleNamespace(state=SimpleNamespace(yfinance=FakeYF())))
    book = await fund_routes.get_fund_book(request)
    scorecard = await fund_routes.get_fund_scorecard(request)
    db_module.AsyncSessionLocal = None
    unreachable = await fund_routes.get_fund_book(request)
    await engine.dispose()

    payload = {
        "_provenance": "routes reelles du back sur base SQLite d'exemple, voir gen_fund_fixtures.py",
        "book": book,
        "scorecard": scorecard,
        "unreachable": unreachable,
    }
    with open(out, "w", encoding="utf-8") as fh:
        json.dump(payload, fh, ensure_ascii=False, indent=2, default=str)
    print("ok", len(book["data"]["lines"]), "lignes")


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1]))
