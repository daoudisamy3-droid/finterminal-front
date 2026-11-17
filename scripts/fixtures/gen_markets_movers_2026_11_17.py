"""Produit `scripts/fixtures/markets_movers_2026_11_17.json` du front (R56-2).

Copié ici pour la traçabilité ; il ne tourne PAS depuis le front. Lancé depuis
la racine de `finterminal-back` (`main` après `#367`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

La VRAIE route `GET /api/v1/markets/movers` (`app/routes/discovery.py`) est
montée avec le VRAI routeur et le VRAI `YahooDiscoveryService` (réseau réel :
Yahoo répond au poste). `shape_movers` et `SCREEN_FILTERS` sont ceux de
l'application : rien n'est écrit à la main.

Cas RÉELS : les quatre écrans, 25 lignes chacun.
Cas SIMULÉS ou DÉRIVÉS, nommés comme tels dans `_provenance` :
  ECRAN_VIDE      vraie route, le service rend l'écran sans ligne (hors
                  séance, jamais observé ce soir-là) ;
  YAHOO_MUET      vraie route, le service rend `None` : `yahoo_screen_unreachable` ;
  SANS_SERVICE    vraie route, aucun service monté : `service_not_configured` ;
  ECRAN_INCONNU   vraie route, `screen=undervalued_growth_stocks` : 422.
"""

import asyncio
import json
import os
import sys

sys.path.insert(0, os.getcwd())

import httpx
from fastapi import FastAPI

from app.cache import Cache
from app.routes import discovery as routes
from app.services.yahoo_discovery import SCREEN_FILTERS, YahooDiscoveryService

SCREENS = ["day_gainers", "day_losers", "most_actives", "most_shorted_stocks"]


class Derived(YahooDiscoveryService):
    """Le vrai service ; seuls les modes nommés plus haut sont dérivés."""

    mode = None

    async def get_movers(self, screen, count=25):
        if self.mode == "vide":
            return {"screen": screen, "filters": SCREEN_FILTERS.get(screen, {}),
                    "matches_total": 0, "quotes": []}
        if self.mode == "muet":
            return None
        return await super().get_movers(screen, count=count)


def make_app(service):
    app = FastAPI()
    app.include_router(routes.router)
    app.state.yahoo_discovery = service
    return app


async def get(app, screen, limit=25):
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://exemple") as c:
        r = await c.get("/api/v1/markets/movers", params={"screen": screen, "limit": limit}, timeout=120)
    body = r.json()
    return body if r.status_code == 200 else {"_http_status": r.status_code, **body}


async def main(out_path):
    out = {
        "_provenance": (
            "route reelle /api/v1/markets/movers du back (main apres #367), vrai "
            "YahooDiscoveryService (reseau reel, 2026-11-17) ; ECRAN_VIDE (ecran sans ligne) "
            "et YAHOO_MUET (service rend None) SIMULES ; SANS_SERVICE : route sans service ; "
            "ECRAN_INCONNU : vraie route, ecran hors liste ; voir gen_markets_movers_2026_11_17.py"
        )
    }
    svc = Derived(cache=Cache())
    app = make_app(svc)
    for s in SCREENS:
        out[s] = await get(app, s)
    svc.mode = "vide"
    out["ECRAN_VIDE"] = await get(app, "day_gainers")
    svc.mode = "muet"
    out["YAHOO_MUET"] = await get(app, "day_losers")
    out["SANS_SERVICE"] = await get(make_app(None), "most_actives")
    svc.mode = None
    out["ECRAN_INCONNU"] = await get(app, "undervalued_growth_stocks")
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=2)
    for k, b in out.items():
        if k.startswith("_"):
            continue
        if "_http_status" in b:
            print(k, b["_http_status"])
            continue
        d = b.get("data")
        print(k, b["source"], b.get("unavailable_reason"),
              None if d is None else (d["matches_total"], len(d["quotes"]),
                                      [q["symbol"] for q in d["quotes"][:3]]))


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1]))
