"""Produit `scripts/fixtures/ligne_non_valorisee_2026_12_07.json` (F103).

Copié ici pour la traçabilité ; il ne tourne PAS depuis le front. Lancé depuis
la racine de `finterminal-back` (`main` après `#963`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

Les VRAIES routes `GET /portfolio/summary` et `GET /portfolio/benchmark` sont
montées avec le vrai routeur et appelées par HTTP, sur une base SQLite EN MÉMOIRE
(jamais la production) remplie d'opérations d'EXEMPLE ; cours, divisions,
dividendes et change viennent des vrais services (réseau réel). Seule la lecture
nommée par le cas est rendue muette.

Carnet : NVDA achetée avant sa division 10 pour 1 du 10/06/2024, AIXA.DE
détenue, KO achetée puis vendue. `held_*` : le même sans KO, donc sans vente.

Cas :
- `valued` : tout répond ;
- `split_plan` : les divisions de NVDA et de KO ne sont pas lues ;
- `price` : le cours de NVDA ne répond pas ;
- `fx` : le taux EUR/USD ne répond pas ;
- `held_split_plan` : sans vente, les divisions de NVDA ne sont pas lues ;
- `before_v17` : DÉRIVÉ de `price`, `valuation_unavailable_reason` retiré
  (serveur d'avant D137).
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


class Muted:
    """Le vrai service, dont les lectures nommées ne répondent pas."""

    def __init__(self, real, quotes=(), splits=()):
        self.real, self.quotes, self.splits = real, quotes, splits

    async def get_quote_snapshot(self, symbol, *args, **kwargs):
        if symbol in self.quotes:
            raise RuntimeError("cours rendu muet par le generateur")
        return await self.real.get_quote_snapshot(symbol, *args, **kwargs)

    async def get_splits(self, symbol, *args, **kwargs):
        if symbol in self.splits:
            raise RuntimeError("divisions rendues muettes par le generateur")
        return await self.real.get_splits(symbol, *args, **kwargs)

    def __getattr__(self, name):
        return getattr(self.real, name)


class MutedFx:
    """Le vrai service de change, sans le taux du moment."""

    def __init__(self, real):
        self.real = real

    async def get_eurusd_snapshot(self):
        return {"rate": None, "as_of": None}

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


def held():
    return [
        op(date(2024, 1, 2), "BUY", "NVDA", 10, 481.0, "USD", 0.91),
        op(date(2026, 3, 9), "BUY", "AIXA.DE", 3, 20.0, "EUR", 1.0),
    ]


def book():
    return held() + [
        op(date(2026, 4, 1), "BUY", "KO", 2, 75.0, "USD", 0.86),
        op(date(2026, 5, 4), "SELL", "KO", 2, 70.0, "USD", 0.85),
    ]


async def call(rows, quotes=(), splits=(), no_fx=False):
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
    app = FastAPI()
    app.include_router(routes.router)
    app.state.portfolio = PortfolioService(
        cache=cache,
        fx=MutedFx(fx) if no_fx else fx,
        yfinance=Muted(YFinanceService(cache=cache), quotes, splits),
    )

    async def _db():
        async with factory() as db:
            yield db

    app.dependency_overrides[get_db] = _db
    transport = httpx.ASGITransport(app=app)
    out = {}
    async with httpx.AsyncClient(transport=transport, base_url="http://exemple") as c:
        for name in ("summary", "benchmark"):
            r = await c.get(f"/api/v1/portfolio/{name}", timeout=300)
            out[name] = {"_http_status": r.status_code, "body": r.json()}
    # La courbe ne sert pas ici : des centaines de points par cas.
    out["benchmark"]["body"]["points"] = []
    await ecb.close()
    await engine.dispose()
    return out


async def main(out_path):
    price = await call(book(), quotes=("NVDA",))
    before = copy.deepcopy(price)
    before["summary"]["body"]["shape_version"] = "v16"
    for pos in before["summary"]["body"]["open_positions"]:
        del pos["valuation_unavailable_reason"]
    before["_derived"] = "price sans valuation_unavailable_reason"
    out = {
        "_provenance": (
            "routes reelles GET /portfolio/summary et /portfolio/benchmark du back (main apres "
            f"#963), le {date.today().isoformat()} ; base SQLite en memoire, operations d'exemple, "
            "cours, divisions et change reels ; benchmark.points vide ; voir "
            "gen_ligne_non_valorisee_2026_12_07.py"
        ),
        "valued": await call(book()),
        "split_plan": await call(book(), splits=("NVDA", "KO")),
        "price": price,
        "fx": await call(book(), no_fx=True),
        "held_split_plan": await call(held(), splits=("NVDA",)),
        "before_v17": before,
    }
    with open(out_path, "w", encoding="utf-8", newline="\n") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=2)
        fh.write("\n")
    for key, case in out.items():
        if key.startswith("_"):
            continue
        s, b = case["summary"], case["benchmark"]
        sys.stdout.write(
            json.dumps(
                {
                    "cas": key,
                    "http": [s["_http_status"], b["_http_status"]],
                    "version": s["body"]["shape_version"],
                    "ouvertes": [
                        [p["ticker"], p["quantity"], p["pru_native"], p["current_price_native"],
                         p["current_value_eur"], p.get("valuation_unavailable_reason"),
                         p["split_adjusted"], p["realized_pnl_eur"]]
                        for p in s["body"]["open_positions"]
                    ],
                    "vendues": [
                        [p["ticker"], p["realized_pnl_eur"], p["split_adjusted"]]
                        for p in s["body"]["closed_positions"]
                    ],
                    "totaux": {
                        k: s["body"]["totals"][k]
                        for k in ("current_value_eur", "realized_pnl_eur", "unpriced_lines", "xirr",
                                  "xirr_unavailable_reason")
                    },
                    "toutes": s["body"]["totals"]["all_lines"]["unavailable_reason"],
                    "indice": [b["body"].get("portfolio"), b["body"].get("delta_annualized_pt"),
                               b["body"].get("delta_value_eur"), b["body"].get("unavailable_reason")],
                }
            )
            + "\n"
        )


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1]))
