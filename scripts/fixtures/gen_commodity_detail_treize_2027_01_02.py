"""Produit `scripts/fixtures/commodity_detail_treize_2027_01_02.json` du front (F207).

Copie ici pour la tracabilite ; il ne tourne PAS depuis le front. Lance depuis
la racine de `finterminal-back` (`main` apres `#1621`, R164 : 22 contrats servis
par la route du detail) :

    .venv/Scripts/python <ce fichier> <chemin du json>

Les VRAIES routes sont montees avec le VRAI routeur, le VRAI `YFinanceService`,
le VRAI `WorldBankClient` et le VRAI `CftcClient` (reseau reel). Rien n'est
ecrit a la main :
  TTF=F ... HE=F    GET /api/v1/markets/commodities/{code}, les treize contrats
                    ajoutes par R164, lus par le code que l'ecran envoie ;
  cftc_CC, cftc_PA  GET /api/v1/macro/cftc/positioning/{c}/history.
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
from app.services.worldbank import WorldBankClient  # noqa: E402
from app.services.yfinance_service import YFinanceService  # noqa: E402

# Code envoye par l'ecran -> symbole servi.
TREIZE = {
    "TTF": "TTF=F", "PA": "PA=F", "ALI": "ALI=F", "ZS": "ZS=F", "ZR": "ZR=F",
    "SB": "SB=F", "KC": "KC=F", "CC": "CC=F", "CT": "CT=F", "ZL": "ZL=F",
    "LE": "LE=F", "GF": "GF=F", "HE": "HE=F",
}


async def main(out_path: str) -> None:
    cache = Cache()
    app = FastAPI()
    app.include_router(discovery.router)
    app.include_router(macro.router)
    app.state.cache = cache
    app.state.fred = None
    yf = app.state.yfinance = YFinanceService(cache=cache)
    wb = app.state.worldbank = WorldBankClient(cache=cache)
    cftc = app.state.cftc = CftcClient(cache=cache)
    out: dict = {"_provenance": __doc__}
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://exemple", timeout=300) as c:
        for code, sym in TREIZE.items():
            r = await c.get(f"/api/v1/markets/commodities/{code}")
            assert r.status_code == 200, (code, r.status_code, r.text[:200])
            body = r.json()
            assert body["data"]["symbol"] == sym, (code, body["data"].get("symbol"))
            out[code] = body
        for k in ("CC", "PA"):
            r = await c.get(f"/api/v1/macro/cftc/positioning/{k}/history")
            assert r.status_code == 200, (k, r.status_code, r.text[:200])
            out[f"cftc_{k}"] = r.json()
    await cftc.close()
    await wb.close()
    await yf.close()
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, separators=(",", ":"))
    for code in TREIZE:
        d = out[code]["data"]
        ref = d.get("reference_monthly_level") or {}
        print(code, out[code]["source"], d.get("detail_unavailable_reason"), d.get("first_session"),
              d.get("as_of"), len((d.get("round_trips") or {}).get("events") or []),
              ref.get("unavailable_reason"), len(ref.get("points") or []))
    print("octets", os.path.getsize(out_path))


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1]))
