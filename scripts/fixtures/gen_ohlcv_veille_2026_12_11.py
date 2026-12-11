"""Produit `scripts/fixtures/ohlcv_veille_2026_12_11.json` du front (F109).

Copié ici pour la traçabilité ; il ne tourne PAS depuis le front. Lancé depuis
la racine de `finterminal-back` (`main` après `#1002`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

La VRAIE route `GET /api/v1/ticker/{s}/ohlcv`, le vrai routeur et le vrai
`YFinanceService`. La source est REJOUÉE depuis le gel de D147-0
(`docs/phase0/veille-sans-cours.json`) : les lignes et la cotation lues chez
Yahoo le 2026-12-11 à 06:08 UTC, avant l'ouverture européenne, et l'horloge est
remise à cet instant. Deux écarts au gel, nommés :

- sur un titre européen, la ligne sans clôture perd ses quatre prix, forme de la
  série ajustée que la route sert (mesuré en D147-0) ; les séances d'avant
  gardent leurs prix cotés ;
- la garde d'historique amputé (D134) est coupée : le gel n'a que quatre lignes.

Cas : `rempli` (AIXA.DE), `stockholm` (INVE-B.ST, cotation d'avant la cloche),
`temoin` (RIO, New York), `illisible` (AIXA.DE, la lecture de la cotation lève).
"""

import asyncio
import json
import os
import sys
from datetime import datetime, timezone

sys.path.insert(0, os.getcwd())

import httpx
import pandas as pd
from fastapi import FastAPI

from app.cache import Cache
from app.routes import ticker as routes
from app.services import yfinance_service
from app.services.yfinance_service import YFinanceService

FREEZE = "docs/phase0/veille-sans-cours.json"
CURRENCY = {"AIXA.DE": "EUR", "INVE-B.ST": "SEK", "RIO": "USD"}
CASES = {
    "rempli": ("AIXA.DE", True),
    "stockholm": ("INVE-B.ST", True),
    "temoin": ("RIO", True),
    "illisible": ("AIXA.DE", False),
}


def first_read(symbol):
    with open(FREEZE, encoding="utf-8") as fh:
        reads = json.load(fh)["reads"]
    return next(r for r in reads if r["symbol"] == symbol)


def frame(read):
    rows = read["rows"]
    values = {k.capitalize(): [r[k] for r in rows] for k in ("open", "high", "low", "close", "volume")}
    if values["Close"][-1] is None:
        for key in ("Open", "High", "Low"):
            values[key][-1] = None
    index = pd.DatetimeIndex([r["date"] for r in rows], name="Date").tz_localize(read["tz"])
    return pd.DataFrame(values, index=index, dtype=float)


def ticker_of(read, readable):
    quote = read["quote"]

    class Ticker:
        history_metadata = {"currency": CURRENCY[read["symbol"]]}

        def __init__(self, *args, **kwargs):
            pass

        def history(self, *args, **kwargs):
            return frame(read)

        @property
        def info(self):
            if not readable:
                raise RuntimeError("cotation illisible (simulée)")
            return {
                "exchange": read["place"],
                "exchangeTimezoneName": read["tz"],
                "regularMarketOpen": quote["open"],
                "regularMarketDayHigh": quote["high"],
                "regularMarketDayLow": quote["low"],
                "regularMarketPrice": quote["close"],
                "regularMarketVolume": quote["volume"],
                "regularMarketTime": quote["time"],
            }

    return Ticker


def clock(instant):
    class Clock(datetime):
        @classmethod
        def now(cls, tz=None):
            return instant.astimezone(tz) if tz else instant.replace(tzinfo=None)

    return Clock


async def call(symbol, readable):
    read = first_read(symbol)
    instant = datetime.fromisoformat(read["read_at"].replace("Z", "+00:00")).astimezone(timezone.utc)
    yfinance_service.yf.Ticker = ticker_of(read, readable)
    yfinance_service.datetime = clock(instant)
    YFinanceService._refuse_truncated = staticmethod(lambda *a, **k: None)

    cache = Cache()
    app = FastAPI()
    app.include_router(routes.router)
    app.state.cache = cache
    app.state.yfinance = YFinanceService(cache=cache)
    app.state.fmp = None
    app.state.edgar = None
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://exemple") as client:
        r = await client.get(f"/api/v1/ticker/{symbol}/ohlcv", timeout=300)
    return {"_http_status": r.status_code, "body": r.json()}


async def main(out_path):
    out = {
        "_provenance": (
            "vraie route get_ohlcv du back (main apres #1002) ; source REJOUEE depuis le gel "
            "D147-0 lu le 2026-12-11 a 06:08 UTC, horloge remise a cet instant ; illisible : "
            "lecture de la cotation SIMULEE en panne ; voir gen_ohlcv_veille_2026_12_11.py"
        )
    }
    for name, (symbol, readable) in CASES.items():
        out[name] = await call(symbol, readable)
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=1)
    for name in CASES:
        v = out[name]
        data = v["body"].get("data") or [{}]
        sys.stdout.write(f"{name} {v['_http_status']} {v['body'].get('source')} {json.dumps(data[-1])}\n")


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1]))
