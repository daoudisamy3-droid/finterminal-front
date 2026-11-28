"""Produit `scripts/fixtures/portfolio_fx_2026_11_28.json` du front (F30).

Copié ici pour la traçabilité ; il ne tourne PAS depuis le front. Lancé depuis
la racine de `finterminal-back` (`main` au 2026-11-28, après `#646`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

La VRAIE route `GET /portfolio/fx/eurusd` est montée dans FastAPI avec le vrai
routeur et appelée par HTTP :
- `fx` : le vrai `FXService`, réseau réel ;
- `fx_no_time` : SIMULÉ en remplaçant `get_eurusd_snapshot` par la forme du
  repli du service (un taux, `as_of: null`) ;
- `fx_silent` : SIMULÉ de même, la source muette (`rate` et `as_of` à `null`).
"""

import asyncio
import json
import os
import sys
from datetime import date

sys.path.insert(0, os.getcwd())

import httpx
from fastapi import FastAPI

from app.cache import Cache
from app.routes import portfolio as routes
from app.services.fx import FXService


class Replaced(FXService):
    def __init__(self, snapshot):
        super().__init__(cache=Cache())
        self.snapshot = snapshot

    async def get_eurusd_snapshot(self):
        return self.snapshot


async def call(fx):
    app = FastAPI()
    app.include_router(routes.router)
    app.state.fx = fx
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://exemple") as c:
        r = await c.get("/api/v1/portfolio/fx/eurusd", timeout=120)
    return {"_http_status": r.status_code, "body": r.json()}


async def main(out_path):
    today = date.today().isoformat()
    real = await call(FXService(cache=Cache()))
    out = {
        "_provenance": (
            "route reelle get_fx_eurusd du back (main au 2026-11-28, apres #646), "
            f"appelee par HTTP le {today} ; fx = vrai FXService (reseau reel), "
            "fx_no_time et fx_silent = get_eurusd_snapshot remplace ; "
            "voir gen_portfolio_fx_2026_11_28.py"
        ),
        "fx": real,
        "fx_no_time": await call(Replaced({"rate": real["body"]["rate"], "as_of": None})),
        "fx_silent": await call(Replaced({"rate": None, "as_of": None})),
    }
    with open(out_path, "w", encoding="utf-8", newline="\n") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=2)
        fh.write("\n")
    for k, v in out.items():
        if not k.startswith("_"):
            print(k, v["_http_status"], json.dumps(v["body"]))


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1]))
