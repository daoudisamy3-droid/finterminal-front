"""Produit `scripts/fixtures/risk_session_2026_12_05.json` du front (F64).

Copié ici pour la traçabilité ; il ne tourne PAS depuis le front. Lancé depuis
la racine de `finterminal-back` (`main` après `#866`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

Les VRAIES routes `GET /portfolio/risk` et `GET /portfolio/stress/historical`,
montées avec le vrai routeur et les vrais `RiskService`,
`PortfolioStressService`, `YFinanceService` et `EcbClient` (réseau réel), sur un
SQLite en mémoire rempli de transactions d'EXEMPLE sur des titres publics (KO,
JNJ, AIXA.DE) — jamais le vrai portefeuille. Un enveloppeur de `YFinanceService`
ne touche qu'à la ligne de la dernière séance d'`AIXA.DE` :

- `brut` : la source telle quelle ;
- `complete` : la ligne porte une clôture (SIMULÉE quand la source ne l'a pas
  écrite : la clôture précédente recopiée) ;
- `attente` : la ligne sans clôture (SIMULÉ) ;
- `non_jugee` : la ligne sans clôture, calendrier qui ne juge pas (SIMULÉ) ;
- `vide` : aucune transaction.

Seuls `as_of`, `session_check`, `shape_version` et les clés dont l'écran a besoin
sont figés pour le stress comme pour le risque : le corps entier.
"""

import asyncio
import json
import os
import sys
from datetime import date

sys.path.insert(0, os.getcwd())

import httpx
from fastapi import FastAPI
from fastapi.responses import JSONResponse
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.cache import Cache
from app.db.database import get_db
from app.db.models import Base, Transaction
from app.routes import portfolio as routes
from app.services import risk as risk_module
from app.services.ecb import EcbClient
from app.services.portfolio_stress import PortfolioStressService
from app.services.risk import RiskService
from app.services.yfinance_service import YFinanceService

LINE = "AIXA.DE"
ROUTES = {"risk": "/api/v1/portfolio/risk", "stress": "/api/v1/portfolio/stress/historical"}

# (date, type, ticker, quantité, prix, devise, taux vers EUR, frais, net natif)
BOOK = [
    (date(2026, 3, 9), "BUY", "KO", 2, 70.0, "USD", 0.86, 1.15, -141.15),
    (date(2026, 3, 9), "BUY", "AIXA.DE", 6, 20.0, "EUR", 1.0, 1.0, -121.0),
    (date(2026, 4, 13), "BUY", "JNJ", 1, 235.0, "USD", 0.855, 1.17, -236.17),
]


def valid(value):
    # La source rend `NaN` (vrai en Python) sur la ligne sans clôture.
    return value is not None and value == value and value > 0


class Source:
    """Le vrai service, dont seule la ligne `day` d'AIXA.DE change."""

    def __init__(self, real, *, day, blank):
        self.real = real
        self.day = day
        self.blank = blank

    async def get_history(self, symbol, *args, **kwargs):
        rows = await self.real.get_history(symbol, *args, **kwargs)
        if symbol != LINE:
            return rows
        rows = [dict(r) for r in rows]
        before = [
            r for r in rows
            if str(r.get("Date", ""))[:10] < self.day and valid(r.get("Close"))
        ]
        previous = before[-1]["Close"]
        found = [r for r in rows if str(r.get("Date", ""))[:10] == self.day]
        if not found:
            last = rows[-1]
            found = [{**last, "Date": self.day + str(last["Date"])[10:], "Close": None}]
            rows.extend(found)
        for row in found:
            if self.blank:
                row["Close"] = None
                if "Adj Close" in row:
                    row["Adj Close"] = None
            elif not valid(row.get("Close")):
                row["Close"] = previous
                if "Adj Close" in row:
                    row["Adj Close"] = before[-1].get("Adj Close", previous)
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


async def call(path, book, **variant):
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
    yf = YFinanceService(cache=cache)
    if variant:
        yf = Source(yf, **variant)
    app = FastAPI()
    app.include_router(routes.router)
    app.state.cache = cache
    app.state.yfinance = yf
    app.state.ecb = ecb
    app.state.risk = RiskService(cache=cache, yfinance=yf, ecb=ecb)
    app.state.portfolio_stress = PortfolioStressService(cache=cache, yfinance=yf, ecb=ecb)

    # Le même corps plat que `app/main.py` rend au portefeuille vide.
    from app.main import app as production

    for exc, handler in production.exception_handlers.items():
        app.add_exception_handler(exc, handler)

    async def _db():
        async with factory() as db:
            yield db

    app.dependency_overrides[get_db] = _db
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://exemple") as c:
        r = await c.get(path, timeout=300)
    await engine.dispose()
    return {"_http_status": r.status_code, "body": r.json()}


async def main(out_path):
    today = date.today().isoformat()
    out = {}
    for name, path in ROUTES.items():
        first = await call(path, rows())
        day = first["body"]["session_check"]["session"]
        cases = {
            "brut": first,
            "complete": await call(path, rows(), day=day, blank=False),
            "attente": await call(path, rows(), day=day, blank=True),
        }
        real = risk_module.missed_sessions
        risk_module.missed_sessions = lambda *a: None
        cases["non_jugee"] = await call(path, rows(), day=day, blank=True)
        risk_module.missed_sessions = real
        cases["vide"] = await call(path, [])
        out[name] = cases

    out = {
        "_provenance": (
            "routes reelles get_risk et get_historical_stress du back (main apres #866), appelees "
            f"par HTTP sur une base SQLite d'exemple, sources reelles, le {today} ; seule la ligne "
            "de la derniere seance d'AIXA.DE est modifiee, variantes SIMULEES ; voir "
            "gen_risk_session_2026_12_05.py"
        ),
        **out,
    }
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, separators=(",", ":"), default=str)
    for name in ROUTES:
        for k, v in out[name].items():
            b = v["body"]
            sys.stdout.write(
                f"{name} {k} {v['_http_status']} {b.get('shape_version')} "
                f"as_of={b.get('as_of')} {json.dumps(b.get('session_check'))}\n"
            )


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1]))
