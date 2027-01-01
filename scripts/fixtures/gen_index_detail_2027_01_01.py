"""Produit `scripts/fixtures/index_detail_2027_01_01.json` du front (F192).

Copie ici pour la tracabilite ; il ne tourne PAS depuis le front. Lance depuis
la racine de `finterminal-back` (`main` apres `#1578`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

La VRAIE route `GET /api/v1/markets/indices/{symbol}` (`app/routes/discovery.py`,
R89-1c) est montee avec le VRAI routeur et le VRAI `YFinanceService` (reseau
reel). `index_detail.build` est celui de l'application : rien n'est ecrit a la
main.

Cas REELS : ^GSPC (depuis 1928, le plus lourd), ^FCHI (un des six indices dont
la saisonnalite s'ecarte du hasard), ^N225 (yen, 1965).
Cas SIMULE, nomme dans `_provenance` :
  SANS_YAHOO   route sans client Yahoo (^DJI) : source none, yfinance_not_configured.
Et HORS_PANNEAU : ^VIX, la route reelle repond 422 (corps garde tel quel).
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
from app.services.yfinance_service import YFinanceService  # noqa: E402

REELS = ("^GSPC", "^FCHI", "^N225")


def make_app(yf):
    app = FastAPI()
    app.include_router(routes.router)
    if yf is not None:
        app.state.yfinance = yf
    return app


async def get(app, symbol, expected=200):
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://exemple") as c:
        r = await c.get(f"/api/v1/markets/indices/{symbol.replace('^', '%5E')}", timeout=300)
    assert r.status_code == expected, (symbol, r.status_code, r.text[:200])
    return r.json()


async def main(out_path):
    out = {"_provenance": (
        "route reelle /api/v1/markets/indices/{symbol} du back (main apres #1578), vrai "
        "YFinanceService (reseau reel, 2027-01-01) ; ^GSPC, ^FCHI et ^N225 REELS ; SANS_YAHOO "
        "(route sans client Yahoo, ^DJI) SIMULE ; HORS_PANNEAU : le 422 reel sur ^VIX. Voir "
        "gen_index_detail_2027_01_01.py")}
    yf = YFinanceService(cache=Cache())
    app = make_app(yf)
    for sym in REELS:
        out[sym] = await get(app, sym)
    out["SANS_YAHOO"] = await get(make_app(None), "^DJI")
    out["HORS_PANNEAU"] = await get(app, "^VIX", expected=422)
    await yf.close()
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, separators=(",", ":"))
    for k in REELS:
        d = out[k].get("data") or {}
        dd = d.get("drawdown") or {}
        print(k, out[k].get("source"), d.get("index_name"), d.get("first_session"), d.get("as_of"),
              d.get("sessions"), dd.get("max_drawdown_pct"), dd.get("peak_date"), dd.get("trough_date"))
    print("SANS_YAHOO", out["SANS_YAHOO"].get("source"), out["SANS_YAHOO"].get("unavailable_reason"))
    print("octets", os.path.getsize(out_path))


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1]))
