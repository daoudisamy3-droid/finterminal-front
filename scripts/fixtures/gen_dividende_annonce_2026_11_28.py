"""Produit `scripts/fixtures/dividende_annonce_2026_11_28.json` du front (F37).

Copie dans le front pour la tracabilite ; il ne tourne PAS depuis le front.
Lance depuis la racine de `finterminal-back` (`main`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

Les corps sortent des VRAIES routes `GET /api/v1/ticker/{symbol}/calendar-dates`
et `/dividends-splits`, montees dans FastAPI et appelees par `TestClient`, avec
le vrai `YFinanceService` lu en direct depuis le poste. FMP absent : la jambe
yfinance repond. EOG a un detachement annonce, RIO.L un dernier detachement
passe, TTAN ne verse rien.
"""

import asyncio
import json
import os
import sys

sys.path.insert(0, os.getcwd())

from fastapi import FastAPI  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from app.cache import Cache  # noqa: E402
from app.routes.ticker import router  # noqa: E402
from app.exceptions import SourceUnavailableError  # noqa: E402
from app.services.yfinance_service import YFinanceService  # noqa: E402


class NoFMP:
    async def get_dividends_history(self, symbol):
        raise SourceUnavailableError("fmp", "absent du poste")

    get_splits_history = get_dividends_history


SYMBOLS = ["EOG", "RIO.L", "TTAN"]
FAMILIES = ["calendar-dates", "dividends-splits"]


def main(out_path):
    cache = Cache()
    asyncio.run(cache.connect())
    app = FastAPI()
    app.include_router(router)
    app.state.fmp = NoFMP()
    app.state.edgar = None
    app.state.yfinance = YFinanceService(cache=cache)
    client = TestClient(app)
    out = {"_provenance": (
        "corps par les vraies routes /api/v1/ticker/{symbol}/calendar-dates et "
        "/dividends-splits du back (main), vrai YFinanceService lu en direct le 2026-11-28"
    )}
    for sym in SYMBOLS:
        out[sym] = {}
        for family in FAMILIES:
            resp = client.get(f"/api/v1/ticker/{sym}/{family}")
            out[sym][family] = {"status": resp.status_code, "body": resp.json()}
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=1)
    for sym in SYMBOLS:
        cal = out[sym]["calendar-dates"]
        div = out[sym]["dividends-splits"]
        data = (cal["body"].get("data") or {})
        paid = ((div["body"].get("data") or {}).get("dividends") or {})
        print(sym, cal["status"], data.get("ex_dividend"), div["status"], div["body"].get("source"),
              len(paid), list(paid)[-1:] if paid else [])


if __name__ == "__main__":
    main(sys.argv[1])
