"""Produit `scripts/fixtures/portefeuille_lectures_f168_2_2026_12_28.json` (F168-2).

Copié ici pour la traçabilité ; il ne tourne PAS depuis le front. Lancé depuis
la racine de `finterminal-back` (`main` après `#1432`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

Deux pièces, chacune sortie du VRAI code du back :

- `history` : la vraie route `GET /portfolio/history`, montée avec le vrai
  routeur et appelée par HTTP, sur une base SQLite EN MÉMOIRE (jamais la
  production) remplie d'opérations d'EXEMPLE ; cours, divisions et change
  viennent des vrais services (réseau réel). Cas :
  - `complete` : tout répond ;
  - `gap` : la série de NVDA perd 30 jours calendaires au milieu de la fenêtre
    (plus que les 10 jours de report du back) — ces séances-là sortent
    `complete: false`, valorisées sur AIXA.DE seule. C'est le constat Z2-4 de
    l'audit du 25/12 : la courbe y plonge sans que rien n'ait été vendu.
  `points` est gardé en entier : c'est la forme que le graphique lit.

- `treynor` : `relative_block` de `app/services/portfolio_performance.py`, la
  fonction que `/portfolio/performance` appelle, sur 800 séances de
  rendements RÉELS (AAPL contre SPY, clôtures yfinance), taux sans risque à
  zéro. Aucun gel de production ne porte un Treynor servi : tous sont
  `insufficient_history` (184 séances au mieux pour 756 requises). Le bloc
  montre l'UNITÉ : `treynor.value` est une fraction annuelle (non multipliée
  par 100), là où `jensen_alpha_pct` l'est.
"""

import asyncio
import json
import os
import sys
from datetime import date, datetime

sys.path.insert(0, os.getcwd())

import httpx
from fastapi import FastAPI
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.cache import Cache
from app.db.database import get_db
from app.db.models import Base, Transaction
from app.routes import portfolio as routes
from app.services.ecb import EcbClient
from app.services.fx import FXService
from app.services.portfolio_performance import relative_block
from app.services.portfolio_service import PortfolioService
from app.services.yfinance_service import YFinanceService

GAP_TICKER = "NVDA"
GAP_START = date(2026, 9, 1)
GAP_END = date(2026, 9, 30)


def _row_day(row):
    raw = row.get("Date") or row.get("date") or row.get("index")
    try:
        return datetime.fromisoformat(str(raw)).date()
    except ValueError:
        return None


class Gapped:
    """Le vrai service, dont la série de `GAP_TICKER` perd une fenêtre."""

    def __init__(self, real):
        self.real = real

    async def get_history(self, symbol, *args, **kwargs):
        rows = await self.real.get_history(symbol, *args, **kwargs)
        if symbol != GAP_TICKER:
            return rows
        return [r for r in rows if not (GAP_START <= (_row_day(r) or date.min) <= GAP_END)]

    def __getattr__(self, name):
        return getattr(self.real, name)


def op(d, kind, ticker, quantity, price, currency, fx, fees=1.0):
    gross = quantity * price
    return Transaction(
        date=d, transaction_type=kind, ticker=ticker,
        company=f"Société d'exemple {ticker}", quantity=quantity, unit_price=price,
        currency=currency, fees=fees, fx_rate_to_eur=fx,
        net_cash_flow=-(gross + fees) if kind == "BUY" else gross - fees,
    )


def book():
    return [
        op(date(2026, 6, 1), "BUY", "NVDA", 5, 135.0, "USD", 0.88),
        op(date(2026, 6, 1), "BUY", "AIXA.DE", 10, 20.0, "EUR", 1.0),
    ]


async def history(gap):
    engine = create_async_engine("sqlite+aiosqlite:///:memory:")
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    factory = async_sessionmaker(engine, expire_on_commit=False, class_=AsyncSession)
    async with factory() as s:
        s.add_all(book())
        await s.commit()
    cache = Cache()
    ecb = EcbClient(cache=cache)
    fx = FXService(cache=cache, ecb=ecb)
    yf = YFinanceService(cache=cache)
    app = FastAPI()
    app.include_router(routes.router)
    app.state.portfolio = PortfolioService(
        cache=cache, fx=fx, yfinance=Gapped(yf) if gap else yf
    )

    async def _db():
        async with factory() as db:
            yield db

    app.dependency_overrides[get_db] = _db
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://exemple") as c:
        r = await c.get("/api/v1/portfolio/history", timeout=300)
    await ecb.close()
    await engine.dispose()
    return {"_http_status": r.status_code, "body": r.json()}


async def treynor():
    yf = YFinanceService(cache=Cache())
    closes = {}
    for sym in ("AAPL", "SPY"):
        rows = await yf.get_history(sym, period="5y", interval="1d", auto_adjust=False)
        closes[sym] = {_row_day(r): float(r["Close"]) for r in rows if r.get("Close") is not None}
    days = sorted(set(closes["AAPL"]) & set(closes["SPY"]))[-801:]

    def rets(sym):
        return [closes[sym][b] / closes[sym][a] - 1 for a, b in zip(days, days[1:])]

    p, b = rets("AAPL"), rets("SPY")
    return {
        "inputs": {
            "portfolio": "AAPL", "benchmark": "SPY", "risk_free": "0 chaque jour",
            "first": days[1].isoformat(), "last": days[-1].isoformat(), "sessions": len(p),
        },
        "relative": relative_block(p, b, [0.0] * len(p)),
    }


async def main(out_path):
    out = {
        "_provenance": (
            "route reelle GET /portfolio/history du back (main apres #1432) et "
            "relative_block de portfolio_performance, le "
            f"{date.today().isoformat()} ; base SQLite en memoire, operations "
            "d'exemple, cours et change reels ; voir "
            "gen_portefeuille_lectures_f168_2_2026_12_28.py"
        ),
        "history": {"complete": await history(False), "gap": await history(True)},
        "treynor": await treynor(),
    }
    with open(out_path, "w", encoding="utf-8", newline="\n") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=2)
        fh.write("\n")
    for key, case in out["history"].items():
        body = case["body"]
        partial = [p for p in body.get("points", []) if p.get("complete") is False]
        sys.stdout.write(
            json.dumps({
                "cas": key, "http": case["_http_status"], "sessions": body.get("sessions"),
                "complete_points": body.get("complete_points"), "partial": len(partial),
                "first_partial": partial[0]["date"] if partial else None,
            }) + "\n"
        )
    rel = out["treynor"]["relative"]
    sys.stdout.write(json.dumps({"treynor": rel["treynor"], "jensen": rel["jensen_alpha_pct"],
                                 "beta": rel["beta"]["value"]}) + "\n")


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1]))
