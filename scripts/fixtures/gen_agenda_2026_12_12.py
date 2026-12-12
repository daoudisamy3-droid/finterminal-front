"""Produit `scripts/fixtures/agenda_2026_12_12.json` du front (F120).

Copie ici pour la tracabilite ; il ne tourne PAS depuis le front. Lance depuis
la racine de `finterminal-back` (main apres #1031) :

    .venv/Scripts/python <ce fichier> <chemin du json>

La VRAIE route `GET /api/v1/agenda`, application entiere montee dans le
processus, reseau reel ; titres sur une base SQLite d'exemple (liste suivie lue
au MCP le 2026-12-12, positions a UNE action). Le poste n'a ni cle FRED ni cle
Finnhub. Cas :
  reelle     telle quelle : macro et introductions muettes ;
  complete   DERIVE : introductions SIMULEES au transport du vrai FinnhubClient,
             et un titre en division (lu dans le vrai calendrier) ajoute a la
             liste suivie ;
  macro      DERIVE : calendrier remplace par le corps REEL de production gele
             dans `macro_calendar_2026_09_17.json`, jour de reference fige au
             2026-09-17 ;
  muette     DERIVE : les six panneaux levent ;
  vide       DERIVE : aucun titre detenu ni suivi.

Sort en 3 sans rien ecrire si la route reelle n'a pas ses six familles.
"""

import asyncio
import json
import os
import sys
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

os.environ["DATABASE_URL"] = ""
os.environ.pop("FINTERMINAL_API_KEY", None)
sys.path.insert(0, os.getcwd())

import httpx  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine  # noqa: E402
from sqlalchemy.pool import StaticPool  # noqa: E402

from app.cache import Cache  # noqa: E402
from app.db.database import get_db  # noqa: E402
from app.db.models import Transaction, Universe, WatchlistItem  # noqa: E402
from app.main import app  # noqa: E402
from app.routes import agenda as agenda_route  # noqa: E402
from app.routes import macro, markets, portfolio, watchlist  # noqa: E402
from app.services import yahoo_splits  # noqa: E402
from app.services.finnhub import FinnhubClient  # noqa: E402

SUIVIS = ("NAVN", "6525.T", "RS", "MPWR", "KEX", "ARDX", "TTAN")
DETENUS = (("EOG", "USD"), ("RIO.L", "EUR"), ("AIXA.DE", "EUR"), ("NVO", "USD"),
           ("VOXR", "USD"), ("CRWD", "USD"))


def database(watched, held):
    engine = create_async_engine("sqlite+aiosqlite://", poolclass=StaticPool,
                                 connect_args={"check_same_thread": False})
    sessions = async_sessionmaker(engine, expire_on_commit=False)

    async def prepare():
        async with engine.begin() as conn:
            for table in (WatchlistItem, Universe, Transaction):
                await conn.run_sync(table.__table__.create)
        async with sessions() as db:
            db.add_all([WatchlistItem(symbol=s) for s in watched])
            db.add_all([
                Transaction(date=date(2025, 1, 2), transaction_type="BUY", ticker=t,
                            quantity=1, unit_price=1, currency=c, fees=0,
                            net_cash_flow=-1, fx_rate_to_eur=1)
                for t, c in held
            ])
            await db.commit()

    asyncio.run(prepare())

    async def example_db():
        async with sessions() as db:
            yield db

    return example_db


def simulated_finnhub(today):
    rows = [
        {"date": (today + timedelta(days=n)).isoformat(), "symbol": s, "name": name,
         "exchange": "NASDAQ Global", "price": price, "numberOfShares": 1000000,
         "totalSharesValue": 15000000, "status": status}
        for n, s, name, price, status in (
            (4, "EXMA", "Societe Exemple A", "14.00-16.00", "expected"),
            (11, "", "Societe Exemple B", None, "filed"),
        )
    ]
    client = FinnhubClient(api_key="exemple", cache=Cache())
    client.client = httpx.AsyncClient(transport=httpx.MockTransport(
        lambda _: httpx.Response(200, json={"ipoCalendar": rows})))
    return client


def main(out_path, calendar_path):
    frozen = json.loads(Path(calendar_path).read_text(encoding="utf-8"))
    frozen = frozen.get("body", frozen)
    out = {}
    with TestClient(app) as client:
        def get(path="/api/v1/agenda"):
            app.state.cache._store.clear() if hasattr(app.state.cache, "_store") else None
            r = client.get(path)
            return {"http_status": r.status_code, "body": r.json()}

        app.dependency_overrides[get_db] = database(SUIVIS, DETENUS)
        out["reelle"] = get()

        splits = client.get(f"/api/v1/markets/splits-calendar?days={yahoo_splits.MAX_DAYS}").json()
        today = date.today()
        coming = [s["symbol"] for s in splits["data"]["splits"]
                  if str(s.get("payable_on") or "")[:10] > today.isoformat()]
        if coming:
            app.dependency_overrides[get_db] = database(SUIVIS + (coming[0],), DETENUS)
        before = getattr(app.state, "finnhub", None)
        app.state.finnhub = simulated_finnhub(today)
        app.state.cache = Cache()
        try:
            out["complete"] = get()
        finally:
            app.state.finnhub = before
            app.state.cache = Cache()

        app.dependency_overrides[get_db] = database(SUIVIS, DETENUS)
        real_macro, real_today = macro.macro_calendar, agenda_route.today_local

        async def gele(request, days=30):
            return frozen

        macro.macro_calendar = gele
        agenda_route.today_local = lambda: date(2026, 9, 17)
        try:
            out["macro"] = get()
        finally:
            macro.macro_calendar, agenda_route.today_local = real_macro, real_today

        panels = ((macro, "macro_calendar"), (macro, "fomc_meetings"),
                  (markets, "ipo_calendar"), (markets, "splits_calendar"),
                  (portfolio, "get_dividends_calendar"), (watchlist, "watchlist_calendar"))
        real = [getattr(m, n) for m, n in panels]

        async def silent(*args, **kwargs):
            raise RuntimeError("source muette (cas derive)")

        for m, n in panels:
            setattr(m, n, silent)
        try:
            out["muette"] = get()
        finally:
            for (m, n), f in zip(panels, real):
                setattr(m, n, f)

        app.dependency_overrides[get_db] = database((), ())
        out["vide"] = get()

    for key, r in out.items():
        body = r["body"] or {}
        print(key, r["http_status"], body.get("count"))
        for f in body.get("families") or []:
            print("   ", f["id"], f["served"], f["unavailable_reason"], f["empty_reason"],
                  f["rows_in_window"], f["rows_out_of_scope"], f["last_date"],
                  f["covered_until"], f["partial"], f["silent_symbols"])
    if len((out["reelle"]["body"] or {}).get("families") or []) != 6:
        print("familles manquantes : rien d'ecrit")
        sys.exit(3)
    read_at = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%MZ")
    out = {"_provenance": (
        "vraie route /api/v1/agenda du back (main apres #1031), application montee dans le "
        f"processus, reseau reel, lu le {read_at} ; titres sur une base d'exemple ; complete, "
        "macro, muette et vide DERIVES ; voir gen_agenda_2026_12_12.py"), **out}
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=1)


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
