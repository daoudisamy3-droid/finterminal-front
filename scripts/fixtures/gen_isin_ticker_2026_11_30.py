"""Produit `scripts/fixtures/isin_ticker_2026_11_30.json` (F49).

Copié ici pour la traçabilité ; il ne tourne PAS depuis le front. Lancé depuis
la racine de `finterminal-back` (`main` au 2026-11-30, après `#743`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

Le VRAI routeur est monté sur une base SQLite EN MÉMOIRE (jamais la
production). Les opérations sont d'EXEMPLE. Les cotations de la table
`universe` sont les candidates mesurées par le back à 22-2b-0
(`docs/phase0/isin-ticker.json`, amont FinanceDatabase) : seuls le symbole et
la place sont recopiés, le nom et le MIC restent vides. L'ISIN de RIO
(`US7672041008`) y porte les cotations que la mesure lui a trouvées.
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

from app.db.database import get_db
from app.db.models import Base, Transaction, Universe
from app.routes import portfolio as routes

ENTERED = "DE000A0WMPJ6"  # saisi sous un seul ticker
SPLIT = "US26875P1012"  # saisi sous deux tickers (exemple)
NEVER = "US22788C1053"  # jamais saisi, cotations proposées
ADR = "US7672041008"
UNKNOWN = "CA92919F1036"  # jamais saisi, univers vide (aucune ligne écrite)
BAD_KEY = "US7672041009"


def measured():
    with open("docs/phase0/isin-ticker.json", encoding="utf-8") as fh:
        gel = json.load(fh)
    out = {}
    for panel in (v for k, v in gel.items() if k.startswith("panel")):
        for line in panel["lines"]:
            out[line["isin"]] = line["candidates"]
    return out


def order(ticker, isin):
    return Transaction(
        date=date(2026, 3, 3), ticker=ticker, isin=isin, transaction_type="BUY",
        quantity=1, unit_price=10, currency="EUR", fx_rate_to_eur=1, fees=0,
        net_cash_flow=-10,
    )


async def main(out_path):
    engine = create_async_engine("sqlite+aiosqlite:///:memory:")
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    factory = async_sessionmaker(engine, expire_on_commit=False, class_=AsyncSession)
    candidates = measured()
    async with factory() as db:
        for isin in (ENTERED, NEVER, SPLIT, ADR):
            for candidate in candidates.get(isin, []):
                symbol, _, exchange = candidate.partition(" (")
                db.add(Universe(symbol=symbol, isin=isin, exchange=exchange.rstrip(")"), delisted=False,
                                snapshot_date=date(2026, 11, 1),
                                snapshot_date_source="github_commit"))
        db.add_all([order("AIXA.DE", ENTERED), order("EOG", SPLIT), order("EO5.F", SPLIT)])
        await db.commit()

    app = FastAPI()
    app.include_router(routes.router)

    async def _db():
        async with factory() as db:
            yield db

    app.dependency_overrides[get_db] = _db
    transport = httpx.ASGITransport(app=app)
    cases = {}
    async with httpx.AsyncClient(transport=transport, base_url="http://exemple") as c:
        for key, isin in (
            ("entered", ENTERED),
            ("several", SPLIT),
            ("never", NEVER),
            ("adr", ADR),
            ("empty", UNKNOWN),
            ("bad_key", BAD_KEY),
        ):
            r = await c.get(f"/api/v1/portfolio/isin/{isin}")
            cases[key] = {"status": r.status_code, "body": r.json()}
    await engine.dispose()

    out = {
        "_provenance": (
            "route reelle GET /portfolio/isin/{isin} du back (main au 2026-11-30, apres #743), "
            f"le {date.today().isoformat()} ; base SQLite en memoire, operations d'exemple, "
            "cotations univers recopiees de docs/phase0/isin-ticker.json ; voir "
            "gen_isin_ticker_2026_11_30.py"
        ),
        "cases": cases,
    }
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=2)
        fh.write("\n")
    for key, case in cases.items():
        body = case["body"]
        print(key, case["status"], body.get("ticker"), body.get("ticker_unavailable_reason"),
              len(body.get("proposals", [])))


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1]))
