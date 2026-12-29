"""Produit `scripts/fixtures/commodity_detail_2026_12_30.json` du front (F181).

Copie ici pour la tracabilite ; il ne tourne PAS depuis le front. Lance depuis
la racine de `finterminal-back` (`main` apres `#1504`, R89-3d : les neuf
contrats servis en vue quotidienne) :

    .venv/Scripts/python <ce fichier> <chemin du json>

La VRAIE route `GET /api/v1/markets/commodities/{symbol}` (`app/routes/discovery.py`)
est montee avec le VRAI routeur, le VRAI `YFinanceService` et le VRAI
`WorldBankClient` (reseau reel). `commodity_detail.build` est celui de
l'application : rien n'est ecrit a la main.

Cas REELS : BZ=F (Brent), ZW=F (ble, `price` de la reference), CL=F (WTI :
aller-retour qualifie fin d'echeance, cloture negative), NG=F (gaz : un
qualifie, deux non qualifies), GC=F (or : seances sans echange), PL=F
(platine : seances sans echange, mois manquants, aller-retour non qualifie).
Cas SIMULES, nommes dans `_provenance` :
  SANS_YAHOO        route sans client Yahoo (cuivre) : reference seule, source world_bank ;
  SANS_RIEN         route sans aucun client (mais) : source none, data null.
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
from app.services.worldbank import WorldBankClient  # noqa: E402
from app.services.yfinance_service import YFinanceService  # noqa: E402

REELS = ("BZ=F", "ZW=F", "CL=F", "NG=F", "GC=F", "PL=F")


def make_app(yf, wb):
    app = FastAPI()
    app.include_router(routes.router)
    if yf is not None:
        app.state.yfinance = yf
    if wb is not None:
        app.state.worldbank = wb
    return app


async def get(app, symbol, expected=200):
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://exemple") as c:
        r = await c.get(f"/api/v1/markets/commodities/{symbol}", timeout=300)
    assert r.status_code == expected, (symbol, r.status_code, r.text[:200])
    return r.json()


async def main(out_path):
    out = {"_provenance": (
        "route reelle /api/v1/markets/commodities/{symbol} du back (main apres #1504), vrais "
        "YFinanceService et WorldBankClient (reseau reel, 2026-12-30) ; BZ=F, ZW=F, CL=F, NG=F, "
        "GC=F et PL=F REELS ; SANS_YAHOO (route sans client Yahoo, cuivre) et SANS_RIEN (route "
        "sans aucun client, mais) SIMULES ; HORS_PANNEAU : le 422 reel. Voir "
        "gen_commodity_detail_2026_12_30.py")}
    cache = Cache()
    yf = YFinanceService(cache=cache)
    wb = WorldBankClient(cache=cache)
    app = make_app(yf, wb)
    for sym in REELS:
        out[sym] = await get(app, sym.replace("=", "%3D"))
    out["SANS_YAHOO"] = await get(make_app(None, wb), "COPPER")
    out["SANS_RIEN"] = await get(make_app(None, None), "CORN")
    out["HORS_PANNEAU"] = await get(app, "COCOA", expected=422)
    await wb.close()
    await yf.close()
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, separators=(",", ":"))
    for k in REELS:
        d = out[k]["data"]
        print(k, out[k]["source"], d.get("detail_unavailable_reason"), d.get("first_session"), d.get("as_of"),
              len((d.get("round_trips") or {}).get("events") or []),
              len((d.get("non_positive_closes") or {}).get("sessions") or []),
              len((d.get("no_trade_sessions") or {}).get("by_year") or []),
              len((d.get("monthly_returns") or {}).get("missing_months") or []))
    print("octets", os.path.getsize(out_path))


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1]))
