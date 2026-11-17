"""Produit `scripts/fixtures/also_viewed_2026_11_17.json` du front (R37-2).

Copié ici pour la traçabilité ; il ne tourne PAS depuis le front. Lancé depuis
la racine de `finterminal-back` (`main` après `#345`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

La VRAIE route `get_also_viewed` (`app/routes/ticker.py`) est montée avec le
VRAI routeur et le VRAI `YahooDiscoveryService` (réseau réel : Yahoo répond au
poste, mesuré à R37-0). `also_viewed.parse` / `shape` et `read_snapshot` sont
ceux de l'application.

La table `universe` est une base SQLite en mémoire : le poste n'a pas la base
de production. Ses lignes sont RECOPIÉES des corps de production lus au MCP
(`also_viewed_prod_2026_11_17.json`) — nom, secteur, industrie, pays, et la
date du snapshot servie (2026-08-02, `github_commit`). Aucune ligne inventée.

Cas SIMULÉS ou DÉRIVÉS, nommés comme tels dans `_provenance` — pour faire
passer la vraie route par les chemins que les titres réels ne servent pas :
  EOG_HORS_UNIVERS  vraie lecture d'EOG, la ligne d'`APA` retirée de la base :
                    `in_universe: false` (jamais observé en production) ;
  EOG_SANS_RECO     vraie route, le service rend une liste vide pour un titre
                    connu : `no_recommendation` (jamais observé, 18 sur 18) ;
  EOG_YAHOO_MUET    vraie route, le service rend `None` : 503.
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
from app.db.models import Base, Universe
from app.routes import ticker as routes
from app.services.yahoo_discovery import YahooDiscoveryService

PROD = os.path.join(os.path.dirname(os.path.abspath(__file__)), "also_viewed_prod_2026_11_17.json")

REAL = ["EOG", "NVO", "AIXA.DE", "6525.T", "RIO.L", "ZZQXJWV.XX"]
WITHHELD = {"APA"}  # retiré de la base pour EOG_HORS_UNIVERS seulement


class Derived(YahooDiscoveryService):
    """Le vrai service ; seuls les cas nommés plus haut sont dérivés."""

    async def also_viewed(self, symbol):
        if symbol == "EOG_SANS_RECO":
            real = await super().also_viewed("EOG")
            return {**real, "symbols": []}
        if symbol == "EOG_YAHOO_MUET":
            return None
        if symbol == "EOG_HORS_UNIVERS":
            real = await super().also_viewed("EOG")
            return dict(real)
        return await super().also_viewed(symbol)


async def make_app(withheld):
    with open(PROD, encoding="utf-8") as fh:
        prod = json.load(fh)
    engine = create_async_engine("sqlite+aiosqlite:///:memory:")
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    factory = async_sessionmaker(engine, expire_on_commit=False, class_=AsyncSession)
    seen = set()
    async with factory() as s:
        for key, body in prod.items():
            if key.startswith("_") or "_http_status" in body:
                continue
            for r in body["data"]:
                if r["symbol"] in seen or r["symbol"] in withheld or not r["in_universe"]:
                    continue
                seen.add(r["symbol"])
                s.add(Universe(
                    symbol=r["symbol"], name=r["name"], sector=r["sector"],
                    industry=r["industry"], country=r["country"],
                    snapshot_date=date.fromisoformat(body["universe_snapshot_date"]),
                    snapshot_date_source=body["universe_snapshot_date_source"],
                ))
        await s.commit()

    app = FastAPI()
    app.include_router(routes.router)
    cache = Cache()
    app.state.cache = cache
    app.state.yahoo_discovery = Derived(cache=cache)

    async def _db():
        async with factory() as db:
            yield db

    app.dependency_overrides[get_db] = _db
    return app


async def get(app, symbol):
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://exemple") as c:
        r = await c.get(f"/api/v1/ticker/{symbol}/also-viewed", timeout=120)
    body = r.json()
    return body if r.status_code == 200 else {"_http_status": r.status_code, **body}


async def main(out_path):
    out = {
        "_provenance": (
            "route reelle get_also_viewed du back (main apres #345), vrai YahooDiscoveryService "
            "(reseau reel, 2026-11-17) ; table universe en SQLite memoire, lignes RECOPIEES des "
            "corps de production lus au MCP (also_viewed_prod_2026_11_17.json) ; "
            "EOG_HORS_UNIVERS : ligne APA retiree de la base (DERIVE) ; EOG_SANS_RECO : liste "
            "vide SIMULEE ; EOG_YAHOO_MUET : panne Yahoo SIMULEE ; "
            "voir gen_also_viewed_2026_11_17.py"
        )
    }
    app = await make_app(set())
    for s in REAL + ["EOG_SANS_RECO", "EOG_YAHOO_MUET"]:
        out[s] = await get(app, s)
    app_w = await make_app(WITHHELD)
    out["EOG_HORS_UNIVERS"] = await get(app_w, "EOG_HORS_UNIVERS")
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=2)
    for s, b in out.items():
        if s.startswith("_"):
            continue
        if "_http_status" in b:
            print(s, b["_http_status"], b.get("error"))
            continue
        print(s, b.get("reason"), [(r["symbol"], r["in_universe"]) for r in b["data"]])


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1]))
