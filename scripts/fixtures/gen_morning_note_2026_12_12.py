"""Produit `scripts/fixtures/morning_note_2026_12_12.json` du front (F118).

Copie ici pour la tracabilite ; il ne tourne PAS depuis le front. Lance depuis
la racine de `finterminal-back` (main apres #1023) :

    .venv/Scripts/python <ce fichier> <chemin du json>

La VRAIE route `GET /api/v1/morning-note`, application entiere montee dans le
processus, reseau reel ; la liste suivie sur une base SQLite (les sept titres
lus au MCP le 2026-12-12). Cas DERIVES, nommes ainsi :
  agenda     le poste n'a pas de cle FRED : la vraie route morning-note, avec la
             route de calendrier remplacee par le corps REEL de production gele
             dans `macro_calendar_2026_09_17.json` ;
  panne      vraie route, le bloc devises leve (etiquette `panel_unavailable`) ;
  sans_titre vraie route, liste suivie vide.

Sort en 3 sans rien ecrire si la note reelle n'a pas ses six blocs.
"""

import asyncio
import json
import os
import sys
from datetime import datetime, timezone
from pathlib import Path

os.environ["DATABASE_URL"] = ""
os.environ.pop("FINTERMINAL_API_KEY", None)
sys.path.insert(0, os.getcwd())

from fastapi.testclient import TestClient  # noqa: E402
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine  # noqa: E402
from sqlalchemy.pool import StaticPool  # noqa: E402

from app.db.database import get_db  # noqa: E402
from app.db.models import Universe, WatchlistItem  # noqa: E402
from app.main import app  # noqa: E402
from app.routes import macro, markets  # noqa: E402

TITRES = ("NAVN", "6525.T", "RS", "MPWR", "KEX", "ARDX", "TTAN")


def database(symbols):
    engine = create_async_engine("sqlite+aiosqlite://", poolclass=StaticPool,
                                 connect_args={"check_same_thread": False})
    sessions = async_sessionmaker(engine, expire_on_commit=False)

    async def prepare():
        async with engine.begin() as conn:
            await conn.run_sync(WatchlistItem.__table__.create)
            await conn.run_sync(Universe.__table__.create)
        async with sessions() as db:
            db.add_all([WatchlistItem(symbol=s) for s in symbols])
            await db.commit()

    asyncio.run(prepare())

    async def example_db():
        async with sessions() as db:
            yield db

    return example_db


def main(out_path, calendar_path):
    frozen = json.loads(Path(calendar_path).read_text(encoding="utf-8"))
    out = {}
    with TestClient(app) as client:
        def get(path):
            r = client.get(path)
            return {"http_status": r.status_code, "body": r.json()}

        app.dependency_overrides[get_db] = database(TITRES)
        out["reelle"] = get("/api/v1/morning-note")

        vraie = macro.macro_calendar

        async def gele(request, days=30):
            body = frozen.get("body", frozen)
            return body

        macro.macro_calendar = gele
        try:
            out["agenda"] = get("/api/v1/morning-note?blocks=agenda_macro")
        finally:
            macro.macro_calendar = vraie

        forex = markets.forex

        async def muet(request):
            raise RuntimeError("source muette (cas derive)")

        markets.forex = muet
        try:
            out["panne"] = get("/api/v1/morning-note?blocks=marches_secteurs,devises")
        finally:
            markets.forex = forex

        app.dependency_overrides[get_db] = database(())
        out["sans_titre"] = get("/api/v1/morning-note?blocks=notes_analystes,resultats_a_venir")

    blocks = (out["reelle"]["body"] or {}).get("blocks") or []
    for key, r in out.items():
        print(key, r["http_status"])
        for b in (r["body"] or {}).get("blocks") or []:
            print("   ", b["id"], b["served"], b["unavailable_reason"], b["empty_reason"],
                  b["session"], b["rows_in_window"], b["rows_available"], len(b["items"]))
    if len(blocks) != 6:
        print("blocs manquants : rien d'ecrit")
        sys.exit(3)
    read_at = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%MZ")
    out = {"_provenance": (
        "vraie route /api/v1/morning-note du back (main apres #1023), application montee dans "
        f"le processus, reseau reel, lu le {read_at} ; liste suivie sur une base d'exemple ; "
        "agenda, panne et sans_titre DERIVES ; voir gen_morning_note_2026_12_12.py"), **out}
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=1)


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
