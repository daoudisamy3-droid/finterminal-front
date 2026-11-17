"""Produit `scripts/fixtures/splits_calendar_2026_11_17.json` du front (R57-2).

Copié ici pour la traçabilité ; il ne tourne PAS depuis le front. Lancé depuis
la racine de `finterminal-back` (`main` après `#369`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

La VRAIE route `GET /api/v1/markets/splits-calendar` (`app/routes/markets.py`)
est montée avec le VRAI routeur et le VRAI `YahooSplitsClient` (réseau réel :
Yahoo répond au poste, cookie puis `crumb`). `build_payload` et `shape_row`
sont ceux de l'application : rien n'est écrit à la main.

Cas RÉELS : un mois (31 jours, défaut) et une semaine (7 jours).
Cas SIMULÉS ou DÉRIVÉS, nommés comme tels dans `_provenance` :
  INCOMPLET       vraie route, vrai client, le total déclaré par Yahoo est
                  relevé de 5 après lecture (`complete: false`) ;
  YAHOO_MUET      vraie route, le client rend `(None, "yahoo_unreachable")` ;
  FORME_CHANGEE   vraie route, le client rend `(None, "yahoo_shape_changed")` ;
  SANS_SERVICE    vraie route, aucun client monté : `client_missing` ;
  JOURS_HORS_BORNES  vraie route, `days=6` : 422.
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


class Derived(YahooSplitsClient):
    """Le vrai client ; seuls les modes nommés plus haut sont dérivés."""

    mode = None

    def _read_sync(self, start, end):
        read, reason = super()._read_sync(start, end)
        if self.mode == "incomplet" and read is not None:
            columns, rows, total = read
            return (columns, rows, total + 5), None
        return read, reason

    async def get_splits(self, start, end):
        if self.mode == "muet":
            return None, "yahoo_unreachable"
        if self.mode == "forme":
            return None, "yahoo_shape_changed"
        return await super().get_splits(start, end)


def make_app(client):
    app = FastAPI()
    app.include_router(routes.router)
    app.state.yahoo_splits = client
    return app


async def get(app, days=None):
    transport = httpx.ASGITransport(app=app)
    params = {} if days is None else {"days": days}
    async with httpx.AsyncClient(transport=transport, base_url="http://exemple") as c:
        r = await c.get("/api/v1/markets/splits-calendar", params=params, timeout=180)
    body = r.json()
    return body if r.status_code == 200 else {"_http_status": r.status_code, **body}


async def main(out_path):
    out = {
        "_provenance": (
            "route reelle /api/v1/markets/splits-calendar du back (main apres #369), vrai "
            "YahooSplitsClient (reseau reel, 2026-11-17) ; INCOMPLET (total declare releve "
            "de 5), YAHOO_MUET et FORME_CHANGEE (client rend None) SIMULES ; SANS_SERVICE : "
            "route sans client ; JOURS_HORS_BORNES : vraie route, days=6 ; voir "
            "gen_splits_calendar_2026_11_17.py"
        )
    }
    client = Derived(cache=Cache())
    app = make_app(client)
    out["MOIS"] = await get(app)
    out["SEMAINE"] = await get(app, 7)
    client.cache = Cache()  # une lecture neuve, la mise en cache ne doit pas masquer le total relevé
    client.mode = "incomplet"
    out["INCOMPLET"] = await get(app, 14)
    client.mode = "muet"
    out["YAHOO_MUET"] = await get(app)
    client.mode = "forme"
    out["FORME_CHANGEE"] = await get(app)
    out["SANS_SERVICE"] = await get(make_app(None))
    client.mode = None
    out["JOURS_HORS_BORNES"] = await get(app, 6)
    await client.close()
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=2)
    for k, b in out.items():
        if k.startswith("_"):
            continue
        if "_http_status" in b:
            print(k, b["_http_status"])
            continue
        d = b.get("data")
        print(k, b["source"], b.get("unavailable_reason"),
              None if d is None else (d["window"], d["rows_read"], d["rows_declared"], d["complete"],
                                      d["counts"], len(d["splits"])))


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1]))
