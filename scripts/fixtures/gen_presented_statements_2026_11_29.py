"""Produit `scripts/fixtures/presented_statements_2026_11_29.json` du front (R34-2).

Copie ici pour la tracabilite ; il ne tourne PAS depuis le front. Lance depuis
la racine de `finterminal-back` (`main` apres `#698`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

Le jeu est ecrit par le VRAI job (`scripts.refresh_presented_statements.run`,
vraie SEC : `sec_latest` et `sec_read`) dans une base SQLite en memoire, jamais
celle de production ; les corps sortent de la VRAIE route
`GET /api/v1/ticker/{s}/presented-statements` avec le vrai `EDGARService`. Rien
n'est ecrit a la main.

Cas : EOG (ligne recodee, ligne en deduction, sommes calculees), RIO (20-F,
retraitements, sommes calculees), CRWD (charge d'interets recodee),
VOXR, NVO (20-F en couronnes danoises, F43), AAPL (cote a la SEC, hors du jeu),
AIXA.DE (404).
SIMULES, une modification chacun : EOG_stale (jour de lecture avance de 30
jours), store_unreachable (aucune base), EOG_avant_d78 (le corps d'EOG sans la
cle `computed` de ses lignes, forme d'un jeu ecrit avant `#695`), EOG_avant_d79
(sans la cle `units`, forme d'un jeu ecrit avant `#698`).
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
from app.db.models import Base, PresentedStatements  # noqa: E402
from app.exceptions import OutOfCoverageError  # noqa: E402
from app.main import out_of_coverage_handler  # noqa: E402
from app.routes import presented_statements as route  # noqa: E402
from app.services.edgar import EDGARService  # noqa: E402
from scripts import refresh_presented_statements as job  # noqa: E402

WRITTEN = ["EOG", "RIO", "CRWD", "VOXR", "NVO"]
SERVED = ["EOG", "RIO", "CRWD", "VOXR", "NVO", "AAPL", "AIXA.DE"]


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
        await conn.run_sync(Base.metadata.create_all, tables=[PresentedStatements.__table__])
    factory = async_sessionmaker(engine, expire_on_commit=False)
    code = await job.run(
        session_factory=factory, symbols=WRITTEN, latest=job.sec_latest, read=job.sec_read,
        today=datetime.now(timezone.utc).date(), dry_run=False, force=False,
    )
    assert code == job.EXIT_OK, code
    db_module.AsyncSessionLocal = factory


def body_of(client, symbol):
    r = client.get(f"/api/v1/ticker/{symbol}/presented-statements")
    body = r.json()
    return body if r.status_code == 200 else {"_http_status": r.status_code, **body}


def main(out_path):
    from edgar import set_identity

    set_identity(job._identity())
    out = {"_provenance": (
        "jeu ecrit par le vrai job scripts.refresh_presented_statements.run (vraie SEC) dans une base "
        "SQLite en memoire, corps de la vraie route /api/v1/ticker/{s}/presented-statements (vrai "
        "EDGARService) ; lu le " + datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
        + " ; EOG_stale, store_unreachable EOG_avant_d78 et EOG_avant_d79 sont simules ; "
        + "voir gen_presented_statements_2026_11_29.py")}
    engines = []
    with TestClient(build_app()) as client:
        client.portal.call(new_store, engines)
        for symbol in SERVED:
            out[symbol] = body_of(client, symbol)
        real_today = route.today_utc
        route.today_utc = lambda: real_today() + timedelta(days=30)
        out["EOG_stale"] = body_of(client, "EOG")
        route.today_utc = real_today
        db_module.AsyncSessionLocal = None
        out["store_unreachable"] = body_of(client, "EOG")
        for engine in engines:
            client.portal.call(engine.dispose)
    older = json.loads(json.dumps(out["EOG"]))
    for statement in older["data"]["statements"].values():
        for row in statement["rows"]:
            row.pop("computed", None)
    out["EOG_avant_d78"] = older
    unitless = json.loads(json.dumps(out["EOG"]))
    for statement in unitless["data"]["statements"].values():
        for row in statement["rows"]:
            row.pop("units", None)
    out["EOG_avant_d79"] = unitless
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, separators=(",", ":"))
    for k, b in out.items():
        if k.startswith("_"):
            continue
        d = b.get("data") or {}
        sys.stdout.write(
            f"{k} {b.get('_http_status', b.get('source'))} {b.get('unavailable_reason')} "
            f"{d.get('form')} {[(n, s['fiscal_years'], len(s['rows'])) for n, s in (d.get('statements') or {}).items()]} "
            f"stale={d.get('stale')} sec_listed={b.get('sec_listed')}\n"
        )


if __name__ == "__main__":
    main(sys.argv[1])
