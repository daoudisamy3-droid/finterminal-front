"""Produit `scripts/fixtures/surprises_anciennes_2026_11_28.json` du front (F39).

Copie dans le front pour la tracabilite ; il ne tourne PAS depuis le front.
Lance depuis la racine de `finterminal-back` (`main`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

Le corps sort de la VRAIE route `GET /api/v1/ticker/{symbol}/earnings-surprises`,
montee dans FastAPI et appelee par `TestClient`, avec le vrai `YFinanceService`.
Seul `yfinance.Ticker` est REMPLACE par la relecture des lignes que la
production servait le 2026-11-28 vers 18:00 UTC (lues au MCP
`ticker_earnings_surprises`) : RIO et RIO.L entiers, les quatorze premieres
lignes d'EOG (le front n'en garde que douze). FMP absent : la jambe yfinance repond.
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
    "RIO": [
        ("2027-02-18T16:00:00-05:00", None, None, None),
        ("2008-08-26T02:00:00-04:00", 3.91, 4.24, 8.51),
        ("2008-04-08T20:00:00-04:00", 3.13, 0.27, -91.44),
        ("2007-09-10T20:00:00-04:00", 2.67, 0.27, -90.06),
        ("2006-09-04T20:00:00-04:00", 0.98, 0.64, -34.58),
        ("2005-02-03T00:00:00-05:00", 0.6, 0.11, -82.6),
        ("2004-07-30T06:00:00-04:00", 0.75, 0.72, -3.36),
        ("2004-02-02T00:00:00-05:00", 0.57, 0.54, -5.49),
        ("2003-07-31T02:00:00-04:00", 0.58, 0.47, -20.34),
        ("2003-01-30T08:00:00-05:00", 0.63, 0.6, -4.19),
        ("2002-07-25T02:00:00-04:00", 0.59, 0.51, -14.11),
        ("2002-01-31T06:00:00-05:00", 0.56, 0.6, 6.9),
    ],
    "RIO.L": [
        ("2027-02-18T11:00:00-05:00", None, None, None),
        ("2016-03-02T19:00:00-05:00", 2.95, 1.87, -36.61),
        ("2015-08-05T20:00:00-04:00", 2.33, 1.31, -43.78),
        ("2012-03-04T19:00:00-05:00", 1.32, 0.6, -54.55),
        ("2009-08-20T02:00:00-04:00", 1.08, 0.52, -51.85),
    ],
    "EOG": [
        ("2027-02-23T16:00:00-05:00", 5.47, None, None),
        ("2026-11-05T16:00:00-05:00", 4.45, 4.87, 9.34),
        ("2026-08-04T16:00:00-04:00", 4.97, 5.07, 2.1),
        ("2026-05-05T16:00:00-04:00", 3.21, 3.41, 6.22),
        ("2026-02-24T16:00:00-05:00", 2.2, 2.27, 3.38),
        ("2025-11-06T16:00:00-05:00", 2.45, 2.71, 10.77),
        ("2025-08-07T16:00:00-04:00", 2.2, 2.32, 5.23),
        ("2025-05-01T16:00:00-04:00", 2.77, 2.87, 3.54),
        ("2025-02-27T16:00:00-05:00", 2.57, 2.74, 6.79),
        ("2024-11-07T16:00:00-05:00", 2.77, 2.89, 4.19),
        ("2024-08-01T16:00:00-04:00", 2.95, 3.16, 7.04),
        ("2024-05-02T16:00:00-04:00", 2.7, 2.82, 4.38),
        ("2024-02-22T16:00:00-05:00", 3.11, 3.07, -1.42),
        ("2023-11-02T16:00:00-04:00", 2.99, 3.44, 15.1),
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
        "vrai YFinanceService dont yfinance.Ticker relit les lignes servies par la "
        "production le 2026-11-28 (MCP) ; EOG limite aux quatorze premieres"
    )}
    for sym in UPSTREAM:
        resp = client.get(f"/api/v1/ticker/{sym}/earnings-surprises")
        out[sym] = {"status": resp.status_code, "body": resp.json()}
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=2)
    for sym in UPSTREAM:
        body = out[sym]["body"]
        print(sym, out[sym]["status"], body["source"], len(body["data"]))


if __name__ == "__main__":
    main(sys.argv[1])
