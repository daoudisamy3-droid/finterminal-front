"""Produit `scripts/fixtures/quote_veille_division_2026_12_11.json` (F107).

Copié ici pour la traçabilité ; il ne tourne PAS depuis le front. Lancé depuis
la racine de `finterminal-back` (`main` après `#987`, D143-1) :

    .venv/Scripts/python <ce fichier> <chemin du json>

La VRAIE route `GET /ticker/{symbol}/quote` est montée avec le vrai routeur et
appelée par HTTP ; FMP (sans clé sur ce poste) est écarté par la chaîne, donc
yfinance répond, comme en production sur ces cotations. Réseau réel, rien rendu
muet.

Cas :
- `undivided` : `SPAL.NS`, veille restée à l'échelle d'avant la division ;
- `adjusted` : `SPAL.BO`, même société, veille juste ;
- `witness` : `EOG`, aucune division récente.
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
from app.routes import ticker as routes
from app.services.fmp import FMPService
from app.services.yfinance_service import YFinanceService

CASES = {"undivided": "SPAL.NS", "adjusted": "SPAL.BO", "witness": "EOG"}


async def main(out_path):
    cache = Cache()
    app = FastAPI()
    app.include_router(routes.router)
    app.state.fmp = FMPService(api_key=None, cache=cache)
    app.state.edgar = None
    app.state.yfinance = YFinanceService(cache=cache)
    out = {
        "_provenance": (
            "route reelle GET /api/v1/ticker/{s}/quote du back (main apres #987), le "
            f"{datetime.now(timezone.utc).isoformat(timespec='minutes')} ; "
            "voir gen_quote_veille_division_2026_12_11.py"
        )
    }
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://exemple") as c:
        for name, symbol in CASES.items():
            r = await c.get(f"/api/v1/ticker/{symbol}/quote", timeout=300)
            out[name] = r.json()
            row = (out[name].get("data") or [{}])[0]
            sys.stdout.write(
                json.dumps(
                    {
                        "cas": name,
                        "http": r.status_code,
                        "source": out[name].get("source"),
                        "price": row.get("price"),
                        "previousClose": row.get("previousClose"),
                        "change": row.get("change"),
                        "pct": row.get("changePercentage"),
                        "check": (row.get("previous_close_check") or {}).get("status"),
                    },
                    ensure_ascii=True,
                )
                + "\n"
            )
    with open(out_path, "w", encoding="utf-8", newline="\n") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=2)
        fh.write("\n")


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1]))
