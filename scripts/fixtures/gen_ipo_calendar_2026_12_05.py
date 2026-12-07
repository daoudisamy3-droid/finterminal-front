"""Produit `scripts/fixtures/ipo_calendar_2026_12_05.json` du front (F77).

Copie ici pour la tracabilite ; il ne tourne PAS depuis le front. Lance depuis
la racine de `finterminal-back` (`main` apres `#887`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

Corps de la VRAIE route `/api/v1/markets/ipo-calendar`, montee avec le vrai
routeur et le vrai `FinnhubClient`, cache vide. Le poste n'a pas de cle
Finnhub : seul le transport HTTP du client est remplace, les quatre reponses
de la source sont SIMULEES et nommees ci-dessous. La cle passee est factice.

- `vide` : 200 `{"ipoCalendar": []}`.
- `forme_inattendue` : 200 `{"error": "..."}`, sans la liste attendue.
- `source_muette` : 500.
- `sans_client` : aucun client Finnhub sur l'application.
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
from app.services.finnhub import FinnhubClient


async def call(status=None, payload=None):
    app = FastAPI()
    app.include_router(markets.router)
    app.state.cache = Cache()
    app.state.finnhub = None
    if status is not None:
        finnhub = FinnhubClient(api_key="exemple", cache=Cache())
        finnhub.client = httpx.AsyncClient(
            transport=httpx.MockTransport(lambda _: httpx.Response(status, json=payload))
        )
        app.state.finnhub = finnhub
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://exemple") as c:
        r = await c.get("/api/v1/markets/ipo-calendar")
    return {"http_status": r.status_code, "body": r.json()}


async def main(out_path):
    out = {
        "_provenance": (
            "vraie route /api/v1/markets/ipo-calendar du back (main apres #887), vrai "
            "FinnhubClient, seul son transport HTTP remplace (reponses SIMULEES, pas de "
            "cle sur le poste), produit le "
            f"{datetime.now(timezone.utc).strftime('%Y-%m-%dT%H:%MZ')} ; "
            "voir gen_ipo_calendar_2026_12_05.py"
        ),
        "vide": await call(200, {"ipoCalendar": []}),
        "forme_inattendue": await call(200, {"error": "exemple"}),
        "source_muette": await call(500, {}),
        "sans_client": await call(),
    }
    for key, value in out.items():
        if key != "_provenance":
            print(key, value["http_status"], json.dumps(value["body"]))
    with open(out_path, "w", encoding="utf-8", newline="\n") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=1)
        fh.write("\n")


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1]))
