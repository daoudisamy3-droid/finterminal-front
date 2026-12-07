"""Produit `scripts/fixtures/markets_fermeture_2026_12_06.json` du front (F91).

Copie ici pour la tracabilite ; il ne tourne PAS depuis le front. Lance depuis
la racine de `finterminal-back` (`main` apres `#915`, D115), UN DIMANCHE AVANT
17:00 A NEW YORK (22:00 UTC en hiver), pour que des cotations ecartees soient
datees de plus d'un jour de fermeture :

    .venv/Scripts/python <ce fichier> <chemin du json>

- `forex` : corps de la VRAIE route `/api/v1/markets/forex`, montee avec le vrai
  routeur et le vrai `YFinanceService` (reseau), cache vide, sans TwelveData.

Sort en 3 sans rien ecrire si les points ecartes ne portent pas au moins deux
jours differents, dont un qui n'est pas un samedi : c'est le cas que le
libelle d'avant (« datee d'un samedi ») disait faux.

`sparkline_30d` est retiree du gel (aucun controle ne la lit).
"""

import asyncio
import json
import os
import sys
from datetime import date, datetime, timezone

sys.path.insert(0, os.getcwd())

import httpx
from fastapi import FastAPI

from app.cache import Cache
from app.routes import markets
from app.services.yfinance_service import YFinanceService


async def call(yfinance):
    app = FastAPI()
    app.include_router(markets.router)
    app.state.cache = Cache()
    app.state.yfinance = yfinance
    app.state.twelvedata = None
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://exemple") as c:
        r = await c.get("/api/v1/markets/forex", timeout=300)
    body = r.json()
    body["data"] = {
        k: ({f: x for f, x in v.items() if f != "sparkline_30d"} if v else v)
        for k, v in body["data"].items()
    }
    return {"http_status": r.status_code, "body": body}


async def main(out_path):
    out = {
        "_provenance": (
            "vraie route /api/v1/markets/forex du back (main apres #915), vrai "
            "YFinanceService (reseau), lu le "
            f"{datetime.now(timezone.utc).strftime('%Y-%m-%dT%H:%MZ')} ; voir "
            "gen_markets_fermeture_2026_12_06.py"
        ),
        "forex": await call(YFinanceService(cache=Cache())),
    }
    data = out["forex"]["body"]["data"]
    ecartes = {n: e["discarded_quote"] for n, e in data.items() if e and e.get("discarded_quote")}
    print(out["forex"]["http_status"], len(data), json.dumps(ecartes))
    jours = {d["price_date"] for d in ecartes.values()}
    if len(jours) < 2 or all(date.fromisoformat(j).weekday() == 5 for j in jours):
        print("points ecartes sur un seul jour, ou tous un samedi : rien d'ecrit")
        sys.exit(3)
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=1)


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1]))
