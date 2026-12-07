"""Produit `scripts/fixtures/summary_toutes_lignes_2026_12_07.json` (F98).

Copié ici pour la traçabilité ; il ne tourne PAS depuis le front. Lancé depuis
la racine de `finterminal-back` (`main` après `#949`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

La VRAIE route `GET /portfolio/summary` est montée avec le vrai routeur et
appelée par HTTP, sur une base SQLite EN MÉMOIRE (jamais la production) remplie
d'opérations d'EXEMPLE ; cours, dividendes et change viennent du vrai
`YFinanceService` et du vrai `FXService` (réseau réel).

Cas :
- `sold` : deux lignes détenues, chacune avec un dividende non saisi (RIO et
  AIXA.DE) et une ligne vendue à perte (KO) ;
- `open_only` : AIXA.DE seule, aucune vente ;
- `all_sold` : KO seule, vendue ;
- `no_valuation` : le carnet `sold`, le cours de RIO rendu muet ;
- `fx_unknown` : le carnet `sold`, l'achat de RIO sans taux de change ;
- `before_v15` : DÉRIVÉ de `sold`, le bloc `all_lines` retiré (serveur d'avant
  D131).
"""

import asyncio
import copy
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
from app.services.ecb import EcbClient
from app.services.fx import FXService
from app.services.portfolio_service import PortfolioService
from app.services.yfinance_service import YFinanceService


class SilentQuote:
    """Le vrai service, dont le cours d'un seul titre ne répond pas."""

    def __init__(self, real, symbol):
        self.real = real
        self.symbol = symbol

    async def get_quote_snapshot(self, symbol, *args, **kwargs):
        if symbol == self.symbol:
            raise RuntimeError("cours rendu muet par le generateur")
        return await self.real.get_quote_snapshot(symbol, *args, **kwargs)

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


def rio(fx=0.86):
    return op(date(2026, 7, 1), "BUY", "RIO", 2, 60.0, "USD", fx)


def aixa():
    return op(date(2026, 3, 9), "BUY", "AIXA.DE", 3, 20.0, "EUR", 1.0)


def ko():
    return [
        op(date(2026, 4, 1), "BUY", "KO", 2, 75.0, "USD", 0.86),
        op(date(2026, 5, 4), "SELL", "KO", 2, 70.0, "USD", 0.85),
    ]


async def call(rows, silent=None):
    engine = create_async_engine("sqlite+aiosqlite:///:memory:")
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    factory = async_sessionmaker(engine, expire_on_commit=False, class_=AsyncSession)
    async with factory() as s:
        s.add_all(rows)
        await s.commit()
    cache = Cache()
    ecb = EcbClient(cache=cache)
    fx = FXService(cache=cache, ecb=ecb)
    yf = YFinanceService(cache=cache)
    if silent:
        yf = SilentQuote(yf, silent)
    app = FastAPI()
    app.include_router(routes.router)
    app.state.portfolio = PortfolioService(cache=cache, fx=fx, yfinance=yf)

    async def _db():
        async with factory() as db:
            yield db

    app.dependency_overrides[get_db] = _db
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://exemple") as c:
        r = await c.get("/api/v1/portfolio/summary", timeout=300)
    await ecb.close()
    await engine.dispose()
    return {"_http_status": r.status_code, "body": r.json()}


async def main(out_path):
    sold = await call([rio(), aixa(), *ko()])
    before = copy.deepcopy(sold)
    del before["body"]["totals"]["all_lines"]
    before["body"]["shape_version"] = "v14"
    before["_derived"] = "sold sans totals.all_lines"
    out = {
        "_provenance": (
            "route reelle GET /portfolio/summary du back (main apres #949), le "
            f"{date.today().isoformat()} ; base SQLite en memoire, operations d'exemple, cours et "
            "change reels ; voir gen_summary_toutes_lignes_2026_12_07.py"
        ),
        "sold": sold,
        "open_only": await call([aixa()]),
        "all_sold": await call(ko()),
        "no_valuation": await call([rio(), aixa(), *ko()], silent="RIO"),
        "fx_unknown": await call([rio(fx=None), aixa(), *ko()]),
        "before_v15": before,
    }
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=2)
        fh.write("\n")
    for key, case in out.items():
        if not key.startswith("_"):
            block = dict(case["body"]["totals"].get("all_lines") or {})
            block.pop("note", None)
            sys.stdout.write(f"{key} {case['_http_status']} {json.dumps(block)}\n")


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1]))
