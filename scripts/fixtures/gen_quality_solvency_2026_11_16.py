"""Produit `scripts/fixtures/quality_solvency_2026_11_16.json` du front (R3-2).

Copié ici pour la traçabilité ; il ne tourne PAS depuis le front. Lancé depuis
la racine de `finterminal-back` (`main` après `#259`, bloc `solvency`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

La VRAIE route `get_quality_scores` (`app/routes/ticker.py`) est montée dans
une application FastAPI avec le VRAI routeur, le VRAI gestionnaire du 404
`out_of_coverage` d'`app.main`, et le VRAI `YFinanceService` (réseau réel).
Le service SEC n'est PAS câblé : le poste n'a pas de contact SEC déclaré et on
ne le déguise pas. Les cotations sont donc HORS US, servies par le chemin
yfinance que la production emprunte pour elles. Le chemin SEC (EOG) est
recoupé sur le corps de production lu par le MCP, pas figé ici.

`years=1` : la carte ne lit que le dernier exercice.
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
from app.services.yfinance_service import YFinanceService

SYMBOLS = sys.argv[2].split(",") if len(sys.argv) > 2 else [
    "AIXA.DE",   # trésorerie nette : dette nette négative, une mesure
    "6525.T",    # total de la dette courante publié
    "8306.T",    # banque, bilan non classé : sans objet
    "NEL.OL",    # dette LT non servie : poste manquant, jamais zéro
    "ITM.L",     # EBITDA <= 0 : dette / EBITDA non défini, couverture négative
    "RIO.L",     # devise des comptes différente de la cotation
    "NOVO-B.CO",  # total de la dette courante publié
    "ZZZQEXEMPLE.DE",  # symbole inconnu
]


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
        r = await c.get(f"/api/v1/ticker/{symbol}/quality", params={"years": 1}, timeout=300)
    body = r.json()
    return body if r.status_code == 200 else {"_http_status": r.status_code, **body}


async def main(out_path):
    app = make_app()
    out = {
        "_provenance": (
            "route reelle get_quality_scores du back (main apres #259), vrai YFinanceService, "
            "reseau reel, service SEC non cable (cotations hors US) ; years=1 ; "
            "voir gen_quality_solvency_2026_11_16.py"
        )
    }
    for s in SYMBOLS:
        out[s] = await get(app, s)
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=2, default=str)
    for s in SYMBOLS:
        b = out[s]
        if "_http_status" in b:
            print(s, b["_http_status"], b.get("error"), b.get("detail"))
            continue
        y = (b.get("data") or {}).get("years") or [{}]
        sol = y[0].get("solvency") or {}
        print(s, b.get("source"), y[0].get("fiscal_year"),
              {k: (sol.get(k) or {}).get("status") for k in
               ("interest_coverage", "net_debt_to_ebitda", "gross_debt_to_ebitda")},
              sol.get("current_debt_basis"), sol.get("current_debt_reason"),
              (y[0].get("roic") or {}).get("status"))


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1]))
