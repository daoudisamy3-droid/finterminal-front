"""Produit `scripts/fixtures/fund_attribution_2026_12_29.json` du front (F172).

Ne tourne PAS depuis le front. Lancé depuis la racine de `finterminal-back`
(`main` à `297698b5`, 2026-12-29) :

    .venv/Scripts/python <ce fichier> <chemin du json>

Les payloads sortent de la VRAIE route `get_fund_attribution`
(`app/routes/fund.py`), sur une base SQLite en mémoire créée par les vraies
tables, valorisée par le VRAI job du soir (`FundBookService.run_evening`), un
soir par séance. Seules les SOURCES de cours et de change sont des doubles :
`EXA` (dollar) et `EXE.PA` (euro) sont fictifs, exprès. Le fixing BCE BOUGE
d'une séance à l'autre, sinon l'effet de change serait nul partout et l'écran
n'aurait rien à séparer.

`vide` : la même route sur une base sans ligne. `unreachable` : la vraie route
avec `AsyncSessionLocal = None`. La production n'a aucune ligne fictive au
2026-12-29 (`fund_book` lu par le MCP : `lines: []`), donc rien à y figer.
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

SESSIONS = [date(2026, 11, d) for d in (9, 10, 11, 12, 13)]
CLOSES = {
    "EXA": [100.0, 104.0, 103.0, 108.0, 111.0],
    "EXE.PA": [40.0, 40.5, 39.8, 41.0, 41.2],
}
CURRENCY = {"EXA": "USD", "EXE.PA": "EUR"}
# Dollars pour un euro, comme la BCE les publie : le livre en tire l'inverse.
EURUSD = [1.16, 1.15, 1.17, 1.16, 1.14]


class FakeYF:
    async def get_history(self, symbol, period="max", interval="1d", *, auto_adjust=True):
        # `Stock Splits` à 0 : sans la colonne, le job du soir refuse de
        # valoriser (plan de divisions NON LU, D239) et la route ne rend rien.
        return [
            {"Date": d.isoformat(), "Close": c, "Stock Splits": 0.0}
            for d, c in zip(SESSIONS, CLOSES[symbol])
        ]

    async def get_info(self, symbol):
        tz = "Europe/Paris" if CURRENCY[symbol] == "EUR" else "America/New_York"
        return {"currency": CURRENCY[symbol], "exchangeTimezoneName": tz}


class MovingEcb:
    async def get_eurusd_reference_rates(self, start, end):
        return {d.isoformat(): r for d, r in zip(SESSIONS, EURUSD)}


async def add(factory, *, recorded_at, symbol, role, thesis):
    async with factory() as session:
        res = await session.execute(insert(FundProposal).values(
            recorded_at=recorded_at, symbol=symbol, role=role, action="BUY",
            conviction=3, horizon_days=180, notional_eur=1000.0, thesis=thesis))
        await session.execute(insert(FundPosition).values(
            proposal_id=res.inserted_primary_key[0], symbol=symbol, quote_symbol=symbol,
            pending_reason=PENDING_REASON_NO_SESSION_YET))
        await session.commit()


async def base():
    engine = create_async_engine("sqlite+aiosqlite:///:memory:")
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    return engine, async_sessionmaker(engine, expire_on_commit=False, class_=AsyncSession)


async def main(out):
    request = SimpleNamespace(app=SimpleNamespace(state=SimpleNamespace(yfinance=FakeYF())))

    engine, factory = await base()
    await add(factory, recorded_at=datetime(2026, 11, 8, 14, 0, tzinfo=UTC), symbol="EXA",
              role="analyste-tech", thesis="Exemple : ligne en dollars.")
    await add(factory, recorded_at=datetime(2026, 11, 8, 14, 5, tzinfo=UTC), symbol="EXE.PA",
              role="analyste-industrie", thesis="Exemple : ligne en euros.")
    service = FundBookService(factory, FakeYF(), MovingEcb())
    for d in SESSIONS:
        await service.run_evening(now=datetime(d.year, d.month, d.day, 23, 30, tzinfo=UTC))
    db_module.AsyncSessionLocal = factory
    lignes = await fund_routes.get_fund_attribution(request)
    db_module.AsyncSessionLocal = None
    await engine.dispose()

    engine, factory = await base()
    db_module.AsyncSessionLocal = factory
    vide = await fund_routes.get_fund_attribution(request)
    db_module.AsyncSessionLocal = None
    await engine.dispose()

    unreachable = await fund_routes.get_fund_attribution(request)

    payload = {
        "_provenance": "route reelle du back sur base SQLite d'exemple, fixing BCE simule qui bouge, "
                       "voir gen_fund_attribution_2026_12_29.py",
        "lignes": lignes,
        "vide": vide,
        "unreachable": unreachable,
    }
    with open(out, "w", encoding="utf-8") as fh:
        json.dump(payload, fh, ensure_ascii=False, indent=2, default=str)
    print("ok", [(l["symbol"], l["summary"]["attributed"]) for l in lignes["data"]["lines"]])


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1]))
