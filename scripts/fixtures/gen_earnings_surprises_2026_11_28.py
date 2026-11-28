"""Produit `scripts/fixtures/earnings_surprises_2026_11_28.json` du front (F36).

Copie dans le front pour la tracabilite ; il ne tourne PAS depuis le front.
Lance depuis la racine de `finterminal-back` (`main`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

Le corps sort de la VRAIE route `GET /api/v1/ticker/{symbol}/earnings-surprises`,
montee dans FastAPI et appelee par `TestClient`, avec le vrai `YFinanceService`.
Seul `yfinance.Ticker` est REMPLACE par la relecture des premieres lignes que la
production servait le 2026-11-28 vers 14:35 UTC (lues au MCP
`ticker_earnings_surprises`). FMP absent : la jambe yfinance repond.
"""

import asyncio
import json
import os
import sys

sys.path.insert(0, os.getcwd())

import pandas as pd  # noqa: E402
from fastapi import FastAPI  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

import app.services.yfinance_service as yfs  # noqa: E402
from app.cache import Cache  # noqa: E402
from app.routes.ticker import router  # noqa: E402

# (date, EPS attendu, EPS publie, surprise %)
UPSTREAM = {
    "AIXA.DE": [
        ("2027-03-04T11:00:00-05:00", 0.36, None, None),
        ("2026-10-29T04:00:00-04:00", 0.31, 0.31, 0.16),
    ],
    "RIO.L": [
        ("2027-02-18T11:00:00-05:00", None, None, None),
        ("2016-03-02T19:00:00-05:00", 2.95, 1.87, -36.61),
    ],
    "6525.T": [
        ("2027-02-12T01:00:00-05:00", 66.76, None, None),
        ("2026-11-09T00:00:00-05:00", 63.11, 61.44, -2.64),
    ],
    "ARDX": [
        ("2027-02-18T16:00:00-05:00", 0.03, None, None),
        ("2026-11-03T16:00:00-05:00", -0.02, None, 100.0),
    ],
}


class Replay:
    def __init__(self, symbol, session=None):
        self.symbol = symbol

    def get_earnings_dates(self, limit):
        rows = UPSTREAM[self.symbol]
        return pd.DataFrame(
            {
                "EPS Estimate": [r[1] for r in rows],
                "Reported EPS": [r[2] for r in rows],
                "Surprise(%)": [r[3] for r in rows],
            },
            index=pd.DatetimeIndex(
                [pd.Timestamp(r[0]).tz_convert("America/New_York") for r in rows],
                name="Earnings Date",
            ),
        )


def main(out_path):
    yfs.yf.Ticker = Replay
    cache = Cache()
    asyncio.run(cache.connect())
    app = FastAPI()
    app.include_router(router)
    app.state.fmp = None
    app.state.edgar = None
    app.state.yfinance = yfs.YFinanceService(cache=cache)
    client = TestClient(app)
    out = {"_provenance": (
        "corps par la vraie route /api/v1/ticker/{symbol}/earnings-surprises du back (main), "
        "vrai YFinanceService dont yfinance.Ticker relit les premieres lignes servies par la "
        "production le 2026-11-28 (MCP)"
    )}
    for sym in UPSTREAM:
        resp = client.get(f"/api/v1/ticker/{sym}/earnings-surprises")
        out[sym] = {"status": resp.status_code, "body": resp.json()}
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=2)
    for sym in UPSTREAM:
        body = out[sym]["body"]
        print(sym, out[sym]["status"], body["source"], [r["Earnings Date"] for r in body["data"]])


if __name__ == "__main__":
    main(sys.argv[1])
