"""Produit `scripts/fixtures/base_52_semaines_2026_12_07.json` du front (F100).

Copie ici pour la tracabilite ; il ne tourne PAS depuis le front. Lance depuis
la racine de `finterminal-back` (`main` apres `#954`, D133) :

    .venv/Scripts/python <ce fichier> <chemin du json>

Les VRAIES routes, application entiere montee dans le processus, vrais services
(reseau) ; la liste suivie sur une base SQLite d'EXEMPLE (ARDX, MPWR).
Cas DERIVES, nommes ainsi :
  quote_fmp           vraie route /quote, la source FMP rend le corps FMP reel
                      d'AAPL gele par le back (`tests/fixtures/quote`), le
                      poste n'ayant pas de cle : base `null` et sa raison ;
  forex_sans_heures   barres d'une heure rendues vides (meme repli que F78) ;
  commodities_sans_contrat  contrat cote rendu illisible (meme repli que F93).

Sort en 3 sans rien ecrire si une base servie n'est pas celle attendue.
"""

import asyncio
import json
import os
import sys
from datetime import datetime, timezone
from pathlib import Path

sys.path.insert(0, os.getcwd())

import httpx
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine
from sqlalchemy.pool import StaticPool

from app.cache import Cache
from app.db.database import get_db
from app.db.models import WatchlistItem
from app.main import app as full_app
from app.routes import markets
from app.routes import watchlist as watchlist_routes
from app.services.yfinance_service import YFinanceService

BASIS = "high_low_52w_basis"


class SansHeures(YFinanceService):
    @staticmethod
    def _hourly_bars(ticker, period):
        return None


class SansContrat(YFinanceService):
    def _listed_contract(self, ticker, series_start):
        return None


async def call(app, path):
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://exemple") as c:
        r = await c.get(path, timeout=300)
    return {"http_status": r.status_code, "body": r.json()}


async def market(kind, service):
    app = FastAPI()
    app.include_router(markets.router)
    app.state.cache = Cache()
    app.state.yfinance = service(cache=Cache())
    app.state.twelvedata = None
    return await call(app, f"/api/v1/markets/{kind}")


async def watchlist():
    engine = create_async_engine("sqlite+aiosqlite://", poolclass=StaticPool)
    async with engine.begin() as conn:
        await conn.run_sync(WatchlistItem.__table__.create)
        # La route joint l'univers ; table vide, donc aucune ligne classee.
        from app.db.models import Universe
        await conn.run_sync(Universe.__table__.create)
    sessions = async_sessionmaker(engine, expire_on_commit=False)
    async with sessions() as db:
        db.add_all([WatchlistItem(symbol=s) for s in ("ARDX", "MPWR")])
        await db.commit()

    async def example_db():
        async with sessions() as db:
            yield db

    app = FastAPI()
    app.include_router(watchlist_routes.router)
    app.dependency_overrides[get_db] = example_db
    app.state.cache = Cache()
    app.state.yfinance = YFinanceService(cache=app.state.cache)
    return await call(app, "/api/v1/portfolio/watchlist")


async def markets_and_watchlist():
    return {
        "watchlist": await watchlist(),
        "indices": await market("indices", YFinanceService),
        "forex": await market("forex", YFinanceService),
        "forex_sans_heures": await market("forex", SansHeures),
        "commodities": await market("commodities", YFinanceService),
        "commodities_sans_contrat": await market("commodities", SansContrat),
    }


class FmpGele:
    async def get_quote(self, symbol):
        path = Path("tests/fixtures/quote/quote_fmp_AAPL.json")
        return json.loads(path.read_text(encoding="utf-8"))["payload"]


def tickers():
    out = {}
    with TestClient(full_app) as client:
        def get(path):
            r = client.get(path)
            return {"http_status": r.status_code, "body": r.json()}

        out["quote"] = get("/api/v1/ticker/ARDX/quote")
        out["tear_sheet"] = get("/api/v1/ticker/ARDX/tear-sheet")
        out["screener"] = get("/api/v1/screener/global?region=de&limit=3")
        vrais = full_app.state.fmp, full_app.state.yfinance
        full_app.state.fmp, full_app.state.yfinance = FmpGele(), None
        try:
            out["quote_fmp"] = get("/api/v1/ticker/AAPL/quote")
        finally:
            full_app.state.fmp, full_app.state.yfinance = vrais
    return out


def served_bases(key, body):
    if key in ("watchlist", "screener"):
        return {body.get(BASIS)}
    if key.startswith("quote"):
        return {body["data"][0].get(BASIS)}
    if key == "tear_sheet":
        price = body["data"]["rubrics"]["price"]
        return {price["high_52w"].get(BASIS), price["low_52w"].get(BASIS)}
    return {(e or {}).get(BASIS) for e in body["data"].values()}


ATTENDU = {
    "watchlist": "close", "indices": "close", "forex": "close", "commodities": "close",
    "forex_sans_heures": None, "commodities_sans_contrat": None,
    "quote": "intraday", "tear_sheet": "intraday", "screener": "intraday", "quote_fmp": None,
}


def main(out_path):
    out = {**tickers(), **asyncio.run(markets_and_watchlist())}
    bad = False
    for key, expected in ATTENDU.items():
        r = out[key]
        bases = served_bases(key, r["body"]) if r["http_status"] == 200 else {"HTTP"}
        print(key, r["http_status"], sorted(map(str, bases)))
        bad = bad or bases != {expected}
    if bad:
        print("base inattendue : rien d'ecrit")
        sys.exit(3)
    read_at = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%MZ")
    out = {"_provenance": (
        "vraies routes du back (main apres #954, D133), vrais services (reseau), lu le "
        f"{read_at} ; liste suivie sur une base d'EXEMPLE (ARDX, MPWR) ; quote_fmp, "
        "forex_sans_heures et commodities_sans_contrat DERIVES ; voir "
        "gen_base_52_semaines_2026_12_07.py"), **out}
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=1)


if __name__ == "__main__":
    main(sys.argv[1])
