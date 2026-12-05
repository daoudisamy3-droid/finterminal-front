"""Produit `scripts/fixtures/benchmark_date_2026_12_05.json` du front (F61).

Copié ici pour la traçabilité ; il ne tourne PAS depuis le front. Lancé depuis
la racine de `finterminal-back` (`main` après `#861`, forme v4) :

    .venv/Scripts/python <ce fichier> <chemin du json>

La VRAIE route `GET /portfolio/benchmark`, montée avec le vrai routeur et le
vrai `PortfolioService`, `YFinanceService`, `FXService` et `EcbClient` (réseau
réel), sur un SQLite en mémoire rempli de transactions d'EXEMPLE sur des titres
publics (KO, JNJ, AIXA.DE) — jamais le vrai portefeuille. Un enveloppeur de
`YFinanceService` ne touche qu'à `ISDW.L`, sur la séance de valorisation :

- `cotation_officielle` : la ligne du jour sans clôture, cotation réelle ;
- `cloture_ecrite` : la ligne du jour portant une clôture (SIMULÉE : le prix de
  la cotation réelle si la source ne l'a pas encore écrite) ;
- `cloture_en_retard` : ligne sans clôture ET cotation muette (SIMULÉ) ;
- `ferie` : idem, calendrier de la place répondant « pas de séance » (SIMULÉ) ;
- `non_jugee` : idem, calendrier qui ne juge pas (SIMULÉ) ;
- `indice_muet` : aucune série pour `ISDW.L` (SIMULÉ).

La série des points est réduite aux cinq derniers (`_points_trimmed_to`).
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

SYMBOL = "ISDW.L"

# (date, type, ticker, quantité, prix, devise, taux vers EUR, frais, net natif)
BOOK = [
    (date(2026, 3, 9), "BUY", "KO", 2, 70.0, "USD", 0.86, 1.15, -141.15),
    (date(2026, 3, 9), "BUY", "AIXA.DE", 6, 20.0, "EUR", 1.0, 1.0, -121.0),
    (date(2026, 4, 13), "BUY", "JNJ", 1, 235.0, "USD", 0.855, 1.17, -236.17),
    (date(2026, 6, 1), "BUY", "KO", 1, 78.0, "USD", 0.86, 0.0, -78.0),
]


class Index:
    """Le vrai service, dont seuls la série et la cotation d'ISDW.L changent."""

    def __init__(self, real, *, day, close="none", quote="real"):
        self.real = real
        self.day = day
        self.close = close
        self.quote = quote

    async def get_history(self, symbol, *args, **kwargs):
        rows = await self.real.get_history(symbol, *args, **kwargs)
        if symbol != SYMBOL or self.day is None:
            return rows
        if self.close == "mute":
            return []
        rows = [dict(r) for r in rows]
        price = (await self.real.get_quote_snapshot(SYMBOL)).get("regularMarketPrice")
        found = [r for r in rows if str(r.get("Date", ""))[:10] == self.day]
        if self.close == "none":
            for row in found:
                row["Close"] = None
        elif found:
            # La source rend `NaN` (vrai en Python) sur la ligne sans clôture.
            for row in found:
                value = row.get("Close")
                row["Close"] = value if value and value == value else price
        else:
            # Ligne absente de la série : ajoutée, au format de la précédente.
            last = rows[-1]
            rows.append({**last, "Date": self.day + str(last["Date"])[10:], "Close": price})
        return rows

    async def get_quote_snapshot(self, symbol):
        if symbol == SYMBOL and self.quote == "mute":
            raise RuntimeError("cotation rendue muette par le generateur")
        return await self.real.get_quote_snapshot(symbol)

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


async def call(**variant):
    engine = create_async_engine("sqlite+aiosqlite:///:memory:")
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    factory = async_sessionmaker(engine, expire_on_commit=False, class_=AsyncSession)
    async with factory() as s:
        for row in rows():
            s.add(row)
        await s.commit()

    cache = Cache()
    ecb = EcbClient(cache=cache)
    fx = FXService(cache=cache, ecb=ecb)
    yf = YFinanceService(cache=cache)
    if variant:
        yf = Index(yf, **variant)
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
        r = await c.get("/api/v1/portfolio/benchmark", timeout=300)
    await engine.dispose()
    body = r.json()
    if body.get("points"):
        body["points"] = body["points"][-5:]
        body["_points_trimmed_to"] = 5
    return {"_http_status": r.status_code, "body": body}


async def main(out_path):
    today = date.today().isoformat()
    first = await call()
    day = first["body"]["valuation_date"]
    out = {
        "_provenance": (
            "route reelle get_benchmark du back (main apres #861, forme v4), appelee par HTTP "
            f"sur une base SQLite d'exemple, sources reelles, le {today}, seance {day} ; "
            "seule ISDW.L est modifiee, variantes SIMULEES ; voir gen_benchmark_date_2026_12_05.py"
        ),
        "brut": first,
        "cotation_officielle": await call(day=day, close="none"),
        "cloture_ecrite": await call(day=day, close="written"),
        "cloture_en_retard": await call(day=day, close="none", quote="mute"),
        "indice_muet": await call(day=day, close="mute", quote="mute"),
    }
    real = portfolio_service.benchmark_session
    portfolio_service.benchmark_session = lambda mic, d: (False, None)
    out["ferie"] = await call(day=day, close="none", quote="mute")
    portfolio_service.benchmark_session = lambda mic, d: (None, None)
    out["non_jugee"] = await call(day=day, close="none", quote="mute")
    portfolio_service.benchmark_session = real

    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=2, default=str)
    for k, v in out.items():
        if k.startswith("_"):
            continue
        b = v["body"]
        bench = b.get("benchmark") or {}
        sys.stdout.write(
            f"{k} {v['_http_status']} {b.get('unavailable_reason')} {b.get('valuation_date')} "
            f"{bench.get('last_price_date')} {bench.get('last_price_source')} "
            f"{bench.get('last_price_priced_at')} {bench.get('final_value_eur')} "
            f"{b.get('session_check')} carried={b.get('carried_forward_points')}\n"
        )


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1]))
