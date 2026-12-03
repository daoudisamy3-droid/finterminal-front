"""Produit `scripts/fixtures/governance_contestations_2026_12_03.json` du front (R42-3).

Copie ici pour la tracabilite ; il ne tourne PAS depuis le front. Lance depuis
la racine de `finterminal-back` (`main` apres `#528`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

Les corps sortent de la VRAIE route `GET /api/v1/ticker/{s}/governance`,
application entiere montee dans le processus. Le jeu qu'elle lit est ecrit par
le VRAI job (`scripts.refresh_proxy_contests.run`) sur la vraie SEC (contact
pose sur le poste), dans un moteur SQLite : la production ne suit ni
PSX, une course connue (R42-0 ; DIS ecarte : 122 en-tetes a 3-5 s). Rien n'est ecrit a la main, rien
n'est coupe.

Cas : PSX (des depots, liste coupee a 25), EOG (zero cite), JNJ (zero cite alors qu'il
depose sur d'autres societes), TMDX (hors du jeu : `not_in_dataset`), puis EOG
base injoignable (`store_unreachable`).
"""

import asyncio
import json
import os
import sys
import time
from datetime import datetime, timezone

sys.path.insert(0, os.getcwd())

from edgar import set_identity  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine  # noqa: E402
from sqlalchemy.pool import NullPool  # noqa: E402

from app.db import database as db_module  # noqa: E402
from app.db.database import Base  # noqa: E402
from app.main import app  # noqa: E402
from scripts import refresh_proxy_contests as job  # noqa: E402

JOB = ["PSX", "EOG", "JNJ"]


def get(client, symbol):
    r = client.get(f"/api/v1/ticker/{symbol}/governance")
    for _ in range(5):  # plafond mural de 18 s sur un cache froid : relancer repond
        if r.status_code != 503:
            break
        time.sleep(30)
        r = client.get(f"/api/v1/ticker/{symbol}/governance")
    assert r.status_code == 200, (symbol, r.status_code)
    return r.json()


def main(out_path):
    import logging

    # edgartools journalise en INFO le contact declare, en clair (R34-1a).
    logging.getLogger("edgar").setLevel(logging.WARNING)
    set_identity(job._identity())
    today = datetime.now(timezone.utc).date()
    # Jeu garde sur disque : une reprise ne relit pas les 51 en-tetes (~9 min).
    path = os.path.join("mesures", f"r423_jeu_{today.isoformat()}.db")
    fresh = not os.path.exists(path)
    engine = create_async_engine(f"sqlite+aiosqlite:///{path}", poolclass=NullPool)
    factory = async_sessionmaker(engine, expire_on_commit=False, class_=AsyncSession)

    async def init():
        async with engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)

    asyncio.run(init())
    code = asyncio.run(job.run(session_factory=factory, symbols=JOB, listing=job.sec_list,
                               header=job.sec_header, today=today, dry_run=False, force=False))
    assert code == 0, code
    print("jeu neuf" if fresh else "jeu repris : index relu", flush=True)
    out = {"_provenance": (
        "vraie route /api/v1/ticker/{s}/governance du back (main apres #528), application montee "
        "dans le processus ; jeu ecrit par le vrai job refresh_proxy_contests sur la vraie SEC "
        f"(PSX, EOG, JNJ) dans un SQLite ; lu le {today.isoformat()} ; "
        "corps entiers ; voir gen_governance_contestations_2026_12_03.py")}
    with TestClient(app) as client:
        db_module.AsyncSessionLocal = factory
        for symbol in ("PSX", "EOG", "JNJ", "TMDX"):
            out[symbol] = get(client, symbol)
        db_module.AsyncSessionLocal = None
        out["EOG_base_injoignable"] = get(client, "EOG")
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=2)
    for k, b in out.items():
        if k.startswith("_"):
            continue
        c = b.get("proxy_contests")
        print(k, b.get("proxy_contests_unavailable_reason"),
              None if c is None else (c["total"], len(c["filings"]), c["truncated"], c["by_form"]))


if __name__ == "__main__":
    main(sys.argv[1])
