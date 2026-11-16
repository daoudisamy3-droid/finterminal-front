"""Produit `scripts/fixtures/ratios_amounts_2026_11_16.json` du front (R9-2).

Copié ici pour la traçabilité ; il ne tourne PAS depuis le front. Lancé depuis
la racine de `finterminal-back` (`main` après `#274`, bloc `amounts`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

La VRAIE route `get_ratios` (`app/routes/ticker.py`) est montée dans une
application FastAPI avec le VRAI routeur, le VRAI gestionnaire du 404
`out_of_coverage` d'`app.main` et le VRAI `YFinanceService`, réseau réel. Pas
de FMP ni de SEC : la production sert `/ratios` par yfinance (relu au MCP sur
NVO le 2026-11-16, `source: yfinance`).

Les titres couvrent les chemins du bloc :
- NOVO-B.CO, AIXA.DE, 6525.T : cotation et comptes dans la MÊME devise, EV servi ;
- NVO et RIO.L : cotation et comptes différents, EV `null` nommé ;
- RIO : le flottant dépasse le nombre d'actions (plc seule contre groupe) ;
- un symbole inconnu.

Un bloc est produit par la VRAIE fonction pure `info_amounts` et greffé sur le
corps NOVO-B.CO, aucun titre mesuré ne l'atteignant : `currency_unknown`
(devise des comptes absente du `.info`).
"""

import asyncio
import json
import os
import sys

sys.path.insert(0, os.getcwd())

import httpx
from fastapi import FastAPI

from app.cache import Cache
from app.exceptions import OutOfCoverageError
from app.main import out_of_coverage_handler
from app.routes import ticker as routes
from app.services.info_amounts import info_amounts
from app.services.yfinance_service import YFinanceService

SYMBOLS = ["NOVO-B.CO", "NVO", "RIO", "RIO.L", "AIXA.DE", "6525.T", "ZZZQEXEMPLE.DE"]


def make_app():
    app = FastAPI()
    app.include_router(routes.router)
    app.add_exception_handler(OutOfCoverageError, out_of_coverage_handler)
    cache = Cache()
    app.state.cache = cache
    app.state.fmp = None
    app.state.edgar = None
    app.state.yfinance = YFinanceService(cache=cache)
    return app


async def get(app, symbol):
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://exemple") as c:
        r = await c.get(f"/api/v1/ticker/{symbol}/ratios", timeout=300)
    body = r.json()
    return body if r.status_code == 200 else {"_http_status": r.status_code, **body}


async def main(out_path):
    app = make_app()
    out = {
        "_provenance": (
            "route reelle get_ratios du back (main apres #274), vrai "
            "YFinanceService, reseau reel, ni FMP ni SEC (la production sert "
            "/ratios par yfinance). currency_unknown : bloc produit par la vraie "
            "fonction info_amounts sur le .info de NOVO-B.CO prive de "
            "financialCurrency, greffe sur son corps. "
            "Voir gen_ratios_amounts_2026_11_16.py"
        )
    }
    for s in SYMBOLS:
        out[s] = await get(app, s)

    info = dict(await app.state.yfinance.get_quote_snapshot("NOVO-B.CO"))
    info.pop("financialCurrency", None)
    base = out["NOVO-B.CO"]
    out["currency_unknown:NOVO-B.CO"] = {
        **base, "data": {**base["data"], "amounts": info_amounts(info)},
    }

    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=2, default=str)
    for k, b in out.items():
        if k.startswith("_"):
            continue
        if "_http_status" in b:
            print(k, b["_http_status"], b.get("error"), b.get("detail"))
            continue
        a = (b.get("data") or {}).get("amounts") or {}
        print(k, b.get("source"), a.get("currency"), a.get("enterpriseValue"),
              a.get("ebitda"), a.get("floatShares"),
              a.get("float_exceeds_shares_outstanding"), a.get("reason"))


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1]))
