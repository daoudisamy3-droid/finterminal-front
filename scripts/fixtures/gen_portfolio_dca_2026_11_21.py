"""Produit `scripts/fixtures/portfolio_dca_2026_11_21.json` du front (F2-c).

Copié ici pour la traçabilité ; il ne tourne PAS depuis le front. Lancé depuis
la racine de `finterminal-back` (`main` au 2026-11-21) :

    .venv/Scripts/python <ce fichier> <chemin du json>

Les TROIS vraies routes de Portefeuille › DCA — `GET /portfolio/dca`,
`PUT /portfolio/dca/target` et `GET /portfolio/dividends/calendar` — sont
montées dans une application FastAPI avec le VRAI routeur et appelées par HTTP
(validation de FastAPI et de pydantic comprise, donc les 422 sont les vrais).
La base est un SQLite en mémoire créé par les vraies tables, rempli de
transactions d'EXEMPLE — jamais le vrai portefeuille. Le mois en cours est
celui du jour du lancement (la route lit l'horloge UTC) : 2026-11.

DCA, cas de contrat :
- `dca_target` : versements de mai à octobre (euro et dollar), cible posée par
  le vrai PUT (150 à 300 €) — un mois dans l'objectif, un au-dessus, un
  en dessous, un sans versement, le mois en cours ; trois achats AVANT le
  premier dépôt (`incomplete_before_first_deposit`) ;
- `dca_single_bound` : même registre, cible à une seule borne (150 €, sans plafond) ;
- `dca_no_target` : même registre, aucune cible (`no_target_set`, statuts `null`) ;
- `dca_fx_unknown` : un versement en dollar SANS taux (`fx_unknown`, versé `null`) ;
- `dca_no_deposit` : des achats seuls (`no_deposit_recorded`) ;
- `put_ok` et quatre refus 422 du PUT (minimum nul, plafond nul, plafond sous le
  minimum : messages du modèle ; minimum absent : liste de FastAPI).

Calendrier des dividendes, vrai `YFinanceService` (réseau réel) sur des titres
publics, dont deux lignes qui partagent une cotation (`AIXA` et `AIXA.DE`) :
- `calendar` : sept lignes ouvertes ;
- `calendar_silent` : la même, la source rendue muette sur `KO` seul (un
  enveloppeur lève pour ce symbole) — `source_unavailable` sur cette ligne ;
- `calendar_empty` : aucune ligne ouverte (`items: []`, 200).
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
from app.services.yfinance_service import YFinanceService

# Achats AVANT le premier dépôt : le registre des versements est incomplet.
EARLY_BUYS = [
    (date(2026, 3, 9), "EXA", 2, 30.0, "EUR", 1.0),
    (date(2026, 4, 6), "EXA", 1, 32.5, "EUR", 1.0),
    (date(2026, 4, 20), "EXB", 1, 40.0, "USD", 0.92),
]
# (date, montant natif, devise, taux vers EUR) — mai dans l'objectif, juin
# au-dessus, juillet sans versement, août en dessous (trois versements, deux
# devises), septembre dans l'objectif, octobre au-dessus, novembre en cours.
DEPOSITS = [
    (date(2026, 5, 7), 200.0, "EUR", 1.0),
    (date(2026, 6, 3), 250.0, "EUR", 1.0),
    (date(2026, 6, 24), 100.0, "EUR", 1.0),
    (date(2026, 8, 5), 40.0, "EUR", 1.0),
    (date(2026, 8, 12), 50.0, "USD", 0.8662),
    (date(2026, 8, 26), 30.0, "USD", 0.8671),
    (date(2026, 9, 4), 150.0, "EUR", 1.0),
    (date(2026, 10, 2), 320.0, "EUR", 1.0),
    (date(2026, 11, 3), 60.0, "EUR", 1.0),
]
FX_UNKNOWN = [(date(2026, 9, 18), 80.0, "USD", None)]

# Lignes ouvertes pour le calendrier : titres publics. `AIXA` est coté
# `AIXA.DE` (mapping du back) : deux lignes, une cotation.
CALENDAR_BOOK = [
    ("EOG", "USD"), ("RIO", "USD"), ("KO", "USD"), ("JNJ", "USD"),
    ("TMDX", "USD"), ("AIXA", "EUR"), ("AIXA.DE", "EUR"),
]


class SilentOn:
    """Le vrai service, muet sur un symbole : la route doit le nommer."""

    def __init__(self, real, silent_symbol):
        self.real = real
        self.silent_symbol = silent_symbol

    async def get_calendar(self, symbol):
        if symbol == self.silent_symbol:
            raise RuntimeError("source rendue muette par le generateur")
        return await self.real.get_calendar(symbol)

    def __getattr__(self, name):
        return getattr(self.real, name)


def _tx(d, kind, ticker, *, q=None, p=None, cur="EUR", fx=1.0, ncf=None):
    return Transaction(
        date=d, transaction_type=kind, ticker=ticker,
        company=f"Société d'exemple {ticker}", quantity=q, unit_price=p,
        currency=cur, fees=0.0 if kind == "DEPOSIT" else 1.0,
        net_cash_flow=ncf, fx_rate_to_eur=fx,
    )


async def make_app(rows, yfinance=None):
    engine = create_async_engine("sqlite+aiosqlite:///:memory:")
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    factory = async_sessionmaker(engine, expire_on_commit=False, class_=AsyncSession)
    async with factory() as s:
        for row in rows:
            s.add(row)
        await s.commit()

    app = FastAPI()
    app.include_router(routes.router)
    app.state.cache = Cache()
    app.state.yfinance = yfinance

    async def _db():
        async with factory() as db:
            yield db

    app.dependency_overrides[get_db] = _db
    return app, engine


async def call(app, method, path, body=None):
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://exemple") as c:
        r = await c.request(method, path, json=body, timeout=300)
    out = {"_http_status": r.status_code, "body": r.json()}
    if body is not None:
        out["_body_sent"] = body
    return out


def dca_rows(extra=()):
    rows = [_tx(d, "BUY", tk, q=q, p=p, cur=cur, fx=fx, ncf=round(-q * p - 1.0, 2))
            for d, tk, q, p, cur, fx in EARLY_BUYS]
    rows += [_tx(d, "DEPOSIT", "CASH", cur=cur, fx=fx, ncf=amount)
             for d, amount, cur, fx in (*DEPOSITS, *extra)]
    return rows


async def main(out_path):
    today = date.today().isoformat()
    out = {
        "_provenance": (
            "routes reelles get_dca, put_dca_target et get_dividends_calendar du back (main au "
            f"2026-11-21), appelees par HTTP sur une base SQLite d'exemple, le {today} ; calendrier "
            "lu par le vrai YFinanceService (reseau reel) ; voir gen_portfolio_dca_2026_11_21.py"
        ),
        "_today": today,
    }
    D = "/api/v1/portfolio/dca"

    app, engine = await make_app(dca_rows())
    out["dca_no_target"] = await call(app, "GET", D)
    out["put_ok"] = await call(app, "PUT", f"{D}/target", {"min_eur": 150, "max_eur": 300})
    out["dca_target"] = await call(app, "GET", D)
    out["put_min_zero"] = await call(app, "PUT", f"{D}/target", {"min_eur": 0, "max_eur": None})
    out["put_max_zero"] = await call(app, "PUT", f"{D}/target", {"min_eur": 150, "max_eur": 0})
    out["put_max_below_min"] = await call(app, "PUT", f"{D}/target", {"min_eur": 200, "max_eur": 100})
    out["put_missing_min"] = await call(app, "PUT", f"{D}/target", {"max_eur": 300})
    out["put_single_bound"] = await call(app, "PUT", f"{D}/target", {"min_eur": 150, "max_eur": None})
    out["dca_single_bound"] = await call(app, "GET", D)
    await engine.dispose()

    app, engine = await make_app(dca_rows(FX_UNKNOWN))
    await call(app, "PUT", f"{D}/target", {"min_eur": 150, "max_eur": 300})
    out["dca_fx_unknown"] = await call(app, "GET", D)
    await engine.dispose()

    app, engine = await make_app([_tx(d, "BUY", tk, q=q, p=p, cur=cur, fx=fx, ncf=round(-q * p - 1.0, 2))
                                  for d, tk, q, p, cur, fx in EARLY_BUYS])
    out["dca_no_deposit"] = await call(app, "GET", D)
    await engine.dispose()

    real = YFinanceService(cache=Cache())
    book = [_tx(date(2025, 6, 2), "BUY", tk, q=2, p=50.0, cur=cur, fx=0.9 if cur == "USD" else 1.0,
                ncf=-101.0) for tk, cur in CALENDAR_BOOK]
    C = "/api/v1/portfolio/dividends/calendar"
    app, engine = await make_app(book, yfinance=real)
    out["calendar"] = await call(app, "GET", C)
    await engine.dispose()
    book = [_tx(date(2025, 6, 2), "BUY", tk, q=2, p=50.0, cur=cur, fx=0.9 if cur == "USD" else 1.0,
                ncf=-101.0) for tk, cur in CALENDAR_BOOK]
    app, engine = await make_app(book, yfinance=SilentOn(real, "KO"))
    out["calendar_silent"] = await call(app, "GET", C)
    await engine.dispose()
    app, engine = await make_app([], yfinance=real)
    out["calendar_empty"] = await call(app, "GET", C)
    await engine.dispose()

    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=2, default=str)
    for k, v in out.items():
        if k.startswith("_"):
            continue
        b = v["body"]
        extra = ""
        if isinstance(b, dict) and "months" in b:
            extra = [(m["month"], m["deposited_eur"], m["status"]) for m in b["months"]]
        elif isinstance(b, dict) and "items" in b:
            extra = [(i["ticker"], i["status"], i["ex_dividend"]["date"], i["dividend_payment"]["date"],
                      i["unavailable_reason"]) for i in b["items"]]
        print(k, v["_http_status"], b.get("unavailable_reason") if isinstance(b, dict) else None, extra)


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1]))
