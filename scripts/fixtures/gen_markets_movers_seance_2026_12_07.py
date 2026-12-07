"""Produit `scripts/fixtures/markets_movers_seance_2026_12_07.json` du front (F97).

Copié ici pour la traçabilité ; il ne tourne PAS depuis le front. Lancé depuis
la racine de `finterminal-back` (`main` après `#946`, D130) :

    .venv/Scripts/python <ce fichier> <chemin du json>

La VRAIE route `GET /api/v1/markets/movers` (`app/routes/discovery.py`) est
montée avec le VRAI routeur et le VRAI `YahooDiscoveryService` (réseau réel :
Yahoo répond au poste). `shape_movers`, `movers_sessions` et `SCREEN_FILTERS`
sont ceux de l'application : rien n'est écrit à la main.

Cas RÉELS : les quatre écrans, 25 lignes chacun.
Cas DÉRIVÉS, nommés comme tels dans `_provenance` (le service rend une réponse
réelle, puis le mode nommé la modifie AVANT la route, qui la sert telle quelle) :
  DEUX_SEANCES    `day_gainers` réel, les 10 premières lignes datées du jour
                  de lecture (le mélange veille / jour des minutes qui suivent
                  14:30 UTC n'est pas lisible à l'heure de cette lecture) ;
                  `sessions` recalculé par le VRAI `movers_sessions` ;
  SANS_DATE       `day_losers` réel, les 3 premières lignes sans heure de la
                  source (`source_time_missing`), comptes recalculés ;
  AVANT_D130      `most_actives` réel, les clés de D130 retirées : la forme
                  qu'un serveur d'avant `#946` servait.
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
from app.services.yahoo_discovery import YahooDiscoveryService, movers_sessions

SCREENS = ["day_gainers", "day_losers", "most_actives", "most_shorted_stocks"]
D130_KEYS = ("read_at", "sessions", "rows_without_session_date")
D130_ROW_KEYS = ("quoted_at", "market_state", "session_date", "session_date_missing_reason")


def recount(data):
    data["sessions"] = movers_sessions(data["quotes"])
    data["rows_without_session_date"] = sum(1 for r in data["quotes"] if not r["session_date"])
    return data


class Derived(YahooDiscoveryService):
    """Le vrai service ; seuls les modes nommés plus haut sont dérivés."""

    mode = None
    today = None

    async def get_movers(self, screen, count=25):
        data = await super().get_movers(screen, count=count)
        if data is None or self.mode is None:
            return data
        data = json.loads(json.dumps(data))
        if self.mode == "deux_seances":
            for r in data["quotes"][:10]:
                r["session_date"] = self.today
            return recount(data)
        if self.mode == "sans_date":
            for r in data["quotes"][:3]:
                r["quoted_at"] = None
                r["session_date"] = None
                r["session_date_missing_reason"] = "source_time_missing"
            return recount(data)
        if self.mode == "avant_d130":
            for k in D130_KEYS:
                data.pop(k, None)
            for r in data["quotes"]:
                for k in D130_ROW_KEYS:
                    r.pop(k, None)
            return data
        raise ValueError(self.mode)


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
            "route reelle /api/v1/markets/movers du back (main apres #946, D130), vrai "
            "YahooDiscoveryService (reseau reel, 2026-12-07) ; DEUX_SEANCES (10 lignes datees "
            "du jour de lecture), SANS_DATE (3 lignes sans heure de la source) et AVANT_D130 "
            "(cles de D130 retirees) DERIVES de reponses reelles ; voir "
            "gen_markets_movers_seance_2026_12_07.py"
        )
    }
    svc = Derived(cache=Cache())
    app = make_app(svc)
    for s in SCREENS:
        out[s] = await get(app, s)
    svc.today = out["day_gainers"]["data"]["read_at"][:10]
    svc.mode = "deux_seances"
    out["DEUX_SEANCES"] = await get(app, "day_gainers")
    svc.mode = "sans_date"
    out["SANS_DATE"] = await get(app, "day_losers")
    svc.mode = "avant_d130"
    out["AVANT_D130"] = await get(app, "most_actives")
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=2)
    for k, b in out.items():
        if k.startswith("_"):
            continue
        d = b.get("data")
        print(k, b["source"], None if d is None else (
            d["matches_total"], len(d["quotes"]), d.get("read_at"), d.get("sessions"),
            d.get("rows_without_session_date"),
            sorted({str(q.get("market_state")) for q in d["quotes"]})))


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1]))
