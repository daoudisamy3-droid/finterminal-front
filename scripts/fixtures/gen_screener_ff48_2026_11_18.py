"""Produit `scripts/fixtures/screener_ff48_2026_11_18.json` du front (R62-2).

Copié ici pour la traçabilité ; il ne tourne PAS depuis le front. Lancé depuis
la racine de `finterminal-back` (`main` après `#387`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

Les VRAIES routes `GET /api/v1/screener` et `GET /api/v1/screener/options`
(`app/routes/screener.py`) sont montées avec le VRAI routeur ; le rangement
Fama-French est celui de l'application (`app/services/fama_french.py`).

Les tables `universe` et `discovery_metrics` sont une base SQLite en mémoire :
le poste n'a pas la base de production. Leurs lignes sont RECOPIÉES des corps
de production lus au MCP (`screener_ff48_prod_2026_11_18.json`) — identité,
classement GICS, SIC, capitalisation calculée. Aucune ligne inventée.

Cas DÉRIVÉ, nommé comme tel dans `_provenance` :
  PESI  sa ligne `discovery_metrics` est gardée SANS code SIC : la ligne sert
        `sic: null`, donc `ff48: null` pour une autre raison que le fourre-tout
        (en production, PESI porte le SIC 4955).
"""

import asyncio
import json
import os
import sys
from datetime import date

sys.path.insert(0, os.getcwd())

import httpx
from fastapi import FastAPI
from sqlalchemy import event
from sqlalchemy.util import await_only
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.db.database import get_db
from app.db.models import Base, DiscoveryMetrics, Universe
from app.routes import screener as routes

PROD = os.path.join(os.path.dirname(os.path.abspath(__file__)), "screener_ff48_prod_2026_11_18.json")
WITHOUT_SIC = {"PESI"}


def prod_rows():
    with open(PROD, encoding="utf-8") as fh:
        prod = json.load(fh)
    rows = {}
    for key, block in prod.items():
        if key.startswith("_") or "items" not in block:
            continue
        for row in block["items"]:
            rows.setdefault(row["symbol"], row)
    return list(rows.values())


async def make_app():
    engine = create_async_engine("sqlite+aiosqlite:///:memory:")

    # La route trie `universe.symbol COLLATE "C"` (Postgres) ; SQLite ne connaît
    # pas ce nom. Le « C » de Postgres EST l'ordre binaire des octets : on
    # l'enregistre sous ce nom, sans rien changer à la requête de la route.
    @event.listens_for(engine.sync_engine, "connect")
    def _collation_c(dbapi_conn, _record):
        # aiosqlite n'expose pas `create_collation` : on l'appelle sur la
        # connexion sqlite3 sous-jacente, dans le fil de travail d'aiosqlite.
        aio = dbapi_conn.driver_connection
        await_only(aio._execute(
            aio._conn.create_collation, "C", lambda a, b: (a > b) - (a < b)
        ))

    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    factory = async_sessionmaker(engine, expire_on_commit=False, class_=AsyncSession)
    async with factory() as s:
        for r in prod_rows():
            s.add(Universe(
                symbol=r["symbol"], name=r["name"], sector=r["sector"],
                industry=r["industry"], country=r["country"], market_cap=r["market_cap"],
                exchange=r["exchange"], mic=r["mic"], delisted=False,
                snapshot_date=date(2026, 8, 2), snapshot_date_source="github_commit",
            ))
            derived = r["symbol"] in WITHOUT_SIC
            s.add(DiscoveryMetrics(
                symbol=r["symbol"], market_cap=r["market_cap_usd"],
                market_cap_status=r["market_cap_status"],
                sic=None if derived else r["sic"],
                sic_description=None if derived else r["sic_description"],
                sic_division=None if derived else r["sic_division"],
            ))
        await s.commit()

    app = FastAPI()
    app.include_router(routes.router)

    async def _db():
        async with factory() as db:
            yield db

    app.dependency_overrides[get_db] = _db
    return app


async def get(app, path, params):
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://exemple") as c:
        r = await c.get(path, params=params, timeout=60)
    body = r.json()
    return body if r.status_code == 200 else {"_http_status": r.status_code, **body}


CASES = {
    "OPTIONS": ("/api/v1/screener/options", {}),
    "OIL": ("/api/v1/screener", {"ff48": "Oil", "sort": "market_cap_usd"}),
    "OIL_LOWERCASE": ("/api/v1/screener", {"ff48": "oil", "sort": "market_cap_usd"}),
    "ALL": ("/api/v1/screener", {"sort": "market_cap_usd"}),
    "UTIL": ("/api/v1/screener", {"ff48": "Util"}),
    "OTHER_REFUSED": ("/api/v1/screener", {"ff48": "Other"}),
    "UNKNOWN_REFUSED": ("/api/v1/screener", {"ff48": "Petrole"}),
}


async def main(out_path):
    out = {
        "_provenance": (
            "routes reelles /api/v1/screener et /api/v1/screener/options du back (main apres #387), "
            "rangement Fama-French de app/services/fama_french.py ; tables universe et "
            "discovery_metrics en SQLite memoire, lignes RECOPIEES des corps de production lus au MCP "
            "le 2026-11-18 (screener_ff48_prod_2026_11_18.json) ; PESI : code SIC retire (DERIVE, "
            "4955 en production) ; voir gen_screener_ff48_2026_11_18.py"
        )
    }
    app = await make_app()
    for name, (path, params) in CASES.items():
        out[name] = await get(app, path, params)
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=2)
    for name, body in out.items():
        if name.startswith("_"):
            continue
        if "_http_status" in body:
            print(name, body["_http_status"], str(body.get("detail"))[:80])
        elif "items" in body:
            print(name, body["total"], [(i["symbol"], i["sic"], i["ff48"], i["ff48_number"]) for i in body["items"]])
        else:
            print(name, [(f["code"], f["count"]) for f in body["ff48_industries"]], body["ff48_source"]["read_on"])


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1]))
