"""Produit `scripts/fixtures/ticker_session_2026_12_05.json` du front (F65).

Copié ici pour la traçabilité ; il ne tourne PAS depuis le front. Lancé depuis
la racine de `finterminal-back` (`main` après `#866`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

Les VRAIES routes `GET /ticker/{s}/volatility`, `/risk-metrics` et
`/volatility-cones`, montées avec le vrai routeur et les vrais `RiskService`,
`YFinanceService` et `EcbClient` (réseau réel). Un enveloppeur de
`YFinanceService` ne touche qu'à la ligne de la dernière séance d'UN symbole :

- `complete` : la ligne d'`AIXA.DE` porte une clôture (SIMULÉE quand la source
  ne l'a pas écrite : la clôture précédente recopiée) ;
- `attente` : la ligne sans clôture (SIMULÉ) ;
- `indice` (`/risk-metrics` seul) : le titre complet, la ligne de `^GDAXI` sans
  clôture (SIMULÉ) ;
- `non_jugee` : `6525.T`, source telle quelle (place sans calendrier ici).
"""

import asyncio
import json
import os
import sys

sys.path.insert(0, os.getcwd())

import httpx
from fastapi import FastAPI

from app.cache import Cache
from app.routes import ticker as routes
from app.services.ecb import EcbClient
from app.services.risk import RiskService
from app.services.yfinance_service import YFinanceService

SYMBOL = "AIXA.DE"
INDEX = "^GDAXI"
UNJUDGED = "6525.T"
ROUTES = {"volatility": "volatility", "metrics": "risk-metrics", "cones": "volatility-cones"}


def valid(value):
    # La source rend `NaN` (vrai en Python) sur la ligne sans clôture.
    return value is not None and value == value and value > 0


class Source:
    """Le vrai service, dont seule la ligne `day` des symboles nommés change."""

    def __init__(self, real, *, day, changes):
        self.real = real
        self.day = day
        self.changes = changes  # symbole -> True (sans clôture) / False (avec)

    async def get_history(self, symbol, *args, **kwargs):
        rows = await self.real.get_history(symbol, *args, **kwargs)
        if symbol not in self.changes:
            return rows
        blank = self.changes[symbol]
        rows = [dict(r) for r in rows]
        before = [
            r for r in rows
            if str(r.get("Date", ""))[:10] < self.day and valid(r.get("Close"))
        ]
        previous = before[-1]["Close"]
        found = [r for r in rows if str(r.get("Date", ""))[:10] == self.day]
        if not found:
            last = rows[-1]
            found = [{**last, "Date": self.day + str(last["Date"])[10:], "Close": None}]
            rows.extend(found)
        for row in found:
            if blank:
                row["Close"] = None
                if "Adj Close" in row:
                    row["Adj Close"] = None
            elif not valid(row.get("Close")):
                row["Close"] = previous
                if "Adj Close" in row:
                    row["Adj Close"] = before[-1].get("Adj Close", previous)
        return rows

    def __getattr__(self, name):
        return getattr(self.real, name)


async def call(symbol, family, **variant):
    cache = Cache()
    ecb = EcbClient(cache=cache)
    yf = YFinanceService(cache=cache)
    if variant:
        yf = Source(yf, **variant)
    app = FastAPI()
    app.include_router(routes.router)
    app.state.cache = cache
    app.state.yfinance = yf
    app.state.ecb = ecb
    app.state.risk = RiskService(cache=cache, yfinance=yf, ecb=ecb)

    from app.main import app as production

    for exc, handler in production.exception_handlers.items():
        app.add_exception_handler(exc, handler)

    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://exemple") as c:
        r = await c.get(f"/api/v1/ticker/{symbol}/{family}", timeout=300)
    return {"_http_status": r.status_code, "body": r.json()}


async def main(out_path):
    out = {}
    for name, family in ROUTES.items():
        first = await call(SYMBOL, family)
        day = first["body"]["data"]["session_check"]["session"]
        cases = {
            "complete": await call(SYMBOL, family, day=day, changes={SYMBOL: False, INDEX: False}),
            "attente": await call(SYMBOL, family, day=day, changes={SYMBOL: True, INDEX: False}),
            "non_jugee": await call(UNJUDGED, family),
        }
        if name == "metrics":
            cases["indice"] = await call(SYMBOL, family, day=day, changes={SYMBOL: False, INDEX: True})
        out[name] = cases

    out = {
        "_provenance": (
            "routes reelles get_volatility, get_risk_metrics et get_volatility_cones du back "
            "(main apres #866), appelees par HTTP, sources reelles, le 2026-12-05 ; seule la ligne "
            "de la derniere seance d'AIXA.DE (ou de ^GDAXI) est modifiee, variantes SIMULEES ; "
            "6525.T tel quel ; voir gen_ticker_session_2026_12_05.py"
        ),
        **out,
    }
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, separators=(",", ":"), default=str)
    for name in ROUTES:
        for k, v in out[name].items():
            b = v["body"]
            check = (b.get("data") or {}).get("session_check")
            sys.stdout.write(
                f"{name} {k} {v['_http_status']} {len(json.dumps(b))} {json.dumps(check)}\n"
            )


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1]))
