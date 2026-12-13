"""Produit `scripts/fixtures/event_study_2026_12_13.json` du front (F129).

Copie ici pour la tracabilite ; il ne tourne PAS depuis le front. Lance depuis
la racine de `finterminal-back` (`main` apres `#1087`), `SEC_EDGAR_USER_AGENT`
dans l'environnement :

    .venv/Scripts/python <ce fichier> <chemin du json>

La VRAIE route `GET /api/v1/ticker/{symbol}/event-study` (`app/routes/ticker.py`)
est montee avec le VRAI routeur et les VRAIS services Yahoo, SEC et Fed (reseau
reel). `event_study.build` est celui de l'application : rien n'est ecrit a la
main. Cas SIMULES, nommes dans `_provenance` : SOURCE_MUETTE (get_history leve
SourceUnavailableError, 503) et SANS_RESULTATS (get_earnings_dates leve).
"""

import asyncio
import json
import os
import sys

sys.path.insert(0, os.getcwd())

import httpx  # noqa: E402

from app.cache import Cache  # noqa: E402
from app.exceptions import SourceUnavailableError  # noqa: E402
from app.main import app  # noqa: E402
from app.services.edgar import EDGARService  # noqa: E402
from app.services.fmp import FMPService  # noqa: E402
from app.services.fomc import FomcClient  # noqa: E402
from app.services.yfinance_service import YFinanceService  # noqa: E402


class Muet(YFinanceService):
    async def get_history(self, symbol, period="max", interval="1d", **kw):
        raise SourceUnavailableError("yfinance", "simule")


class SansResultats(YFinanceService):
    async def get_earnings_dates(self, symbol):
        raise SourceUnavailableError("yfinance", "simule")


async def get(yf, symbol, kind, expected=200):
    app.state.yfinance = yf
    transport = httpx.ASGITransport(app=app)
    headers = {}
    async with httpx.AsyncClient(transport=transport, base_url="http://exemple") as c:
        r = await c.get(f"/api/v1/ticker/{symbol}/event-study", params={"type": kind},
                        headers=headers, timeout=180)
    assert r.status_code == expected, (symbol, kind, r.status_code, r.text[:300])
    return r.json()


async def main(out_path):
    out = {"_provenance": (
        "route reelle /api/v1/ticker/{symbol}/event-study du back (main apres #1087), vrais services "
        "Yahoo, SEC et Fed (reseau reel, 2026-12-13) ; SOURCE_MUETTE (get_history leve) et "
        "SANS_RESULTATS (get_earnings_dates leve) SIMULES ; HORS_COUVERTURE : le 404 reel. "
        "Voir gen_event_study_2026_12_13.py")}
    cache = Cache()
    app.state.fmp = FMPService(api_key="", cache=cache)
    app.state.edgar = EDGARService(user_agent=os.environ["SEC_EDGAR_USER_AGENT"], cache=cache)
    app.state.fomc = FomcClient(cache=cache)
    yf = YFinanceService(cache=cache)
    out["TMDX_earnings"] = await get(yf, "TMDX", "earnings")
    out["TMDX_dividends"] = await get(yf, "TMDX", "dividends")
    out["RIO_dividends"] = await get(yf, "RIO", "dividends")
    out["EOG_fed"] = await get(yf, "EOG", "fed")
    out["JPM_filings"] = await get(yf, "JPM", "filings")
    out["HORS_COUVERTURE"] = await get(yf, "AIXA.DE", "filings", expected=404)
    out["SOURCE_MUETTE"] = await get(Muet(cache=Cache()), "TMDX", "earnings", expected=503)
    out["SANS_RESULTATS"] = await get(SansResultats(cache=Cache()), "EOG", "fed")
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, separators=(",", ":"))
    for k, body in out.items():
        d = body.get("data") if isinstance(body, dict) else None
        if not d:
            print(k, json.dumps(body, ensure_ascii=True)[:200])
            continue
        print(k, d["summary"], d["ordinary"], len(d["events"]), len(d["not_measured"]),
              d["earnings_unavailable_reason"], d["summary_without_confounded"], d["sources"])
        print("   ", sorted({e["reason"] for e in d["not_measured"]}), d["overlapping_windows"])


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1]))
