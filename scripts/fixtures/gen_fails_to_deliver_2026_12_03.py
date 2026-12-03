"""Produit `scripts/fixtures/fails_to_deliver_2026_12_03.json` du front (R40-2).

Copie ici pour la tracabilite ; il ne tourne PAS depuis le front. Lance depuis
la racine de `finterminal-back` :

    .venv/Scripts/python <ce fichier> <chemin du json>

Le jeu est ecrit par le VRAI job (`scripts.refresh_fails_to_deliver.run`, vraie
SEC : les 24 fichiers bimensuels listes par la page) dans une base SQLite en
memoire, jamais celle de production ; les corps sortent de la VRAIE route
`GET /api/v1/ticker/{s}/fails-to-deliver`. Rien n'est ecrit a la main.

Cas : RS (recoupe au MCP de production), XOM (changement de CUSIP), PSQH (deux
CUSIP le meme jour s'il y en a dans la fenetre), ZZZZQ (suivi, aucune ligne : le
zero cite), CRWD (hors du jeu), AIXA.DE (404). SIMULES, une modification
chacun : RS_stale (jour de reference avance de 30 jours), store_unreachable
(aucune base).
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

from app.db import database as db_module  # noqa: E402
from app.db.models import Base, FailsToDeliver, FailsToDeliverFile  # noqa: E402
from app.exceptions import OutOfCoverageError  # noqa: E402
from app.main import out_of_coverage_handler  # noqa: E402
from app.routes import fails_to_deliver as route  # noqa: E402
from scripts import refresh_fails_to_deliver as job  # noqa: E402

WRITTEN = ["RS", "XOM", "PSQH", "ZZZZQ"]
SERVED = ["RS", "XOM", "PSQH", "ZZZZQ", "CRWD", "AIXA.DE"]


def build_app():
    app = FastAPI()
    app.include_router(route.router)
    app.add_exception_handler(OutOfCoverageError, out_of_coverage_handler)
    return app


async def new_store(holder):
    engine = create_async_engine(
        "sqlite+aiosqlite://", poolclass=StaticPool, connect_args={"check_same_thread": False}
    )
    holder.append(engine)
    async with engine.begin() as conn:
        await conn.run_sync(
            Base.metadata.create_all,
            tables=[FailsToDeliver.__table__, FailsToDeliverFile.__table__],
        )
    factory = async_sessionmaker(engine, expire_on_commit=False)
    code = await job.run(
        session_factory=factory, symbols=WRITTEN, get=job.sec_get,
        today=datetime.now(timezone.utc).date(), dry_run=False, force=False,
    )
    assert code == job.EXIT_OK, code
    db_module.AsyncSessionLocal = factory


def body_of(client, symbol):
    r = client.get(f"/api/v1/ticker/{symbol}/fails-to-deliver")
    body = r.json()
    return body if r.status_code == 200 else {"_http_status": r.status_code, **body}


def main(out_path):
    assert job._identity(), "contact SEC absent"
    out = {"_provenance": (
        "jeu ecrit par le vrai job scripts.refresh_fails_to_deliver.run (vraie SEC, 24 fichiers) "
        "dans une base SQLite en memoire, corps de la vraie route "
        "/api/v1/ticker/{s}/fails-to-deliver ; lu le "
        + datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
        + " ; RS_stale et store_unreachable sont simules ; voir gen_fails_to_deliver_2026_12_03.py")}
    engines = []
    with TestClient(build_app()) as client:
        client.portal.call(new_store, engines)
        for symbol in SERVED:
            out[symbol] = body_of(client, symbol)
        real_today = route.today_utc
        route.today_utc = lambda: real_today() + timedelta(days=30)
        out["RS_stale"] = body_of(client, "RS")
        route.today_utc = real_today
        db_module.AsyncSessionLocal = None
        out["store_unreachable"] = body_of(client, "RS")
        for engine in engines:
            client.portal.call(engine.dispose)
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, separators=(",", ":"))
    for k, b in out.items():
        if k.startswith("_"):
            continue
        d = b.get("data") or {}
        double = [x["settlement_date"] for x in d.get("days", []) if x["quantity"] is None]
        print(k, b.get("_http_status", b.get("source")), b.get("unavailable_reason"),
              d.get("days_covered"), d.get("days_with_fails"), d.get("last_settlement_date"),
              [c["cusip"] for c in d.get("cusips", [])], double[:3], d.get("stale"))


if __name__ == "__main__":
    main(sys.argv[1])
