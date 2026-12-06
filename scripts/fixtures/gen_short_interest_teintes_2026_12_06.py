"""Produit `scripts/fixtures/short_interest_teintes_2026_12_06.json` du front (F85).

Copie ici pour la tracabilite ; il ne tourne PAS depuis le front. Lance depuis
la racine de `finterminal-back` :

    .venv/Scripts/python <ce fichier> <chemin du json>

La VRAIE route `get_short_interest` (`app/routes/ticker.py`) est montee dans une
application FastAPI avec le VRAI routeur, le VRAI `FinraService` (anonyme,
reseau reel) et le gestionnaire reel du refus `out_of_coverage`. Rien n'est
ecrit a la main.

Cas : TMDX (premiere ligne du portefeuille), EOG, GORO (rupture de serie :
l'emetteur a change de nom).
"""

import asyncio
import json
import os
import sys
from datetime import datetime, timezone

os.environ["DATABASE_URL"] = ""
sys.path.insert(0, os.getcwd())

import httpx  # noqa: E402
from fastapi import FastAPI  # noqa: E402

from app.cache import Cache  # noqa: E402
from app.exceptions import OutOfCoverageError  # noqa: E402
from app.main import out_of_coverage_handler  # noqa: E402
from app.routes import ticker as routes  # noqa: E402
from app.services.finra import FinraService  # noqa: E402

SYMBOLS = ["TMDX", "EOG", "GORO"]


def make_app():
    app = FastAPI()
    app.include_router(routes.router)
    app.add_exception_handler(OutOfCoverageError, out_of_coverage_handler)
    cache = Cache()
    app.state.cache = cache
    app.state.finra = FinraService(cache=cache)
    return app


async def main(out_path):
    app = make_app()
    out = {
        "_provenance": (
            "route reelle get_short_interest du back, vrai FinraService anonyme, "
            "reseau reel, lu le "
            + datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
            + " ; voir gen_short_interest_teintes_2026_12_06.py"
        )
    }
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://exemple") as c:
        for symbol in SYMBOLS:
            r = await c.get(f"/api/v1/ticker/{symbol}/short-interest", timeout=300)
            r.raise_for_status()
            out[symbol] = r.json()
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=1)
    for symbol in SYMBOLS:
        data = out[symbol].get("data") or {}
        latest = data.get("latest") or {}
        coverage = data.get("coverage") or {}
        print(symbol, out[symbol].get("source"), latest.get("settlement_date"),
              latest.get("change_percent"), latest.get("short_interest"),
              len(data.get("series") or []), len(coverage.get("series_breaks") or []))


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1]))
