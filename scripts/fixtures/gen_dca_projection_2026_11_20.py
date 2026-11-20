"""Produit `scripts/fixtures/dca_projection_2026_11_20.json` du front.

Copié ici pour la traçabilité ; il ne tourne PAS depuis le front. Lancé depuis
la racine de `finterminal-back` (`main` `67b8ae0`, R50-2 `#427`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

La VRAIE route `get_dca_projection` (`app/routes/portfolio.py`) est montée dans
une application FastAPI avec le VRAI routeur, le VRAI gestionnaire du 404
`out_of_coverage` d'`app.main`, et les VRAIS services (`RiskService`,
`YFinanceService`, `EcbClient`, réseau réel) — exactement ce que compose
`app.main`. La base est un SQLite en mémoire créé par les vraies tables, rempli
de transactions d'EXEMPLE sur des titres publics — jamais le vrai portefeuille.

Les cas de contrat :
- `sample_36` : six titres, 7 %, 500 € par mois, 36 mois (la projection à 3 ans) ;
- `sample_rate0_120` : taux nul, 200 € par mois, 120 mois (la borne haute) ;
- `sample_no_contribution` : 5 %, aucun versement, 12 mois ;
- `single_line` : une seule ligne — la série du bloc euro n'existe pas
  (`insufficient_positions`), la fourchette sort `null`, le chiffre sans aléa
  reste servi ;
- `empty_book` : portefeuille vide (404 `out_of_coverage` hérité de `/risk`) ;
- trois refus 422 : taux hors borne (phrase du module), durée et versement
  hors borne (liste de FastAPI).

Le corps de PRODUCTION lu par le MCP le 2026-11-20 est à part
(`dca_projection_prod_2026_11_20.json`).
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
from app.exceptions import OutOfCoverageError
from app.main import out_of_coverage_handler
from app.routes import portfolio as routes
from app.services.ecb import EcbClient
from app.services.risk import RiskService
from app.services.yfinance_service import YFinanceService

# (ticker, quantité, prix d'achat en USD)
DIVERSE = [("KO", 10, 60.0), ("JNJ", 4, 150.0), ("XOM", 5, 110.0),
           ("MSFT", 2, 400.0), ("JPM", 3, 200.0), ("NEE", 8, 70.0)]
SINGLE = [("KO", 10, 60.0)]


async def make_app(book):
    engine = create_async_engine("sqlite+aiosqlite:///:memory:")
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    factory = async_sessionmaker(engine, expire_on_commit=False, class_=AsyncSession)
    async with factory() as s:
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


async def get(app, params):
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://exemple") as c:
        r = await c.get("/api/v1/portfolio/dca/projection", params=params, timeout=300)
    return {"_http_status": r.status_code, "_params": params, "body": r.json()}


async def main(out_path):
    out = {
        "_provenance": (
            "route reelle get_dca_projection du back (main 67b8ae0, R50-2 #427), vrais RiskService, "
            "YFinanceService et EcbClient (reseau reel), sur une base SQLite d'exemple (titres publics, "
            "jamais le vrai portefeuille) ; voir gen_dca_projection_2026_11_20.py"
        )
    }
    app, engine = await make_app(DIVERSE)
    out["sample_36"] = await get(app, {"annual_rate_pct": 7, "monthly_contribution": 500, "months": 36})
    out["sample_rate0_120"] = await get(app, {"annual_rate_pct": 0, "monthly_contribution": 200, "months": 120})
    out["sample_no_contribution"] = await get(app, {"annual_rate_pct": 5, "monthly_contribution": 0, "months": 12})
    out["refused_rate"] = await get(app, {"annual_rate_pct": 150, "monthly_contribution": 500, "months": 36})
    out["refused_months"] = await get(app, {"annual_rate_pct": 7, "monthly_contribution": 500, "months": 121})
    out["refused_contribution"] = await get(app, {"annual_rate_pct": 7, "monthly_contribution": -10, "months": 36})
    await engine.dispose()

    app, engine = await make_app(SINGLE)
    out["single_line"] = await get(app, {"annual_rate_pct": 7, "monthly_contribution": 500, "months": 36})
    await engine.dispose()

    app, engine = await make_app([])
    out["empty_book"] = await get(app, {"annual_rate_pct": 7, "monthly_contribution": 500, "months": 36})
    await engine.dispose()

    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=2, default=str)
    for k, v in out.items():
        if k.startswith("_"):
            continue
        b = v["body"]
        print(k, v["_http_status"], (b.get("replay") or {}).get("p50_eur") if isinstance(b, dict) else None,
              b.get("unavailable_reason") if isinstance(b, dict) else None,
              b.get("error") if isinstance(b, dict) else None)


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1]))
