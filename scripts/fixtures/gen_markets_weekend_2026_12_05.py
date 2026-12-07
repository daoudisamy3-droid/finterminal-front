"""Produit `scripts/fixtures/markets_weekend_2026_12_05.json` du front (F76).

Copie ici pour la tracabilite ; il ne tourne PAS depuis le front. Lance depuis
la racine de `finterminal-back` (`main` apres `#886`), UN SAMEDI (sinon aucune
cotation n'est datee d'un samedi et rien n'est ecarte : le script sort en 3) :

    .venv/Scripts/python <ce fichier> <chemin du json>

- `forex` : corps de la VRAIE route `/api/v1/markets/forex`, montee avec le vrai
  routeur et le vrai `YFinanceService` (reseau), cache vide, sans TwelveData.
- `forex_sans_barre` : meme route, la lecture des barres d'une heure rendue
  vide (`_last_traded_before_weekend` -> None) : le repli sur la derniere ligne
  quotidienne de semaine. Rien d'autre n'est modifie.

`sparkline_30d` est retiree du gel (aucun controle ne la lit).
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


class SansBarre(YFinanceService):
    """Le vrai service, la requete des barres d'une heure ne rend rien."""

    @staticmethod
    def _last_traded_before_weekend(ticker, saturday):
        return None


async def call(yfinance):
    app = FastAPI()
    app.include_router(markets.router)
    app.state.cache = Cache()
    app.state.yfinance = yfinance
    app.state.twelvedata = None
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://exemple") as c:
        r = await c.get("/api/v1/markets/forex", timeout=300)
    body = r.json()
    body["data"] = {
        k: ({f: x for f, x in v.items() if f != "sparkline_30d"} if v else v)
        for k, v in body["data"].items()
    }
    return {"http_status": r.status_code, "body": body}


async def main(out_path):
    out = {
        "_provenance": (
            "vraie route /api/v1/markets/forex du back (main apres #886), vrai "
            "YFinanceService (reseau), lu le "
            f"{datetime.now(timezone.utc).strftime('%Y-%m-%dT%H:%MZ')} ; forex_sans_barre : "
            "barres d'une heure rendues vides ; voir gen_markets_weekend_2026_12_05.py"
        ),
        "forex": await call(YFinanceService(cache=Cache())),
        "forex_sans_barre": await call(SansBarre(cache=Cache())),
    }
    for key in ("forex", "forex_sans_barre"):
        data = out[key]["body"]["data"]
        ecartes = {n: e["discarded_quote"] for n, e in data.items() if e and e.get("discarded_quote")}
        print(key, out[key]["http_status"], len(data), json.dumps(ecartes))
        if not ecartes:
            print("aucune cotation ecartee : rien d'ecrit")
            sys.exit(3)
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=1)


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1]))
