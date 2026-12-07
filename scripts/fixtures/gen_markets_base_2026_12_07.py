"""Produit `scripts/fixtures/markets_base_2026_12_07.json` du front (F94).

Copie ici pour la tracabilite ; il ne tourne PAS depuis le front. Lance depuis
la racine de `finterminal-back` (`main` apres `#935`, D126), PENDANT une seance
d'Asie ou un week-end, pour qu'au moins une ligne soit servie avec une
`change_basis` autre que `previous_close` :

    .venv/Scripts/python <ce fichier> <chemin du json>

- `indices`, `commodities`, `forex` : corps des VRAIES routes
  `/api/v1/markets/{indices,commodities,forex}`, montees avec le vrai routeur
  et le vrai `YFinanceService` (reseau), cache vide, sans TwelveData.

Sort en 3 sans rien ecrire si toutes les lignes lues sont en
`previous_close` : la note de F94 n'aurait alors rien a nommer.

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

ROUTES = ("indices", "commodities", "forex")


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
            "vraies routes /api/v1/markets/{indices,commodities,forex} du back "
            "(main apres #935), vrai YFinanceService (reseau), lu le "
            f"{datetime.now(timezone.utc).strftime('%Y-%m-%dT%H:%MZ')} ; voir "
            "gen_markets_base_2026_12_07.py"
        ),
    }
    autres = []
    for route in ROUTES:
        out[route] = await call(YFinanceService(cache=Cache()), route)
        data = out[route]["body"]["data"]
        bases = {n: (e or {}).get("change_basis") for n, e in data.items()}
        print(route, out[route]["http_status"], len(data), json.dumps(bases))
        autres += [(route, n) for n, b in bases.items() if b not in (None, "previous_close")]
    if not autres:
        print("toutes les lignes en previous_close : rien d'ecrit")
        sys.exit(3)
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=1)


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1]))
