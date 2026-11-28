"""Produit `scripts/fixtures/splits_calendar_2026_11_28.json` du front (F41).

Copié ici pour la traçabilité ; il ne tourne PAS depuis le front. Lancé depuis
la racine de `finterminal-back` (après D74, `#678` : rapport sur sept chiffres
significatifs) :

    .venv/Scripts/python <ce fichier> <chemin du json>

La VRAIE route `GET /api/v1/markets/splits-calendar` est montée avec le VRAI
routeur et le VRAI `YahooSplitsClient` (réseau réel). Un seul cas, le mois par
défaut : rien n'est écrit ni modifié à la main.
"""

import asyncio
import json
import os
import sys

sys.path.insert(0, os.getcwd())

import httpx
from fastapi import FastAPI

from app.cache import Cache
from app.routes import markets as routes
from app.services.yahoo_splits import YahooSplitsClient


async def main(out_path):
    client = YahooSplitsClient(cache=Cache())
    app = FastAPI()
    app.include_router(routes.router)
    app.state.yahoo_splits = client
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://exemple") as c:
        r = await c.get("/api/v1/markets/splits-calendar", timeout=180)
    await client.close()
    r.raise_for_status()
    body = r.json()
    out = {
        "_provenance": (
            "route reelle /api/v1/markets/splits-calendar du back (apres D74), vrai "
            "YahooSplitsClient, reseau reel ; voir gen_splits_calendar_2026_11_28.py"
        ),
        "MOIS": body,
    }
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=2)
    ratios = sorted(s["ratio"] for s in body["data"]["splits"] if s["ratio"] is not None)
    print(len(body["data"]["splits"]), body["data"]["window"], "min", ratios[:6], "max", ratios[-4:])
    for s in body["data"]["splits"]:
        if s["symbol"] in ("3676.T", "6SJA.F") or (s["ratio"] is not None and (s["ratio"] < 0.001 or s["ratio"] >= 1000)):
            print(s["symbol"], s["old_shares"], s["new_shares"], s["ratio"])


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1]))
