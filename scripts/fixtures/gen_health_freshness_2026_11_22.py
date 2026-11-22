"""Produit `scripts/fixtures/health_freshness_2026_11_22.json` du front (F2-j).

Copié ici pour la traçabilité ; il ne tourne PAS depuis le front. Lancé depuis
la racine de `finterminal-back` (`main` au 2026-11-22) :

    .venv/Scripts/python <ce fichier> <chemin du json>

La VRAIE route `GET /api/v1/health` (sans `?deep`, donc aucun appel sortant)
est montée dans une application FastAPI avec le vrai routeur et appelée par
HTTP. Son bloc `freshness` lit le module `engine` de `app.routes.health` : il
est remplacé par un SQLite en mémoire créé par les vraies tables, rempli d'un
univers d'EXEMPLE (symboles fictifs) — jamais la base de production.

- `stale_universe` : l'univers d'exemple a 200 jours (seuil servi : 100) →
  `stale: true` ; les dix autres jeux, tables vides → `no_rows`, `stale: null` ;
- `fresh_universe` : le même univers à 3 jours → `stale: false` ;
- `db_unreachable` : `engine` à `None` → chaque jeu `database_unreachable`.

La liste des jeux et leurs seuils sont ceux du back du jour (onze jeux) : la
production lue au MCP le même jour sert les mêmes onze clés.
"""

import asyncio
import json
import os
import sys
from datetime import date, timedelta

sys.path.insert(0, os.getcwd())

import httpx
from fastapi import FastAPI
from sqlalchemy import insert
from sqlalchemy.ext.asyncio import create_async_engine

import app.routes.health as health_module
from app.cache import Cache
from app.db.models import Base, Universe


async def call(engine):
    original = health_module.engine
    health_module.engine = engine
    try:
        app = FastAPI()
        app.include_router(health_module.router)
        app.state.cache = Cache()
        transport = httpx.ASGITransport(app=app)
        async with httpx.AsyncClient(transport=transport, base_url="http://exemple") as c:
            r = await c.get("/api/v1/health", timeout=60)
        return {"_http_status": r.status_code, "body": r.json()}
    finally:
        health_module.engine = original


async def with_universe(age_days):
    engine = create_async_engine("sqlite+aiosqlite:///:memory:")
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
        await conn.execute(
            insert(Universe).values(
                [
                    {
                        "symbol": f"EXA{i}",
                        "name": f"Société d'exemple {i}",
                        "exchange": "NMS",
                        "snapshot_date": date.today() - timedelta(days=age_days),
                        "snapshot_date_source": "github_commit",
                    }
                    for i in range(3)
                ]
            )
        )
    try:
        return await call(engine)
    finally:
        await engine.dispose()


async def main(out_path):
    today = date.today().isoformat()
    out = {
        "_provenance": (
            "route reelle GET /api/v1/health du back (main au 2026-11-22), appelee par HTTP, "
            f"bloc freshness lu sur une base SQLite d'exemple, le {today} ; "
            "voir gen_health_freshness_2026_11_22.py"
        ),
        "_today": today,
        "stale_universe": await with_universe(200),
        "fresh_universe": await with_universe(3),
        "db_unreachable": await call(None),
    }
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=2, default=str)
    for k, v in out.items():
        if k.startswith("_"):
            continue
        fr = v["body"].get("freshness", {})
        print(k, v["_http_status"], len(fr),
              [(n, e["age_days"], e["stale"], e["unavailable_reason"]) for n, e in fr.items()])


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1]))
