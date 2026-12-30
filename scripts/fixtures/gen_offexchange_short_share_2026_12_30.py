"""Produit `scripts/fixtures/offexchange_short_share_2026_12_30.json` du front (F182).

Ne tourne PAS depuis le front. Lancé depuis la racine de `finterminal-back`
(`main` à `9e9eefc`, 2026-12-30, PR #1507) :

    .venv/Scripts/python <ce fichier> <chemin du json>

Les payloads sortent de la VRAIE route `get_offexchange_short_share`
(`app/routes/offexchange_short_share.py`), sur une base SQLite en mémoire
remplie par le VRAI passage du soir (`scripts.refresh_offexchange_short_share.run`)
avec ses VRAIES sources : fichiers FINRA, composition Wikipédia, clôtures
Yahoo, lus en direct depuis le poste. Le jour de référence de la route est
fixé (`today_utc`) pour que l'âge servi ne dépende pas de l'heure du lancement.

Cas dérivés, chacun dit :
- `reel` : le passage du 2026-12-29, tel quel ;
- `seance_nulle` : les mêmes sources, mais les clôtures de douze titres
  retirées le 2026-12-29 (12/503 > 2 %) : la couverture tombe sous 98 % et la
  séance sort `null` avec `coverage_below_98_percent` et les titres NOMMÉS ;
- `perime` : le corps réel lu six jours après la dernière séance (`stale`) ;
- `vide` : la même route sur une table vide (`no_rows`) ;
- `injoignable` : la vraie route avec `AsyncSessionLocal = None`.
"""

import asyncio
import json
import os
import sys

sys.path.insert(0, os.getcwd())
from datetime import date, timedelta

from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.db import database as db_module
from app.db.models import OffExchangeShortShare
from app.routes import offexchange_short_share as route
from scripts import refresh_offexchange_short_share as ross

TODAY = date(2026, 12, 29)
READ_ON = date(2026, 12, 30)
NULL_DAY = "2026-12-29"
WITHHELD = 12


async def base():
    engine = create_async_engine("sqlite+aiosqlite:///:memory:")
    async with engine.begin() as conn:
        await conn.run_sync(OffExchangeShortShare.__table__.create)
    return engine, async_sessionmaker(engine, expire_on_commit=False, class_=AsyncSession)


async def served(factory, read_on):
    db_module.AsyncSessionLocal = factory
    route.today_utc = lambda: read_on
    try:
        return await route.get_offexchange_short_share()
    finally:
        db_module.AsyncSessionLocal = None


def cached(fn):
    memo = {}

    def wrapper(*args):
        key = tuple(tuple(sorted(a)) if isinstance(a, (set, frozenset)) else a for a in args)
        if key not in memo:
            memo[key] = fn(*args)
        return memo[key]
    return wrapper


async def main(out):
    composition = cached(ross.read_composition)
    finra = cached(ross.read_finra)
    closes = cached(ross.read_closes)

    engine, factory = await base()
    report = await ross.run(today=TODAY, dry_run=False, session_factory=factory,
                            composition=composition, finra=finra, closes=closes)
    reel = await served(factory, READ_ON)
    perime = await served(factory, READ_ON + timedelta(days=5))
    await engine.dispose()

    withheld = []

    def closes_minus(symbols, start, end):
        prices = closes(symbols, start, end)
        out_ = {s: dict(v) for s, v in prices.items()}
        for s in sorted(s for s, v in out_.items() if NULL_DAY in v)[:WITHHELD]:
            del out_[s][NULL_DAY]
            withheld.append(s)
        return out_

    engine, factory = await base()
    await ross.run(today=TODAY, dry_run=False, session_factory=factory,
                   composition=composition, finra=finra, closes=closes_minus)
    seance_nulle = await served(factory, READ_ON)
    await engine.dispose()

    engine, factory = await base()
    vide = await served(factory, READ_ON)
    await engine.dispose()

    injoignable = await served(None, READ_ON)

    payload = {
        "_provenance": (
            "route reelle du back (main 9e9eefc, #1507) sur base SQLite remplie par le vrai passage du soir "
            "et ses vraies sources (FINRA, Wikipedia, Yahoo) le 2026-12-30 ; lue au 2026-12-30 ; "
            f"seance_nulle : clotures de {WITHHELD} titres retirees le {NULL_DAY} ; perime : lue 6 jours apres ; "
            "voir gen_offexchange_short_share_2026_12_30.py"
        ),
        "job_report": report,
        "reel": reel,
        "seance_nulle": seance_nulle,
        "perime": perime,
        "vide": vide,
        "injoignable": injoignable,
    }
    with open(out, "w", encoding="utf-8") as fh:
        json.dump(payload, fh, ensure_ascii=False, indent=2, default=str)
    data = reel["data"] or {}
    print("ok", data.get("sessions_count"), data.get("first_session"), data.get("last_session"),
          "nulle", (seance_nulle["data"] or {}).get("sessions_null"), "retires", len(withheld))


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1]))
