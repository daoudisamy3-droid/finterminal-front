"""Produit `scripts/fixtures/earnings_calendar_2026_11_28.json` du front (F35).

Copie ici pour la tracabilite ; il ne tourne PAS depuis le front. Lance depuis
la racine de `finterminal-back` (`main`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

Le corps sort de la VRAIE route `GET /api/v1/ticker/{symbol}/earnings-calendar`,
montee dans FastAPI et appelee par `TestClient`, avec le vrai `FinnhubClient`.
Le poste n'a pas de cle Finnhub : seul son transport HTTP est REMPLACE par la
relecture des lignes que la production servait le 2026-11-28 vers 14:10 UTC
(lues au MCP `ticker_earnings_calendar`), remises sous les noms de Finnhub
(`epsEstimate`, `epsActual`). AIXA.DE est hors US : la route saute Finnhub.
"""

import json
import os
import sys

sys.path.insert(0, os.getcwd())

import httpx  # noqa: E402
from fastapi import FastAPI  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from app.routes.ticker import router  # noqa: E402


def row(date, symbol, eps_actual, eps_estimate, rev_actual, rev_estimate, quarter, year):
    return {"date": date, "symbol": symbol, "epsActual": eps_actual, "epsEstimate": eps_estimate,
            "revenueActual": rev_actual, "revenueEstimate": rev_estimate, "quarter": quarter, "year": year}


UPSTREAM = {
    "TTAN": [
        row("2027-03-10", "TTAN", None, 0.341, None, 300152023, 4, 2027),
        row("2026-12-03", "TTAN", None, 0.2676, None, 292232611, 3, 2027),
    ],
    "EOG": [
        row("2027-05-03", "EOG", None, 4.7397, None, 7909315696, 1, 2027),
        row("2027-02-22", "EOG", None, 5.5793, None, 8563953953, 4, 2026),
        row("2026-11-05", "EOG", 4.87, 4.4996, 8549000000, 7471150285, 3, 2026),
    ],
    "ARDX": [row("2026-11-03", "ARDX", 0, -0.0183, 127655000, 130302409, 3, 2026)],
}
SYMBOLS = ["TTAN", "EOG", "ARDX", "AIXA.DE"]


def replay(request):
    return httpx.Response(200, json={"earningsCalendar": UPSTREAM[request.url.params["symbol"]]})


def main(out_path):
    import asyncio

    from app.cache import Cache
    from app.services.finnhub import FinnhubClient

    cache = Cache()
    asyncio.run(cache.connect())
    finnhub = FinnhubClient("replay", cache)
    finnhub.client = httpx.AsyncClient(transport=httpx.MockTransport(replay))
    app = FastAPI()
    app.include_router(router)
    app.state.fmp = None
    app.state.edgar = None
    app.state.yfinance = None
    app.state.finnhub = finnhub
    client = TestClient(app)
    out = {"_provenance": (
        "corps par la vraie route /api/v1/ticker/{symbol}/earnings-calendar du back (main), "
        "vrai FinnhubClient dont le transport relit les lignes servies par la production le "
        "2026-11-28 (MCP) ; AIXA.DE : Finnhub saute (hors US), source none"
    )}
    for sym in SYMBOLS:
        resp = client.get(f"/api/v1/ticker/{sym}/earnings-calendar")
        out[sym] = {"status": resp.status_code, "body": resp.json()}
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=2)
    for sym in SYMBOLS:
        body = out[sym]["body"]
        print(sym, out[sym]["status"], body["source"], [r["date"] for r in body["data"]])


if __name__ == "__main__":
    main(sys.argv[1])
