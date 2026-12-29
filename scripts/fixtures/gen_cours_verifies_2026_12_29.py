"""Produit `scripts/fixtures/cours_verifies_2026_12_29.json` (F176).

Copié ici pour la traçabilité ; il ne tourne PAS depuis le front. Lancé depuis
la racine de `finterminal-back` (`main` après `#1443`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

La VRAIE route `GET /portfolio/close-check` est montée avec le vrai routeur et
appelée par HTTP, sur une base SQLite EN MÉMOIRE (jamais la production) remplie
d'ordres d'EXEMPLE ; la référence vient du vrai `PortfolioService` sur le vrai
`YFinanceService` (réseau réel).

Le SECOND avis n'est pas TwelveData : le poste n'a pas la clé. Il est fabriqué
ICI à partir de la référence elle-même, et c'est dit dans `_provenance` :
EOG la recopie (accord), RIO la recopie avec UNE séance décalée de +25 points
de base et UNE séance retirée, AIXA.DE répond 404 (le refus mesuré au plan
gratuit le 2026-12-27). Ce qui est testé côté front est la FORME servie par
la route et ses trois raisons, pas l'accord de deux fournisseurs réels — ce
chiffre-là est le corps de production, `production`, lu au MCP le 29/12.

Cas :
- `lines` : les trois lignes ci-dessus ;
- `silent` : le même carnet, le second avis muet sur EOG (aucun statut) ;
- `unconfigured` : aucune clé, rien n'est demandé ;
- `empty` : carnet vide.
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
from app.services.portfolio_service import PortfolioService
from app.services.yfinance_service import YFinanceService

URL = "/api/v1/portfolio/close-check"
#: +25 points de base sur une séance de RIO : au-delà du seuil de 10.
SHIFT = 1.0025


class SecondFromReference:
    """Un second avis bâti sur la référence : chaque écart est posé ici."""

    api_key = "exemple-sans-valeur"

    def __init__(self, service, silent=()):
        self.service = service
        self.silent = set(silent)

    async def time_series_attempt(self, params, outputsize):
        symbol = params["symbol"]
        if params.get("mic_code"):
            return None, 404
        if symbol in self.silent:
            return None, None
        closes = await self.service._load_close_series(symbol, "6mo") or {}
        days = sorted(closes)
        values = {d: v for d, v in closes.items()}
        if symbol == "RIO" and len(days) > 12:
            values[days[-5]] = closes[days[-5]] * SHIFT
            del values[days[-10]]
        rows = [
            {"datetime": d.isoformat(), "close": f"{v:.6f}"}
            for d, v in sorted(values.items(), reverse=True)
        ]
        return {"values": rows}, None


def buy(d, ticker, isin, currency, quantity):
    return Transaction(
        date=d, transaction_type="BUY", ticker=ticker, isin=isin,
        company=f"Société d'exemple {ticker}", quantity=quantity, unit_price=50.0,
        currency=currency, fees=0.0, net_cash_flow=-50.0 * quantity,
        fx_rate_to_eur=1.0 if currency == "EUR" else 0.86,
    )


def book():
    return [
        buy(date(2026, 1, 5), "RIO", "US7672041008", "USD", 2),
        buy(date(2026, 1, 5), "EOG", "US26875P1012", "USD", 3),
        buy(date(2026, 1, 5), "AIXA.DE", "DE000A0WMPJ6", "EUR", 4),
    ]


async def call(rows, service, second):
    engine = create_async_engine("sqlite+aiosqlite:///:memory:")
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    factory = async_sessionmaker(engine, expire_on_commit=False, class_=AsyncSession)
    async with factory() as s:
        s.add_all(rows)
        await s.commit()
    app = FastAPI()
    app.include_router(routes.router)
    app.state.cache = Cache()
    app.state.portfolio = service
    app.state.twelvedata = second

    async def _db():
        async with factory() as db:
            yield db

    app.dependency_overrides[get_db] = _db
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://exemple") as c:
        r = await c.get(URL, timeout=300)
    await engine.dispose()
    return {"_http_status": r.status_code, "body": r.json()}


async def main(out_path):
    cache = Cache()
    service = PortfolioService(cache=cache, fx=None, yfinance=YFinanceService(cache=cache))
    out = {
        "_provenance": (
            "route reelle GET /portfolio/close-check du back (main apres #1443), le "
            f"{date.today().isoformat()} ; base SQLite en memoire, ordres d'exemple, "
            "reference du vrai PortfolioService (yfinance) ; SECOND AVIS FABRIQUE "
            "depuis la reference (pas de cle TwelveData sur le poste) : EOG recopiee, "
            "RIO +25 bp sur une seance et une seance retiree, AIXA.DE en 404 ; "
            "voir gen_cours_verifies_2026_12_29.py"
        ),
        "lines": await call(book(), service, SecondFromReference(service)),
        "silent": await call(book(), service, SecondFromReference(service, silent={"EOG"})),
        "unconfigured": await call(book(), service, None),
        "empty": await call([], service, SecondFromReference(service)),
    }
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=2)
        fh.write("\n")
    for key, case in out.items():
        if key.startswith("_"):
            continue
        body = case["body"]
        sys.stdout.write(ascii(
            f"{key} {case['_http_status']} checked={body.get('lines_checked')} "
            f"not={body.get('lines_not_checked')} dis={body.get('disagreements')} "
            f"unav={body.get('unavailable_reason')}"
        ) + "\n")


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1]))
