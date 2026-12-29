"""Produit `scripts/fixtures/forex_detail_2026_12_29.json` du front (F179).

Copie ici pour la tracabilite ; il ne tourne PAS depuis le front. Lance depuis
la racine de `finterminal-back` (`main` apres `#1498`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

La VRAIE route `GET /api/v1/markets/forex/{pair}` (`app/routes/discovery.py`)
est montee avec le VRAI routeur et le VRAI `EcbClient` (reseau reel : la BCE
repond au poste). `fx_detail.build` est celui de l'application : rien n'est
ecrit a la main.

Cas REELS : EURUSD (lu directement), USDCHF (croisement, sauts de 2008 et
2015), EURCHF (suites figees du plancher BNS, saut du 2015-01-15). Cas
SIMULES, nommes dans `_provenance` :
  BCE_MUETTE  get_reference_history rend None sur la jambe JPY ;
  SANS_BCE    route sans client BCE.
Et HORS_PANNEAU : la route reelle repond 422 (corps garde tel quel).
"""

import asyncio
import json
import os
import sys

sys.path.insert(0, os.getcwd())

import httpx  # noqa: E402
from fastapi import FastAPI  # noqa: E402

from app.cache import Cache  # noqa: E402
from app.routes import discovery as routes  # noqa: E402
from app.services.ecb import EcbClient  # noqa: E402


class Muette(EcbClient):
    async def get_reference_history(self, currency, *, ttl=3600):
        return None


def make_app(ecb):
    app = FastAPI()
    app.include_router(routes.router)
    app.state.ecb = ecb
    return app


async def get(app, pair, expected=200):
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://exemple") as c:
        r = await c.get(f"/api/v1/markets/forex/{pair}", timeout=180)
    assert r.status_code == expected, (pair, r.status_code, r.text[:200])
    return r.json()


async def main(out_path):
    out = {"_provenance": (
        "route reelle /api/v1/markets/forex/{pair} du back (main apres #1498), vrai EcbClient "
        "(reseau reel, 2026-12-29) ; EURUSD, USDCHF et EURCHF REELS ; BCE_MUETTE "
        "(get_reference_history rend None) et SANS_BCE (route sans client) SIMULES ; "
        "HORS_PANNEAU : le 422 reel. Voir gen_forex_detail_2026_12_29.py")}
    app = make_app(EcbClient(cache=Cache()))
    for pair in ("EURUSD", "USDCHF", "EURCHF"):
        out[pair] = await get(app, pair)
    out["BCE_MUETTE"] = await get(make_app(Muette(cache=Cache())), "USDJPY")
    out["SANS_BCE"] = await get(make_app(None), "EURUSD")
    out["HORS_PANNEAU"] = await get(app, "EURSEK", expected=422)
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, separators=(",", ":"))
    for k in ("EURUSD", "USDCHF", "EURCHF"):
        d = out[k]["data"]
        print(k, d["first_session"], d["as_of"], d["drawdown"]["max_drawdown_pct"],
              d["drawdown_inverse"]["max_drawdown_pct"], len(d["jumps"]["items"]),
              len(d["stale_runs"]["items"]), d["one_leg_dates"])
    for k in ("BCE_MUETTE", "SANS_BCE", "HORS_PANNEAU"):
        print(k, json.dumps(out[k], ensure_ascii=True)[:200])


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1]))
