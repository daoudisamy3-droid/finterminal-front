"""Produit `scripts/fixtures/world_bank_2026_12_28.json` du front.

Copie ici pour la tracabilite ; il ne tourne PAS depuis le front. Lance depuis
la racine de la PR back #1451 (`46c803e`, branche R131 / lot P24) :

    <finterminal-back>/.venv/Scripts/python <ce fichier> <chemin du json>

La route n'est pas encore en production : les corps sortent des VRAIES routes
`world_bank_country` et `world_bank_compare` (`app/routes/macro.py`), lues sur
une base SQLite en memoire remplie par le VRAI script d'ingestion
(`scripts/refresh_worldbank.run`) a partir des fixtures REELLES de la PR back
(`tests/fixtures/worldbank_wdi/`, capturees le 2026-12-28, neuf entites,
2015-2025). Rien n'est ecrit a la main. Variantes :

- `country_empty` : table vide (le job n'a jamais ecrit) -> `no_rows` ;
- `country_unknown` : code absent -> `unknown_entity` ;
- `country_unreachable` : pas de base -> `store_unreachable`.
"""

import asyncio
import json
import os
import sys
from datetime import date
from pathlib import Path

sys.path.insert(0, os.getcwd())

from fastapi import FastAPI  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine  # noqa: E402

from app.db import database as db_module  # noqa: E402
from app.db.database import Base  # noqa: E402
from app.routes.macro import router  # noqa: E402
from app.services import wdi  # noqa: E402
from scripts import refresh_worldbank as rw  # noqa: E402

FIX = Path("tests/fixtures/worldbank_wdi")


def _load(name):
    return json.loads((FIX / name).read_text(encoding="utf-8"))


def _factory():
    engine = create_async_engine("sqlite+aiosqlite:///:memory:")
    factory = async_sessionmaker(engine, expire_on_commit=False, class_=AsyncSession)

    async def init():
        async with engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)

    asyncio.run(init())
    return factory


def main(out_path):
    entities, reason = wdi.parse_countries(_load("country.json"))
    assert reason is None, reason

    async def fetch(indicator, years):
        return wdi.parse_indicator(_load(f"indicator_{indicator}.json"), indicator, entities)

    loaded = _factory()
    code = asyncio.run(
        rw.run(session_factory=loaded, fetch=fetch, today=date(2026, 12, 28), full=True, dry_run=False)
    )
    assert code == rw.EXIT_OK, code
    empty = _factory()

    app = FastAPI()
    app.include_router(router)

    def get(factory, path, **params):
        db_module.AsyncSessionLocal = factory
        with TestClient(app) as client:
            r = client.get(path, params=params)
            assert r.status_code == 200, (path, r.status_code, r.text)
            return r.json()

    base = "/api/v1/macro/world-bank"
    out = {
        "_provenance": {
            "generator": "scripts/fixtures/gen_world_bank_2026_12_28.py",
            "back_pr": 1451,
            "back_commit": "46c803e",
            "read_from": "routes reelles sur SQLite en memoire, fixtures reelles tests/fixtures/worldbank_wdi (2015-2025, neuf entites)",
        },
        "country_fra": get(loaded, f"{base}/country/FRA"),
        "country_usa": get(loaded, f"{base}/country/USA"),
        "country_hic": get(loaded, f"{base}/country/HIC"),
        "country_unknown": get(loaded, f"{base}/country/ZZZ"),
        "country_empty": get(empty, f"{base}/country/FRA"),
        "country_unreachable": get(None, f"{base}/country/FRA"),
        "compare_inflation": get(
            loaded, f"{base}/compare", indicator="inflation", countries="FRA,USA,DEU,JPN,SAU,MYS,XXX"
        ),
        "compare_population": get(loaded, f"{base}/compare", indicator="population", countries="FRA,WLD,HIC"),
        "compare_unknown": get(loaded, f"{base}/compare", indicator="gdp_growth", countries="XXX"),
    }
    Path(out_path).write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")
    print("ecrit", out_path)


if __name__ == "__main__":
    main(sys.argv[1])
