"""Produit `scripts/fixtures/fund_scorecard_brut_2026_12_25.json` du front (F162).

Ne tourne PAS depuis le front. Lancé depuis la racine de `finterminal-back`
(`main` à `bb6ea696`, après D241 `#1329`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

Le payload sort de la VRAIE route `get_fund_scorecard`, sur une base SQLite en
mémoire créée par les vraies tables, après le VRAI job du soir. La production
n'a encore aucune proposition (lue au MCP le 2026-12-25 : `proposals` 0, tout
`null` avec `insufficient_history`) : sans un jeu d'exemple, ni le brut ni le net
n'auraient un seul nombre à montrer. Seules les sources de cours et de change sont
des doubles. Les symboles `EX01` à `EX26` sont fictifs, exprès.

26 lignes soldées, seuil de 25 franchi. Chacune entre à 100 et sort entre 98 et
110,5 : quatre sortent entre 100 et 102,02, donc GAGNANTES avant frais et
PERDANTES après, ce qui est exactement ce que l'écran doit rendre lisible.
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
SYMBOLS = [f"EX{i:02d}" for i in range(1, 27)]
ROLES = ["analyste-tech", "analyste-energie"]
EXIT_PRICE = {s: 98.0 + 0.5 * i for i, s in enumerate(SYMBOLS)}
CLOSES = {s: [100.0, 100.5, 101.0, EXIT_PRICE[s], EXIT_PRICE[s] + 0.2] for s in SYMBOLS}
CLOSES["ISDW.L"] = [10.0, 10.05, 10.02, 10.10, 10.12]


class FakeYF:
    async def get_history(self, symbol, period="max", interval="1d", *, auto_adjust=True):
        return [{"Date": d.isoformat(), "Close": c} for d, c in zip(SESSIONS, CLOSES[symbol])]

    async def get_info(self, symbol):
        return {"currency": "USD", "exchangeTimezoneName": "America/New_York"}


class FakeEcb:
    async def get_eurusd_reference_rates(self, start, end):
        return {start.isoformat(): 1.16}


async def add(factory, *, recorded_at, symbol, role, action="BUY", position=True):
    async with factory() as session:
        res = await session.execute(insert(FundProposal).values(
            recorded_at=recorded_at, symbol=symbol, role=role, action=action,
            conviction=3, horizon_days=90, notional_eur=1000.0,
            thesis="Exemple : ligne fictive du jeu de mesure."))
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

    for i, symbol in enumerate(SYMBOLS):
        role = ROLES[i % 2]
        await add(factory, recorded_at=datetime(2026, 11, 9, 14, i, tzinfo=UTC),
                  symbol=symbol, role=role)
        exit_id = await add(factory, recorded_at=datetime(2026, 11, 11, 21, i, tzinfo=UTC),
                            symbol=symbol, role=role, action="EXIT", position=False)
        async with factory() as session:
            pos = (await session.execute(
                select(FundPosition).where(FundPosition.symbol == symbol))).scalar_one()
            pos.exit_proposal_id = exit_id
            session.add(pos)
            await session.commit()

    service = FundBookService(factory, FakeYF(), FakeEcb())
    for d in SESSIONS:
        await service.run_evening(now=datetime(d.year, d.month, d.day, 23, 30, tzinfo=UTC))

    db_module.AsyncSessionLocal = factory
    request = SimpleNamespace(app=SimpleNamespace(state=SimpleNamespace(yfinance=FakeYF(), ecb=FakeEcb())))
    scorecard = await fund_routes.get_fund_scorecard(request)
    db_module.AsyncSessionLocal = None
    await engine.dispose()

    payload = {
        "_provenance": "route reelle du back sur base SQLite d'exemple (26 lignes soldees), "
                       "voir gen_fund_scorecard_brut_2026_12_25.py",
        "scorecard": scorecard,
    }
    with open(out, "w", encoding="utf-8") as fh:
        json.dump(payload, fh, ensure_ascii=False, indent=2, default=str)
    o = scorecard["data"]["overall"]
    print("ok", o["closed"], "soldees", o["hit_rate"]["value"], o["hit_rate_gross"]["value"])


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1]))
