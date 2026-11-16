"""Produit `scripts/fixtures/order_ticket_2026_11_16.json` du front.

Copié ici pour la traçabilité ; il ne tourne PAS depuis le front. Lancé depuis
la racine de `finterminal-back` (`main` au 2026-11-16, `bfc9d1e`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

La VRAIE route `get_order_ticket` (`app/routes/portfolio.py`, forme v4) est
appelée sur une base SQLite en mémoire créée par les vraies tables, remplie de
transactions d'EXEMPLE à symboles fictifs (`EXA`, `EXB`) — jamais le vrai
portefeuille. Les ordres sont rapprochés par le vrai module : six payés à un
dollar ou un euro, deux gratuits, un qui ne se recoupe pas.

L'écart estimé lit la VRAIE série non ajustée par le vrai `YFinanceService`,
sur des titres publics (`KO`, `SPY`) ; une série coupée à
40 séances, un symbole inexistant et l'absence de service donnent les trois
autres raisons. La séance vient du vrai calendrier (`exchange_calendars`).

Les corps de PRODUCTION lus par le MCP le 2026-11-16 sont à part
(`order_ticket_prod_2026_11_16.json`).
"""

import asyncio
import json
import os
import sys
from datetime import date
from types import SimpleNamespace

sys.path.insert(0, os.getcwd())

from fastapi import HTTPException
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.cache import Cache
from app.db.models import Base, Transaction
from app.routes import portfolio as routes
from app.services.yfinance_service import YFinanceService

DAY = date(2026, 11, 16)  # lundi, séance pleine à New York

# (date, type, ticker, quantité, prix, devise, frais, taux vers EUR, écart forcé)
ORDERS = [
    (date(2026, 3, 2), "BUY", "EXA", 2, 30.0, "USD", 1.0, 0.92, 0.0),
    (date(2026, 4, 6), "BUY", "EXA", 1, 45.5, "USD", 1.0, 0.91, 0.0),
    (date(2026, 5, 4), "BUY", "EXB", 3, 20.0, "EUR", 1.0, 1.0, 0.0),
    (date(2026, 6, 1), "BUY", "EXA", 2, 25.0, "USD", 0.0, 0.88, 0.0),
    (date(2026, 7, 6), "BUY", "EXB", 1, 70.0, "EUR", 1.0, 1.0, 0.0),
    (date(2026, 8, 3), "BUY", "EXA", 1, 50.0, "USD", 0.0, 0.86, 0.0),
    (date(2026, 9, 7), "BUY", "EXA", 3, 18.0, "USD", 1.0, 0.86, 0.0),
    (date(2026, 10, 5), "SELL", "EXB", 1, 75.0, "EUR", 1.0, 1.0, 0.0),
    # ne se recoupe pas : net faux de 2 €, écarté et nommé par le module
    (date(2026, 10, 19), "BUY", "EXB", 2, 40.0, "EUR", 1.0, 1.0, 2.0),
]


class YfReplay:
    """Le vrai service, avec une série coupée pour `insufficient_sessions`."""

    def __init__(self):
        self.real = YFinanceService(cache=Cache())

    async def get_history(self, symbol, period="max", interval="1d", auto_adjust=True):
        if symbol == "KO-COURT":
            rows = await self.real.get_history("KO", period=period, interval=interval, auto_adjust=auto_adjust)
            return rows[-40:]
        return await self.real.get_history(symbol, period=period, interval=interval, auto_adjust=auto_adjust)


async def base(with_orders):
    engine = create_async_engine("sqlite+aiosqlite:///:memory:")
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    factory = async_sessionmaker(engine, expire_on_commit=False, class_=AsyncSession)
    if with_orders:
        async with factory() as s:
            for d, kind, tk, q, p, cur, fees, fx, gap in ORDERS:
                sign = -1 if kind == "BUY" else 1
                s.add(Transaction(
                    date=d, transaction_type=kind, ticker=tk, company=f"Société d'exemple {tk}",
                    quantity=q, unit_price=p, currency=cur, fees=fees,
                    net_cash_flow=round(sign * q * p - fees + gap, 2), fx_rate_to_eur=fx,
                ))
            s.add(Transaction(date=date(2026, 2, 2), transaction_type="DEPOSIT", ticker="CASH",
                              quantity=None, unit_price=None, currency="EUR", fees=0.0,
                              net_cash_flow=500.0, fx_rate_to_eur=1.0))
            await s.commit()
    return engine, factory


async def call(factory, request, **kw):
    params = dict(amount_eur=None, exchange=None, session_date=DAY, symbol=None,
                  account_currency=None, order_currency=None)
    params.update(kw)
    async with factory() as db:
        try:
            return await routes.get_order_ticket(request, db=db, **params)
        except HTTPException as exc:
            return {"_http_status": exc.status_code, "detail": exc.detail}


async def main(out_path):
    yf = YfReplay()
    req = SimpleNamespace(app=SimpleNamespace(state=SimpleNamespace(yfinance=yf)))
    req_no_yf = SimpleNamespace(app=SimpleNamespace(state=SimpleNamespace()))
    engine, f = await base(True)
    out = {
        "_provenance": (
            "route reelle get_order_ticket du back (bfc9d1e) sur une base SQLite d'exemple a symboles "
            "fictifs ; ecart lu par le vrai YFinanceService sur KO et SPY ; voir gen_order_ticket_2026_11_16.py"
        ),
        "bare": await call(f, req),
        "converted_over_limit": await call(f, req, amount_eur=150, exchange="XNYS", symbol="KO",
                                           account_currency="EUR", order_currency="USD"),
        "same_currency_lower_bound": await call(f, req, amount_eur=1000, exchange="XETR",
                                                account_currency="EUR", order_currency="EUR"),
        "london_tax": await call(f, req, amount_eur=500, exchange="XLON", account_currency="EUR",
                                 order_currency="GBP"),
        "currencies_not_declared": await call(f, req, amount_eur=300, exchange="XNAS"),
        "closed_day": await call(f, req, exchange="XNYS", session_date=date(2026, 11, 21)),
        "early_close": await call(f, req, exchange="XNYS", session_date=date(2026, 11, 27)),
        "outside_calendar": await call(f, req, exchange="XNYS", session_date=date(2028, 6, 1)),
        "exchange_refused": await call(f, req, exchange="XPAR"),
        # SPY était attendu sous le plancher de 0,20 % : mesuré au-dessus
        # (0,2379 %), donc aucune fixture ne porte `below_measurement_floor`.
        "spread_spy": await call(f, req, symbol="SPY"),
        "spread_insufficient": await call(f, req, symbol="KO-COURT"),
        "spread_unknown_symbol": await call(f, req, symbol="ZZZQEXEMPLE"),
        "spread_no_service": await call(f, req_no_yf, symbol="KO"),
    }
    await engine.dispose()
    engine, f = await base(False)
    out["empty_book"] = await call(f, req, amount_eur=150, exchange="XNYS")
    await engine.dispose()
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=2, default=str)
    c = out["converted_over_limit"]
    print("ok", c["order_fee"]["observed_fee_eur"], c["limit_exceeded"], c["spread"]["spread_estimate"],
          out["spread_spy"]["spread"]["spread_estimate"],
          out["spread_insufficient"]["spread"]["unavailable_reason"],
          out["spread_unknown_symbol"]["spread"]["unavailable_reason"],
          out["exchange_refused"], out["empty_book"]["unavailable_reason"])


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1]))
