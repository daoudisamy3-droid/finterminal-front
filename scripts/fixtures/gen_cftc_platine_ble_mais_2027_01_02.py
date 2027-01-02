"""Produit `scripts/fixtures/cftc_platine_ble_mais_2027_01_02.json` du front (F206).

Copie ici pour la tracabilite ; il ne tourne PAS depuis le front. Lance depuis
la racine de `finterminal-back` (main a partir de R161, `#1616`, qui porte 21
contrats) :

    .venv/Scripts/python <ce fichier> <chemin du json>

Les VRAIES routes sont montees avec le VRAI routeur et le VRAI `CftcClient`
(reseau reel) :
  cftc_PL, cftc_ZW, cftc_KE, cftc_ZC   GET /api/v1/macro/cftc/positioning/{c}/history
"""

import asyncio
import json
import os
import sys

sys.path.insert(0, os.getcwd())

import httpx  # noqa: E402
from fastapi import FastAPI  # noqa: E402

from app.cache import Cache  # noqa: E402
from app.routes import macro  # noqa: E402
from app.services.cftc import CftcClient  # noqa: E402


async def main(out: str) -> None:
    cache = Cache()
    app = FastAPI()
    app.include_router(macro.router)
    app.state.cache = cache
    app.state.fred = None
    app_cftc = app.state.cftc = CftcClient(cache=cache)
    result: dict = {"_provenance": __doc__}
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://t", timeout=300) as c:
        for k in ("PL", "ZW", "KE", "ZC"):
            result[f"cftc_{k}"] = (await c.get(f"/api/v1/macro/cftc/positioning/{k}/history")).json()
    await app_cftc.close()
    with open(out, "w", encoding="utf-8") as fh:
        json.dump(result, fh, ensure_ascii=False, indent=1)


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1]))
