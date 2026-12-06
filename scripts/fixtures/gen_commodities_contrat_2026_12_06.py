"""Produit `scripts/fixtures/commodities_contrat_2026_12_06.json` du front (F93).

Copie ici pour la tracabilite ; il ne tourne PAS depuis le front. Lance depuis
la racine de `finterminal-back` (`main` apres `#923`, D118) :

    .venv/Scripts/python <ce fichier> <chemin du json>

- `commodities` : corps de la VRAIE route `/api/v1/markets/commodities`, montee
  avec le vrai routeur et le vrai `YFinanceService` (reseau), cache vide, sans
  TwelveData.
- `commodities_sans_contrat` : meme route, la lecture du contrat cote rendue
  vide (`_listed_contract` -> None) : le back nomme
  `futures_contract_unavailable`. Rien d'autre n'est modifie.

Sort en 3 sans rien ecrire si les bases servies ne sont pas celles attendues.
"""

import asyncio
import json
import os
import sys
from datetime import datetime, timezone

sys.path.insert(0, os.getcwd())

import httpx
from fastapi import FastAPI

from app.cache import Cache
from app.routes import markets
from app.services.yfinance_service import YFinanceService


class SansContrat(YFinanceService):
    """Le vrai service, le contrat cote ne se lit pas."""

    def _listed_contract(self, ticker, series_start):
        return None


async def call(yfinance):
    app = FastAPI()
    app.include_router(markets.router)
    app.state.cache = Cache()
    app.state.yfinance = yfinance
    app.state.twelvedata = None
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://exemple") as c:
        r = await c.get("/api/v1/markets/commodities", timeout=300)
    return {"http_status": r.status_code, "body": r.json()}


async def main(out_path):
    out = {
        "_provenance": (
            "vraie route /api/v1/markets/commodities du back (main apres #923), vrai "
            "YFinanceService (reseau), lu le "
            f"{datetime.now(timezone.utc).strftime('%Y-%m-%dT%H:%MZ')} ; "
            "commodities_sans_contrat : contrat cote rendu illisible ; voir "
            "gen_commodities_contrat_2026_12_06.py"
        ),
        "commodities": await call(YFinanceService(cache=Cache())),
        "commodities_sans_contrat": await call(SansContrat(cache=Cache())),
    }
    attendu = {
        "commodities": "listed_contract",
        "commodities_sans_contrat": "futures_contract_unavailable",
    }
    for key, basis in attendu.items():
        data = out[key]["body"]["data"]
        bases = {n: (e or {}).get("closes_basis") for n, e in data.items()}
        contrats = sum(1 for e in data.values() if (e or {}).get("futures_contract"))
        print(key, out[key]["http_status"], len(data), contrats, json.dumps(sorted(set(map(str, bases.values())))))
        if set(bases.values()) != {basis}:
            print("base inattendue : rien d'ecrit")
            sys.exit(3)
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=1)


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1]))
