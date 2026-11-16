"""Produit `scripts/fixtures/portfolio_sizing_2026_11_16.json` du front.

Copié ici pour la traçabilité ; il ne tourne PAS depuis le front. Lancé depuis
la racine de `finterminal-back` (branche `fix/d15-sizing-noms-devise`, `a629245`, forme v2 ; la fixture v1 est celle de `main` `7e839a3`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

La VRAIE route `get_sizing` (`app/routes/portfolio.py`, forme v2) est montée
dans une application FastAPI avec le VRAI routeur, le VRAI gestionnaire du 404
`out_of_coverage` d'`app.main`, et les VRAIS services (`RiskService`,
`YFinanceService`, `EcbClient`) — exactement ce que compose `app.main`. La base
est un SQLite en mémoire créé par les vraies tables, rempli de transactions
d'EXEMPLE sur des titres publics — jamais le vrai portefeuille.

Les cas de contrat :
- `diverse` : six titres de six secteurs, ce que le 1/σ fait quand peu de
  plafonds mordent ;
- `special` : trois titres de technologie (le plafond de SECTEUR), une ligne
  `EXKO` cotée comme `KO` (deux lignes, un sous-jacent : le mapping d'exemple
  est ajouté au dictionnaire du back pour ce script seul), `SPY` absent
  d'`universe` (secteur inconnu, poids compté hors plafond), un symbole
  inexistant (aucune volatilité : ligne refusée) ;
- un montant sous le plancher (lignes à zéro action), un montant au-dessus ;
- portefeuille vide (404 `out_of_coverage`), montant nul (422 de validation).

Les corps de PRODUCTION lus par le MCP le 2026-11-16 sont à part
(`portfolio_sizing_prod_2026_11_16.json`).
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
from app.db.models import Base, Transaction, Universe
from app.exceptions import OutOfCoverageError
from app.main import out_of_coverage_handler
from app.routes import portfolio as routes
from app.services import ticker_mapping
from app.services.ecb import EcbClient
from app.services.risk import RiskService
from app.services.yfinance_service import YFinanceService

# Mapping d'EXEMPLE : une ligne de portefeuille cotée sous un autre symbole,
# comme `AIXA` → `AIXA.DE` dans le vrai dictionnaire.
ticker_mapping.PORTFOLIO_TICKER_TO_QUOTE["EXKO"] = "KO"

SECTORS = {
    "KO": "Consumer Staples",
    "JNJ": "Health Care",
    "XOM": "Energy",
    "MSFT": "Information Technology",
    "NVDA": "Information Technology",
    "AAPL": "Information Technology",
    "JPM": "Financials",
    "NEE": "Utilities",
    "CAT": "Industrials",
}

# (ticker, quantité, prix d'achat en USD)
DIVERSE = [("KO", 10, 60.0), ("JNJ", 4, 150.0), ("XOM", 5, 110.0),
           ("MSFT", 2, 400.0), ("JPM", 3, 200.0), ("NEE", 8, 70.0)]
SPECIAL = [("MSFT", 2, 400.0), ("NVDA", 5, 120.0), ("AAPL", 3, 200.0),
           ("KO", 6, 60.0), ("EXKO", 4, 62.0), ("CAT", 2, 300.0),
           ("SPY", 1, 550.0), ("ZZZQEXEMPLE", 3, 10.0)]


async def make_app(book):
    engine = create_async_engine("sqlite+aiosqlite:///:memory:")
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    factory = async_sessionmaker(engine, expire_on_commit=False, class_=AsyncSession)
    async with factory() as s:
        for sym, sector in SECTORS.items():
            s.add(Universe(symbol=sym, name=f"exemple {sym}", sector=sector,
                           snapshot_date=date(2026, 11, 16), snapshot_date_source="exemple"))
        for i, (tk, q, p) in enumerate(book):
            s.add(Transaction(
                date=date(2025, 1, 6 + i), transaction_type="BUY", ticker=tk,
                company=f"Société d'exemple {tk}", quantity=q, unit_price=p, currency="USD",
                fees=1.0, net_cash_flow=round(-q * p - 1.0, 2), fx_rate_to_eur=0.92,
            ))
        await s.commit()

    app = FastAPI()
    app.include_router(routes.router)
    app.add_exception_handler(OutOfCoverageError, out_of_coverage_handler)
    cache = Cache()
    app.state.cache = cache
    app.state.yfinance = YFinanceService(cache=cache)
    app.state.ecb = EcbClient(cache=cache)
    app.state.risk = RiskService(cache=cache, yfinance=app.state.yfinance, ecb=app.state.ecb)

    async def _db():
        async with factory() as db:
            yield db

    app.dependency_overrides[get_db] = _db
    return app, engine


async def get(app, **params):
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://exemple") as c:
        r = await c.get("/api/v1/portfolio/sizing", params=params, timeout=300)
    body = r.json()
    return body if r.status_code == 200 else {"_http_status": r.status_code, **body}


async def main(out_path):
    out = {
        "_provenance": (
            "route reelle get_sizing du back (branche D15 a629245, forme v2 ; la fixture v1 reste pour le repli), vrais RiskService et YFinanceService, "
            "sur une base SQLite d'exemple (titres publics, jamais le vrai portefeuille) ; "
            "voir gen_portfolio_sizing_2026_11_16.py"
        )
    }
    app, engine = await make_app(DIVERSE)
    out["diverse"] = await get(app)
    out["diverse_amount_10000"] = await get(app, amount=10000)
    await engine.dispose()

    app, engine = await make_app(SPECIAL)
    out["special"] = await get(app)
    out["special_amount_500"] = await get(app, amount=500)
    out["special_amount_zero"] = await get(app, amount=0)
    await engine.dispose()

    app, engine = await make_app([])
    out["empty_book"] = await get(app)
    await engine.dispose()

    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=2, default=str)
    d, s = out["diverse"], out["special"]
    print("ok", d["sizing"]["binding"], s["sizing"]["binding"], s["sizing"]["lines_without_sector"],
          s["sizing"]["lines_refused"], s.get("lines_sharing_a_quote_ticker"),
          out["special_amount_500"]["whole_shares"]["zero_share_lines"],
          out["empty_book"].get("_http_status"), out["special_amount_zero"].get("_http_status"))


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1]))
