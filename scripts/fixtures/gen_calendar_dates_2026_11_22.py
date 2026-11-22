"""Produit `scripts/fixtures/calendar_dates_2026_11_22.json` du front (F2-d).

Copie ici pour la tracabilite ; il ne tourne PAS depuis le front. Lance depuis
la racine de `finterminal-back` (`main`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

Le corps sort de la VRAIE route `GET /api/v1/ticker/{symbol}/calendar-dates`,
montee dans FastAPI et appelee par `TestClient`, avec le vrai `YFinanceService`
du back (Yahoo est lu en direct, depuis le poste) : rien n'est ecrit a la main.
Les dates etant celles du jour de la lecture, le corps porte `as_of` ; la
fixture est donc une photo datee, pas un etat permanent.

Titres : AAPL (dates de resultats, estimations, detachement et paiement),
RIO.L (cotee en GBp, comptes en USD : la devise de publication differe de la
devise de cotation) et EOG (un portefeuille reel, dates a venir possibles).
Un symbole inconnu rend le 404 nu de la route, conserve tel quel.
"""

import json
import os
import sys

sys.path.insert(0, os.getcwd())

from fastapi import FastAPI  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from app.routes.ticker import router  # noqa: E402

SYMBOLS = ["AAPL", "RIO.L", "EOG", "ZZZZNOPE"]


def main(out_path):
    import asyncio

    from app.cache import Cache
    from app.services.yfinance_service import YFinanceService

    cache = Cache()
    asyncio.run(cache.connect())
    app = FastAPI()
    app.include_router(router)
    # La route ne lit que le service yfinance : les deux autres ne servent pas.
    app.state.fmp = None
    app.state.edgar = None
    app.state.yfinance = YFinanceService(cache=cache)
    client = TestClient(app)
    out = {"_provenance": (
        "corps par la vraie route /api/v1/ticker/{symbol}/calendar-dates du back (main), "
        "vrai YFinanceService lu en direct le 2026-11-22 ; ZZZZNOPE garde le 404 nu de la route"
    )}
    for sym in SYMBOLS:
        resp = client.get(f"/api/v1/ticker/{sym}/calendar-dates")
        out[sym] = {"status": resp.status_code, "body": resp.json()}
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=2)
    for sym in SYMBOLS:
        s = out[sym]
        d = s["body"].get("data") or {}
        print(sym, s["status"], d.get("as_of"), d.get("next_earnings_date"),
              (d.get("ex_dividend") or {}).get("date"), (d.get("dividend_payment") or {}).get("date"),
              d.get("unavailable_reason"))


if __name__ == "__main__":
    main(sys.argv[1])
