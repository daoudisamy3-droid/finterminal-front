"""Produit `scripts/fixtures/commodity_badges_2027_01_01.json` du front (badges matières premières).

Copie ici pour la tracabilite ; il ne tourne PAS depuis le front. Lance depuis
la racine de `finterminal-back` (branche `feat/badges-matieres-premieres`, qui
ajoute les deux routes) :

    .venv/Scripts/python <ce fichier> <chemin du json>

Les VRAIES routes sont montees avec les VRAIS routeurs et les VRAIS clients
(reseau reel) :
  performance          GET /api/v1/markets/commodities-performance (vrai `YFinanceService`) ;
  cftc_GC              GET /api/v1/macro/cftc/positioning/GC/history (vrai `CftcClient`) ;
  cftc_CL              idem sur le WTI.
Cas SIMULES, nommes dans `_provenance` :
  performance_none     route sans client Yahoo : source none ;
  cftc_none            route sans client CFTC : source none ;
  cftc_422             contrat hors liste : la route reelle repond 422.
"""

import asyncio
import json
import os
import sys

sys.path.insert(0, os.getcwd())

import httpx  # noqa: E402
from fastapi import FastAPI  # noqa: E402

from app.cache import Cache  # noqa: E402
from app.routes import discovery, macro  # noqa: E402
from app.services.cftc import CftcClient  # noqa: E402
from app.services.yfinance_service import YFinanceService  # noqa: E402


async def main(out: str) -> None:
    cache = Cache()
    app = FastAPI()
    app.include_router(discovery.router)
    app.include_router(macro.router)
    app.state.cache = cache
    app.state.fred = None
    app_yf = app.state.yfinance = YFinanceService(cache=cache)
    app_cftc = app.state.cftc = CftcClient(cache=cache)
    result: dict = {"_provenance": __doc__}
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://t", timeout=300) as c:
        result["performance"] = (await c.get("/api/v1/markets/commodities-performance")).json()
        for k in ("GC", "CL"):
            result[f"cftc_{k}"] = (await c.get(f"/api/v1/macro/cftc/positioning/{k}/history")).json()
        r = await c.get("/api/v1/macro/cftc/positioning/BTC/history")
        result["cftc_422"] = {"status": r.status_code, "body": r.json()}
        app.state.yfinance = None
        result["performance_none"] = (await c.get("/api/v1/markets/commodities-performance")).json()
        app.state.cftc = None
        result["cftc_none"] = (await c.get("/api/v1/macro/cftc/positioning/GC/history")).json()
    await app_yf.close()
    await app_cftc.close()
    with open(out, "w", encoding="utf-8") as fh:
        json.dump(result, fh, ensure_ascii=False, indent=1)


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1]))
