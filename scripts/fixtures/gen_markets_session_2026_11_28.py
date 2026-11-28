"""Produit `scripts/fixtures/markets_session_2026_11_28.json` du front (F28).

Copie ici pour la tracabilite ; il ne tourne PAS depuis le front. Lance depuis
la racine de `finterminal-back` (`main` apres `#639`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

- `indices`, `forex`, `commodities` : corps des VRAIES routes
  `/api/v1/markets/*`, montees avec le vrai routeur et le vrai `YFinanceService`
  (reseau), cache vide, sans TwelveData.
- `macro` : vraie route `GET /api/v1/portfolio/macro-context`, base SQLite en
  memoire remplie de transactions d'EXEMPLE sur des titres publics (jamais le
  vrai portefeuille).
- `*_sans_variation` : les memes routes et le meme `build_enriched_quote`, la
  cotation officielle REELLE amputee d'UN champ pour des symboles nommes dans
  `_withheld` : `previous_close` retire (veille non servie) ou `time` retire
  (cotation officielle inutilisable). Rien d'autre n'est modifie.

`sparkline_30d` est retiree du gel (aucun controle ne la lit).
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
from app.db.models import Base, Transaction
from app.routes import markets, portfolio
from app.services.yfinance_service import YFinanceService

BOOK = [("EOG", "USD"), ("RIO", "USD"), ("AIXA.DE", "EUR")]
KINDS = ("indices", "forex", "commodities")


class Withheld(YFinanceService):
    """Le vrai service ; un champ de la cotation officielle manque a des symboles nommes."""

    def __init__(self, withheld, **kw):
        super().__init__(**kw)
        self.withheld = withheld

    def _sync_fetch_market_history(self, yahoo_ticker):
        raw = super()._sync_fetch_market_history(yahoo_ticker)
        field = self.withheld.get(yahoo_ticker)
        if raw and field:
            raw = {**raw, "quote": {**raw["quote"], field: None}}
        return raw


def book_rows():
    return [
        Transaction(
            date=date(2025, 6, 2), transaction_type="BUY", ticker=tk,
            company=f"Société d'exemple {tk}", quantity=2, unit_price=50.0,
            currency=cur, fees=1.0, net_cash_flow=-101.0,
            fx_rate_to_eur=0.9 if cur == "USD" else 1.0,
        )
        for tk, cur in BOOK
    ]


async def call_all(yfinance):
    engine = create_async_engine("sqlite+aiosqlite:///:memory:")
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    factory = async_sessionmaker(engine, expire_on_commit=False, class_=AsyncSession)
    async with factory() as s:
        s.add_all(book_rows())
        await s.commit()

    app = FastAPI()
    app.include_router(markets.router)
    app.include_router(portfolio.router)
    app.state.cache = Cache()
    app.state.yfinance = yfinance
    app.state.twelvedata = None

    async def _db():
        async with factory() as db:
            yield db

    app.dependency_overrides[get_db] = _db
    paths = {k: f"/api/v1/markets/{k}" for k in KINDS}
    paths["macro"] = "/api/v1/portfolio/macro-context"
    out = {}
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://exemple") as c:
        for key, path in paths.items():
            r = await c.get(path, timeout=300)
            body = r.json()
            data = body.get("data")
            if isinstance(data, dict):
                body["data"] = {
                    k: ({f: x for f, x in v.items() if f != "sparkline_30d"} if v else v)
                    for k, v in data.items()
                }
            out[key] = {"http_status": r.status_code, "body": body}
    await engine.dispose()
    return out


async def main(out_path):
    real = await call_all(YFinanceService(cache=Cache()))
    syms = YFinanceService
    withheld = {
        syms.YAHOO_INDICES["DAX"]: "previous_close",
        syms.YAHOO_INDICES["VIX"]: "time",
        "EURUSD=X": "previous_close",
        "GC=F": "previous_close",
        "BZ=F": "time",
    }
    partial = await call_all(Withheld(withheld, cache=Cache()))
    out = {
        "_provenance": (
            "vraies routes /api/v1/markets/indices|forex|commodities et "
            "/api/v1/portfolio/macro-context du back (main apres #639), vrai YFinanceService "
            f"(reseau), lu le {date.today().isoformat()} ; base SQLite d'exemple ; "
            "*_sans_variation : un champ de la cotation officielle retire pour les symboles "
            "de _withheld ; voir gen_markets_session_2026_11_28.py"
        ),
        "_withheld": withheld,
        **real,
        **{f"{k}_sans_variation": v for k, v in partial.items()},
    }
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=1, default=str)
    for k, v in out.items():
        if k.startswith("_"):
            continue
        data = v["body"].get("data") or {}
        rows = [(n, e.get("price_date"), e.get("change_unavailable_reason")) for n, e in data.items() if e]
        print(k, v["http_status"], rows or json.dumps(v["body"])[:600])


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1]))
