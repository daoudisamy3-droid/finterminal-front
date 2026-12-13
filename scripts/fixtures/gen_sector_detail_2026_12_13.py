"""Produit `scripts/fixtures/sector_detail_2026_12_13.json` du front (F128).

Copie ici pour la tracabilite ; il ne tourne PAS depuis le front. Lance depuis
la racine de `finterminal-back` (`main` apres `#1082`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

La VRAIE route `GET /api/v1/markets/sector-performance/{symbol}`
(`app/routes/discovery.py`) est montee avec le VRAI routeur et le VRAI
`YFinanceService` (reseau reel : Yahoo repond au poste). `sector_detail.build`
est celui de l'application : rien n'est ecrit a la main.

Cas REELS : XLK (depuis 1998) et XLC (depuis 2018 : le rendement glissant sur
dix ans n'existe pas encore). Cas SIMULES, nommes dans `_provenance` :
  SOURCE_MUETTE  get_history leve SourceUnavailableError ;
  SANS_YFINANCE  route sans service yfinance.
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
from app.exceptions import SourceUnavailableError  # noqa: E402
from app.routes import discovery as routes  # noqa: E402
from app.services.yfinance_service import YFinanceService  # noqa: E402


class Muet(YFinanceService):
    async def get_history(self, symbol, period="max", interval="1d", **kw):
        raise SourceUnavailableError("yfinance", "simule")


def make_app(yf):
    app = FastAPI()
    app.include_router(routes.router)
    app.state.yfinance = yf
    return app


async def get(app, symbol, expected=200):
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://exemple") as c:
        r = await c.get(f"/api/v1/markets/sector-performance/{symbol}", timeout=180)
    assert r.status_code == expected, (symbol, r.status_code, r.text[:200])
    return r.json()


async def main(out_path):
    out = {"_provenance": (
        "route reelle /api/v1/markets/sector-performance/{symbol} du back (main apres #1082), vrai "
        "YFinanceService (reseau reel, 2026-12-13) ; XLK et XLC REELS ; SOURCE_MUETTE (get_history "
        "leve) et SANS_YFINANCE (route sans service) SIMULES ; HORS_PANNEAU : le 422 reel. "
        "Voir gen_sector_detail_2026_12_13.py")}
    yf = YFinanceService(cache=Cache())
    app = make_app(yf)
    out["XLK"] = await get(app, "XLK")
    out["XLC"] = await get(app, "XLC")
    out["SOURCE_MUETTE"] = await get(make_app(Muet(cache=Cache())), "XLE")
    out["SANS_YFINANCE"] = await get(make_app(None), "XLE")
    out["HORS_PANNEAU"] = await get(app, "SPY", expected=422)
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, separators=(",", ":"))
    for k in ("XLK", "XLC"):
        d = out[k]["data"]
        print(k, d["first_session"], d["as_of"], d["drawdown"]["max_drawdown_pct"],
              {h: b["unavailable_reason"] for h, b in d["rolling_returns"].items()})
    for k in ("SOURCE_MUETTE", "SANS_YFINANCE", "HORS_PANNEAU"):
        print(k, json.dumps(out[k], ensure_ascii=True)[:200])


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1]))
