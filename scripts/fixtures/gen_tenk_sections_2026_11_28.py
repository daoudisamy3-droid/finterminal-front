"""Produit `scripts/fixtures/tenk_sections_2026_11_28.json` du front (R47-2).

Copie ici pour la tracabilite ; il ne tourne PAS depuis le front. Lance depuis
la racine de `finterminal-back` (`main` apres `#543`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

Le jeu est ecrit par le VRAI job (`scripts.refresh_tenk_sections.run`, vraie
SEC : `sec_list` et `sec_read`) dans une base SQLite en memoire, jamais celle de
production ; les corps sortent de la VRAIE route
`GET /api/v1/ticker/{s}/tenk-sections` avec le vrai `EDGARService`. Rien n'est
ecrit a la main.

Cas : EOG (Item 7A refuse, renvoi), ARDX, NAVN (un seul 10-K, resume des
risques refuse), RIO (20-F : aucun 10-K), CRWD (hors du jeu), AIXA.DE (404).
SIMULES, une modification chacun : EOG_unreadable (la lecture du 10-K le plus
recent leve), store_unreachable (aucune base).
"""

import asyncio
import json
import os
import sys
from datetime import datetime, timezone

os.environ["DATABASE_URL"] = ""
sys.path.insert(0, os.getcwd())

from fastapi import FastAPI  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine  # noqa: E402
from sqlalchemy.pool import StaticPool  # noqa: E402

from app import config  # noqa: E402
from app.db import database as db_module  # noqa: E402
from app.db.models import Base, TenKSection, TenKSectionCheck  # noqa: E402
from app.exceptions import OutOfCoverageError  # noqa: E402
from app.main import out_of_coverage_handler  # noqa: E402
from app.cache import Cache  # noqa: E402
from app.routes import tenk_sections as route  # noqa: E402
from app.services.edgar import EDGARService  # noqa: E402
from scripts import refresh_tenk_sections as job  # noqa: E402

WRITTEN = ["EOG", "ARDX", "NAVN", "RIO"]
SERVED = ["EOG", "ARDX", "NAVN", "RIO", "CRWD", "AIXA.DE"]


def build_app():
    app = FastAPI()
    app.include_router(route.router)
    app.add_exception_handler(OutOfCoverageError, out_of_coverage_handler)
    app.state.fmp = None
    app.state.edgar = EDGARService(user_agent=config.SEC_EDGAR_USER_AGENT, cache=Cache())
    app.state.yfinance = None
    return app


async def new_store(holder, symbols, read):
    engine = create_async_engine(
        "sqlite+aiosqlite://", poolclass=StaticPool, connect_args={"check_same_thread": False}
    )
    holder.append(engine)
    async with engine.begin() as conn:
        await conn.run_sync(
            Base.metadata.create_all,
            tables=[TenKSectionCheck.__table__, TenKSection.__table__],
        )
    factory = async_sessionmaker(engine, expire_on_commit=False)
    code = await job.run(
        session_factory=factory, symbols=symbols, listing=job.sec_list, read=read,
        today=datetime.now(timezone.utc).date(), dry_run=False, force=False, retry_pause=1,
    )
    assert code == job.EXIT_OK, code
    db_module.AsyncSessionLocal = factory


def body_of(client, symbol):
    r = client.get(f"/api/v1/ticker/{symbol}/tenk-sections")
    body = r.json()
    return body if r.status_code == 200 else {"_http_status": r.status_code, **body}


def unreadable_latest():
    latest = job.sec_list("EOG")["filings"][0]["accession_no"]

    def read(accession_no):
        if accession_no == latest:
            raise AttributeError("'NoneType' object has no attribute 'download'")
        return job.sec_read(accession_no)

    return read


def main(out_path):
    from edgar import set_identity

    set_identity(job._identity())
    out = {"_provenance": (
        "jeu ecrit par le vrai job scripts.refresh_tenk_sections.run (vraie SEC) dans une base "
        "SQLite en memoire, corps de la vraie route /api/v1/ticker/{s}/tenk-sections (vrai "
        "EDGARService) ; lu le " + datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
        + " ; EOG_unreadable et store_unreachable sont simules ; voir gen_tenk_sections_2026_11_28.py")}
    engines = []
    with TestClient(build_app()) as client:
        client.portal.call(new_store, engines, WRITTEN, job.sec_read)
        for symbol in SERVED:
            out[symbol] = body_of(client, symbol)
        client.portal.call(new_store, engines, ["EOG"], unreadable_latest())
        out["EOG_unreadable"] = body_of(client, "EOG")
        db_module.AsyncSessionLocal = None
        out["store_unreachable"] = body_of(client, "EOG")
        for engine in engines:
            client.portal.call(engine.dispose)
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=2)
    for k, b in out.items():
        if k.startswith("_"):
            continue
        d = b.get("data") or {}
        print(k, b.get("_http_status", b.get("source")), b.get("unavailable_reason"), d.get("tenk_count"),
              [(s["item"], s["change_pct"], s["change_reason"]) for s in d.get("sections", [])])


if __name__ == "__main__":
    main(sys.argv[1])
