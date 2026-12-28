"""Produit `scripts/fixtures/marches_f171_4_2026_12_28.json` du front (F171-4).

Copie ici pour la tracabilite ; il ne tourne PAS depuis le front. Lance depuis
la racine de `finterminal-back` (`main` au `0e6cc09b`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

- `indices`, `commodities` : corps des VRAIES routes
  `/api/v1/markets/{indices,commodities}`, montees avec le vrai routeur et le
  vrai `YFinanceService` (reseau), cache vide, sans TwelveData.
- `indices_seance_manquante` : la meme route, le meme service, dont seul
  `_sync_fetch_market_history` est enveloppe pour `^N225` : les deux
  dernieres lignes quotidiennes sont retirees de `closes`
  AVANT la vraie `build_enriched_quote`. C'est la situation mesuree au back
  (D209, `docs/phase0/seance-manquante.md`) a l'ouverture de l'Asie, qui ne
  se produit pas a l'heure ou ce gel est lu. Deux seances manquent, donc la
  veille ne peut pas etre remise : `performance_unavailable_reason` sort.

Sort en 3 sans rien ecrire si la variante ne porte pas la raison.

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

ROUTES = ("indices", "commodities")
RETIRE = "^N225"


class SeanceManquante(YFinanceService):
    def _sync_fetch_market_history(self, yahoo_ticker):
        raw = super()._sync_fetch_market_history(yahoo_ticker)
        # Lu le 28/12 vers 21 h UTC, la ligne du jour n'est pas encore dans
        # l'historique (dernier : 25/12) : retirer les deux dernières laisse
        # 24 et 25/12 manquants entre la dernière ligne et le cours du 28.
        if raw and yahoo_ticker == RETIRE and len(raw["closes"]) > 3:
            raw["closes"] = raw["closes"][:-2]
        return raw


async def call(yfinance, route):
    app = FastAPI()
    app.include_router(markets.router)
    app.state.cache = Cache()
    app.state.yfinance = yfinance
    app.state.twelvedata = None
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://exemple") as c:
        r = await c.get(f"/api/v1/markets/{route}", timeout=300)
    body = r.json()
    body["data"] = {
        k: ({f: x for f, x in v.items() if f != "sparkline_30d"} if v else v)
        for k, v in body["data"].items()
    }
    return {"http_status": r.status_code, "body": body}


async def main(out_path):
    out = {
        "_provenance": (
            "vraies routes /api/v1/markets/{indices,commodities} du back "
            "(main au 0e6cc09b), vrai YFinanceService (reseau), lu le "
            f"{datetime.now(timezone.utc).strftime('%Y-%m-%dT%H:%MZ')} ; "
            "indices_seance_manquante : meme route, deux lignes quotidiennes "
            f"de {RETIRE} retirees avant build_enriched_quote (D209) ; voir "
            "gen_marches_f171_4_2026_12_28.py"
        ),
    }
    for route in ROUTES:
        out[route] = await call(YFinanceService(cache=Cache()), route)
        print(route, out[route]["http_status"], len(out[route]["body"]["data"]))
    out["indices_seance_manquante"] = await call(SeanceManquante(cache=Cache()), "indices")
    nikkei = out["indices_seance_manquante"]["body"]["data"].get("NIKKEI") or {}
    print("NIKKEI", nikkei.get("performance_unavailable_reason"), nikkei.get("filled_session"))
    if nikkei.get("performance_unavailable_reason") != "previous_session_missing":
        print("la variante ne porte pas la raison : rien d'ecrit")
        sys.exit(3)
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=1)


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1]))
