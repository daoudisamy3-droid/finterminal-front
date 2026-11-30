"""Produit `scripts/fixtures/revenue_segments_2026_11_30.json` du front (R35-2).

Copie ici pour la tracabilite ; il ne tourne PAS depuis le front. Lance depuis
la racine de `finterminal-back` (`main` apres `#756`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

Le jeu est ecrit par le VRAI job (`scripts.refresh_revenue_segments.run`, vraie
SEC : `sec_latest` et `sec_read`) dans une base SQLite en memoire, jamais celle
de production ; les corps sortent de la VRAIE route
`GET /api/v1/ticker/{s}/revenue-segments` avec le vrai `EDGARService`. Rien
n'est ecrit a la main.

Cas : TMDX (zones croisees avec un segment), TMDX_all (toutes les dimensions),
TMDX_2024 (un exercice anterieur), MPWR (zones seules), NVO et NVO_all (20-F en
couronnes, faits a trois dimensions), VOXR (depot lu, aucun decoupage), AAPL
(cote a la SEC, hors du jeu), AIXA.DE (404).
SIMULES, une modification chacun : TMDX_stale (jour de lecture avance de 30
jours), store_unreachable (aucune base).
"""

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
from app.db.models import Base, RevenueSegments  # noqa: E402
from app.exceptions import OutOfCoverageError  # noqa: E402
from app.main import out_of_coverage_handler  # noqa: E402
from app.routes import revenue_segments as route  # noqa: E402
from app.services.edgar import EDGARService  # noqa: E402
from scripts import refresh_revenue_segments as job  # noqa: E402

WRITTEN = ["TMDX", "MPWR", "NVO", "VOXR"]


def build_app():
    app = FastAPI()
    app.include_router(route.router)
    app.add_exception_handler(OutOfCoverageError, out_of_coverage_handler)
    app.state.fmp = None
    app.state.edgar = EDGARService(user_agent=config.SEC_EDGAR_USER_AGENT, cache=Cache())
    app.state.yfinance = None
    return app


async def new_store(holder):
    engine = create_async_engine(
        "sqlite+aiosqlite://", poolclass=StaticPool, connect_args={"check_same_thread": False}
    )
    holder.append(engine)
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all, tables=[RevenueSegments.__table__])
    factory = async_sessionmaker(engine, expire_on_commit=False)
    code = await job.run(
        session_factory=factory, symbols=WRITTEN, latest=job.sec_latest, read=job.sec_read,
        today=datetime.now(timezone.utc).date(), dry_run=False, force=False,
    )
    assert code == job.EXIT_OK, code
    db_module.AsyncSessionLocal = factory


def body_of(client, symbol, **params):
    r = client.get(f"/api/v1/ticker/{symbol}/revenue-segments", params=params or None)
    body = r.json()
    return body if r.status_code == 200 else {"_http_status": r.status_code, **body}


def main(out_path):
    from edgar import set_identity

    set_identity(job._identity())
    out = {"_provenance": (
        "jeu ecrit par le vrai job scripts.refresh_revenue_segments.run (vraie SEC) dans une base "
        "SQLite en memoire, corps de la vraie route /api/v1/ticker/{s}/revenue-segments (vrai "
        "EDGARService) ; lu le " + datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
        + " ; TMDX_stale et store_unreachable sont simules ; voir gen_revenue_segments_2026_11_30.py")}
    engines = []
    with TestClient(build_app()) as client:
        client.portal.call(new_store, engines)
        for symbol in ["TMDX", "MPWR", "NVO", "VOXR", "AAPL", "AIXA.DE"]:
            out[symbol] = body_of(client, symbol)
        out["TMDX_all"] = body_of(client, "TMDX", max_dimensions=10)
        out["TMDX_2024"] = body_of(client, "TMDX", fiscal_year_end="2024-12-31")
        out["NVO_all"] = body_of(client, "NVO", max_dimensions=10)
        real_today = route.today_utc
        route.today_utc = lambda: real_today() + timedelta(days=30)
        out["TMDX_stale"] = body_of(client, "TMDX")
        route.today_utc = real_today
        db_module.AsyncSessionLocal = None
        out["store_unreachable"] = body_of(client, "TMDX")
        for engine in engines:
            client.portal.call(engine.dispose)
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, separators=(",", ":"))
    for k, b in out.items():
        if k.startswith("_"):
            continue
        d = b.get("data") or {}
        year = d.get("fiscal_year") or {}
        sys.stdout.write(
            f"{k} {b.get('_http_status', b.get('source'))} {b.get('unavailable_reason')} "
            f"{d.get('form')} covered={d.get('covered')} end={year.get('end')} "
            f"listed={year.get('listed')} not_listed={year.get('not_listed')} "
            f"stale={d.get('stale')} sec_listed={b.get('sec_listed')}\n"
        )


if __name__ == "__main__":
    main(sys.argv[1])
