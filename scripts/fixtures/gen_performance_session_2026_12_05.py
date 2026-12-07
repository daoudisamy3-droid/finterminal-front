"""Produit `scripts/fixtures/performance_session_2026_12_05.json` du front (F62).

Copié ici pour la traçabilité ; il ne tourne PAS depuis le front. Lancé depuis
la racine de `finterminal-back` (`main` après `#863`, forme v5) :

    .venv/Scripts/python <ce fichier> <chemin du json>

La VRAIE route `GET /portfolio/performance`, montée avec le vrai routeur et le
vrai `PortfolioService`, `YFinanceService`, `FXService` et `EcbClient` (réseau
réel), sur un SQLite en mémoire rempli de transactions d'EXEMPLE sur des titres
publics (KO, JNJ, AIXA.DE) — jamais le vrai portefeuille. Un enveloppeur de
`YFinanceService` ne touche qu'à la ligne de la dernière séance d'`AIXA.DE` et
d'`ISDW.L` :

- `brut` : la source telle quelle ;
- `complete` : les deux lignes portent une clôture (SIMULÉE quand la source ne
  l'a pas écrite : la clôture précédente recopiée) ;
- `attente` : les deux lignes sans clôture (SIMULÉ) ;
- `attente_indice` : seul `ISDW.L` sans clôture (SIMULÉ) ;
- `non_jugee` : les deux sans clôture, calendrier qui ne juge pas (SIMULÉ) ;
- `vide` : aucune transaction.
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
from app.routes import portfolio as routes
from app.services import portfolio_service
from app.services.ecb import EcbClient
from app.services.fx import FXService
from app.services.portfolio_service import PortfolioService
from app.services.yfinance_service import YFinanceService

INDEX = "ISDW.L"
LINE = "AIXA.DE"

# (date, type, ticker, quantité, prix, devise, taux vers EUR, frais, net natif)
BOOK = [
    (date(2026, 3, 9), "BUY", "KO", 2, 70.0, "USD", 0.86, 1.15, -141.15),
    (date(2026, 3, 9), "BUY", "AIXA.DE", 6, 20.0, "EUR", 1.0, 1.0, -121.0),
    (date(2026, 4, 13), "BUY", "JNJ", 1, 235.0, "USD", 0.855, 1.17, -236.17),
    (date(2026, 6, 1), "BUY", "KO", 1, 78.0, "USD", 0.86, 0.0, -78.0),
]


def valid(value):
    # La source rend `NaN` (vrai en Python) sur la ligne sans clôture.
    return value is not None and value == value and value > 0


class Source:
    """Le vrai service, dont seule la ligne `day` de quelques titres change."""

    def __init__(self, real, *, day, blank=(), write=()):
        self.real = real
        self.day = day
        self.blank = blank
        self.write = write

    async def get_history(self, symbol, *args, **kwargs):
        rows = await self.real.get_history(symbol, *args, **kwargs)
        if symbol not in self.blank and symbol not in self.write:
            return rows
        rows = [dict(r) for r in rows]
        before = [
            r for r in rows
            if str(r.get("Date", ""))[:10] < self.day and valid(r.get("Close"))
        ]
        previous = before[-1]["Close"]
        found = [r for r in rows if str(r.get("Date", ""))[:10] == self.day]
        if not found:
            # Ligne absente de la série : ajoutée, au format de la dernière.
            last = rows[-1]
            found = [{**last, "Date": self.day + str(last["Date"])[10:], "Close": None}]
            rows.extend(found)
        for row in found:
            if symbol in self.blank:
                row["Close"] = None
            elif not valid(row.get("Close")):
                row["Close"] = previous
        return rows

    def __getattr__(self, name):
        return getattr(self.real, name)


def rows():
    return [
        Transaction(
            date=d, transaction_type=kind, ticker=ticker,
            company=f"Société d'exemple {ticker}", quantity=q, unit_price=p,
            currency=cur, fees=fees, net_cash_flow=ncf, fx_rate_to_eur=fx,
        )
        for d, kind, ticker, q, p, cur, fx, fees, ncf in BOOK
    ]


async def call(book, **variant):
    engine = create_async_engine("sqlite+aiosqlite:///:memory:")
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    factory = async_sessionmaker(engine, expire_on_commit=False, class_=AsyncSession)
    async with factory() as s:
        for row in book:
            s.add(row)
        await s.commit()

    cache = Cache()
    ecb = EcbClient(cache=cache)
    fx = FXService(cache=cache, ecb=ecb)
    yf = YFinanceService(cache=cache)
    if variant:
        yf = Source(yf, **variant)
    app = FastAPI()
    app.include_router(routes.router)
    app.state.cache = cache
    app.state.yfinance = yf
    app.state.fx = fx
    app.state.ecb = ecb
    app.state.portfolio = PortfolioService(cache=cache, fx=fx, yfinance=yf)

    async def _db():
        async with factory() as db:
            yield db

    app.dependency_overrides[get_db] = _db
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://exemple") as c:
        r = await c.get("/api/v1/portfolio/performance", timeout=300)
    await engine.dispose()
    return {"_http_status": r.status_code, "body": r.json()}


async def main(out_path):
    today = date.today().isoformat()
    first = await call(rows())
    day = first["body"]["session_check"]["requested_session"]
    both = (LINE, INDEX)
    out = {
        "_provenance": (
            "route reelle get_performance du back (main apres #863, forme v5), appelee par HTTP "
            f"sur une base SQLite d'exemple, sources reelles, le {today}, seance {day} ; "
            "seules les lignes de cette seance d'AIXA.DE et ISDW.L sont modifiees, variantes "
            "SIMULEES ; voir gen_performance_session_2026_12_05.py"
        ),
        "brut": first,
        "complete": await call(rows(), day=day, write=both),
        "attente": await call(rows(), day=day, blank=both),
        "attente_indice": await call(rows(), day=day, blank=(INDEX,), write=(LINE,)),
    }
    real = (portfolio_service.missed_sessions, portfolio_service.exchange_missed)
    portfolio_service.missed_sessions = lambda *a: None
    portfolio_service.exchange_missed = lambda *a: None
    out["non_jugee"] = await call(rows(), day=day, blank=both)
    portfolio_service.missed_sessions, portfolio_service.exchange_missed = real
    out["vide"] = await call([])

    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=2, default=str)
    for k, v in out.items():
        if k.startswith("_"):
            continue
        b = v["body"]
        sys.stdout.write(
            f"{k} {v['_http_status']} {b.get('shape_version')} {b.get('unavailable_reason')} "
            f"as_of={b.get('as_of')} {json.dumps(b.get('session_check'))}\n"
        )


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1]))
