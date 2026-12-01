"""Produit `scripts/fixtures/foreign_reports_2026_12_01.json` du front (R45-2).

Copie ici pour la tracabilite ; il ne tourne PAS depuis le front. Lance depuis
la racine de `finterminal-back` (`main` apres `#536`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

Le jeu est ecrit par le VRAI job (`scripts.refresh_foreign_reports.run`, vraie
SEC : `sec_list` et `sec_documents`) dans une base SQLite en memoire, jamais
celle de production ; les corps sortent de la VRAIE route
`GET /api/v1/ticker/{s}/earnings-documents` avec le vrai `EDGARService`. Rien
n'est ecrit a la main.

Cas : RIO (au defaut, puis `foreign_limit=200`), VOXR, EOG (zero lu), CRWD
(hors du jeu), AIXA.DE (404). SIMULES, une modification chacun : RIO_stale (le
job date de 20 jours), store_unreachable (aucune base).
"""

import asyncio
import json
import os
import sys
from datetime import datetime, timedelta, timezone

os.environ["DATABASE_URL"] = ""
sys.path.insert(0, os.getcwd())

from fastapi import FastAPI  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine  # noqa: E402
from sqlalchemy.pool import StaticPool  # noqa: E402

from app import config  # noqa: E402
from app.cache import Cache  # noqa: E402
from app.db import database as db_module  # noqa: E402
from app.db.models import Base, ForeignReport, ForeignReportCheck  # noqa: E402
from app.exceptions import OutOfCoverageError  # noqa: E402
from app.main import out_of_coverage_handler  # noqa: E402
from app.routes import ticker as route  # noqa: E402
from app.services.edgar import EDGARService  # noqa: E402
from scripts import refresh_foreign_reports as job  # noqa: E402

WRITTEN = ["RIO", "VOXR", "EOG"]


def build_app():
    app = FastAPI()
    app.include_router(route.router)
    app.add_exception_handler(OutOfCoverageError, out_of_coverage_handler)
    edgar = EDGARService(user_agent=config.SEC_EDGAR_USER_AGENT, cache=Cache())
    app.dependency_overrides[route.get_services] = lambda: (None, edgar, None)
    return app


async def new_store(holder, symbols, today):
    engine = create_async_engine(
        "sqlite+aiosqlite://", poolclass=StaticPool, connect_args={"check_same_thread": False}
    )
    holder.append(engine)
    async with engine.begin() as conn:
        await conn.run_sync(
            Base.metadata.create_all,
            tables=[ForeignReportCheck.__table__, ForeignReport.__table__],
        )
    factory = async_sessionmaker(engine, expire_on_commit=False)
    code = await job.run(
        session_factory=factory, symbols=symbols, listing=job.sec_list,
        documents=job.sec_documents, today=today, dry_run=False, force=False,
    )
    assert code == job.EXIT_OK, code
    db_module.AsyncSessionLocal = factory


def body_of(client, symbol, query=""):
    r = client.get(f"/api/v1/ticker/{symbol}/earnings-documents{query}")
    body = r.json()
    return body if r.status_code == 200 else {"_http_status": r.status_code, **body}


def main(out_path):
    out = {"_provenance": (
        "jeu ecrit par le vrai job scripts.refresh_foreign_reports.run (vraie SEC) dans une base "
        "SQLite en memoire, corps de la vraie route /api/v1/ticker/{s}/earnings-documents (vrai "
        "EDGARService) ; lu le " + datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
        + " ; RIO_stale et store_unreachable sont simules ; voir gen_foreign_reports_2026_12_01.py")}
    today = datetime.now(timezone.utc).date()
    engines = []
    with TestClient(build_app()) as client:
        client.portal.call(new_store, engines, WRITTEN, today)
        for symbol in ["RIO", "VOXR", "EOG", "CRWD", "AIXA.DE"]:
            out[symbol] = body_of(client, symbol)
        out["RIO_all"] = body_of(client, "RIO", "?foreign_limit=200")
        client.portal.call(new_store, engines, ["RIO"], today - timedelta(days=20))
        out["RIO_stale"] = body_of(client, "RIO")
        db_module.AsyncSessionLocal = None
        out["store_unreachable"] = body_of(client, "RIO")
        for engine in engines:
            client.portal.call(engine.dispose)
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=1)
    for key, body in out.items():
        if key.startswith("_"):
            continue
        block = body.get("foreign_reports") or {}
        print(key, body.get("_http_status", body.get("source")), block.get("total"),
              len(block.get("reports") or []), block.get("truncated"), block.get("stale"),
              body.get("foreign_reports_unavailable_reason"))


if __name__ == "__main__":
    main(sys.argv[1])
