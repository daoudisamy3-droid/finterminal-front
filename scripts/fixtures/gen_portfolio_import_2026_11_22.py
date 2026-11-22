"""Produit `scripts/fixtures/portfolio_import_2026_11_22.json` du front (F2-g).

Copié ici pour la traçabilité ; il ne tourne PAS depuis le front. Lancé depuis
la racine de `finterminal-back` (`main` au 2026-11-22) :

    .venv/Scripts/python <ce fichier> <chemin du json>

La VRAIE route `POST /portfolio/import` est montée dans une application FastAPI
avec le VRAI routeur et appelée par HTTP en multipart, sur une base SQLite EN
MÉMOIRE — jamais la base de production : c'est la seule route du dépôt qui
puisse vider `transactions`. Les classeurs sont construits ici par openpyxl,
transactions d'EXEMPLE sur des titres publics ; le taux d'une ligne en USD est lu
par le vrai `FXService` (réseau réel).

Cas, chacun sur une base neuve :
- `success` : base vide, trois lignes lisibles (deux EUR, une USD) ;
- `partial` : base vide, deux lignes lisibles et un sens inconnu ;
- `unreadable` : base vide, en-têtes d'un autre courtier → 200, `imported: 0`
  et `errors` rempli (rien n'a été purgé : il n'y avait rien) ;
- `empty_sheet` : base vide, feuille aux bons en-têtes sans ligne → 200,
  `imported: 0`, `errors: []` ;
- `no_sheet` : feuille nommée autrement → 200, `imported: 0`, une erreur ;
- `already_filled` : deux lignes présentes, `replace=false` → `warning` ;
- `replaced` : deux lignes présentes, `replace=true`, fichier lisible → les
  deux lignes écrasées rendues dans `replaced` ;
- `aborted` : deux lignes présentes, `replace=true`, en-têtes illisibles →
  400 `import_aborted`, purge annulée ; `after_aborted` relit la base ensuite
  (`GET /transactions`) pour prouver qu'elle est intacte ;
- `no_file` : aucun fichier → 422 de FastAPI.
"""

import asyncio
import io
import json
import os
import sys
from datetime import date

sys.path.insert(0, os.getcwd())

import httpx
from fastapi import FastAPI
from openpyxl import Workbook
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.cache import Cache
from app.db.database import get_db
from app.db.models import Base, Transaction
from app.routes import portfolio as routes
from app.services.fx import FXService

HEADERS = ["Date", "Sens", "Ticker", "Entreprise", "Quantité", "Prix unitaire", "Devise", "Frais", "Flux net (cash)"]
GOOD = [
    ["02/06/2025", "Achat", "AIXA.DE", "Société d'exemple A", 10, 12.5, "EUR", 1, -126],
    ["03/06/2025", "Achat", "EOG", "Société d'exemple B", 2, 120, "USD", 1, -241],
    ["15/07/2025", "Dividende", "AIXA.DE", "Société d'exemple A", None, None, "EUR", 0, 3.2],
]
OTHER_BROKER = ["Trade date", "Side", "Symbol", "Qty", "Price"]


def workbook(sheet, headers, rows):
    wb = Workbook()
    ws = wb.active
    ws.title = sheet
    ws.append(headers)
    for r in rows:
        ws.append(r)
    buf = io.BytesIO()
    wb.save(buf)
    return buf.getvalue()


def existing_rows():
    return [
        Transaction(
            date=date(2025, 1, 6), transaction_type="BUY", ticker=tk,
            company=f"Société d'exemple {tk}", quantity=3, unit_price=40.0,
            currency="EUR", fees=1.0, net_cash_flow=-121.0, fx_rate_to_eur=1.0,
        )
        for tk in ("RIO", "TMDX")
    ]


async def make_app(rows):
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
    app.state.fx = FXService(cache=Cache())

    async def _db():
        async with factory() as db:
            yield db

    app.dependency_overrides[get_db] = _db
    return app, engine


async def post(app, content, *, replace=None):
    url = "/api/v1/portfolio/import" + ("" if replace is None else f"?replace={str(replace).lower()}")
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://exemple") as c:
        files = None if content is None else {"file": ("exemple.xlsx", content)}
        r = await c.post(url, files=files, timeout=300)
    return {"_http_status": r.status_code, "body": r.json()}


async def get(app, path):
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://exemple") as c:
        r = await c.get(path, timeout=300)
    return {"_http_status": r.status_code, "body": r.json()}


async def case(rows, content, *, replace=None, then=None):
    app, engine = await make_app(rows)
    out = await post(app, content, replace=replace)
    after = await get(app, then) if then else None
    await engine.dispose()
    return out, after


async def main(out_path):
    today = date.today().isoformat()
    out = {
        "_provenance": (
            "route reelle import_excel du back (main au 2026-11-22), appelee par HTTP "
            f"en multipart le {today} ; base SQLite d'exemple en memoire, classeurs "
            "construits par openpyxl ; vrai FXService (reseau reel) ; voir "
            "gen_portfolio_import_2026_11_22.py"
        ),
        "_today": today,
    }
    good = workbook("Transactions", HEADERS, GOOD)
    bad = workbook("Transactions", OTHER_BROKER, [["2025-06-02", "BUY", "EOG", 2, 120]] * 3)

    out["success"], _ = await case([], good)
    out["partial"], _ = await case(
        [], workbook("Transactions", HEADERS, GOOD[:2] + [["04/06/2025", "Transfert", "EOG", "Société d'exemple B", 1, 1, "USD", 0, 0]])
    )
    out["unreadable"], _ = await case([], bad)
    out["empty_sheet"], _ = await case([], workbook("Transactions", HEADERS, []))
    out["no_sheet"], _ = await case([], workbook("Feuil1", HEADERS, GOOD))
    out["already_filled"], _ = await case(existing_rows(), good, replace=False)
    out["replaced"], _ = await case(existing_rows(), good, replace=True)
    out["aborted"], out["after_aborted"] = await case(
        existing_rows(), bad, replace=True, then="/api/v1/portfolio/transactions"
    )
    out["no_file"], _ = await case([], None)

    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=2, default=str)
    for k, v in out.items():
        if k.startswith("_"):
            continue
        print(k, v["_http_status"], json.dumps(v["body"], ensure_ascii=True)[:200])


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1]))
