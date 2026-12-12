"""Produit `scripts/fixtures/short_positions_europe_2026_12_12.json` du front.

Copié ici pour la traçabilité ; il ne tourne PAS depuis le front. Lancé depuis
la racine de `finterminal-back` (`main` au 2026-12-12) :

    .venv/Scripts/python <ce fichier> <chemin du json>

Tous les corps sortent de la VRAIE route `aggregated_short_positions`
(`app/routes/short_positions.py`, back `#1010`) avec le VRAI
`ShortPositionsIntlClient` (réseau réel : FCA et Finanstilsynet, sans clé). Les
deux registres sont lus UNE fois, puis rejoués à la route pour chaque variante :

- `top` : sans recherche, les 15 plus grosses positions (l'ouverture de l'écran) ;
- `search_name` : `q=rio tinto` ;
- `search_isin` : `isin=DK0062498333` ;
- `search_none` : `q=aixtron`, absent des deux registres ;
- `dk_down` : le registre danois muet, le britannique servi ;
- `all_down` : les deux muets (`source: none`) ;
- `client_missing` : pas de client.
"""

import asyncio
import json
import os
import sys
from types import SimpleNamespace

sys.path.insert(0, os.getcwd())

from app.cache import Cache
from app.routes import short_positions as routes
from app.services.short_positions_intl import ShortPositionsIntlClient


class Replay:
    """Rend à la route ce qui a réellement été lu, éventuellement amputé."""

    def __init__(self, payload):
        self._payload = payload

    async def get_registers(self):
        return self._payload


async def call(client, **params):
    request = SimpleNamespace(
        app=SimpleNamespace(state=SimpleNamespace(short_positions_intl=client))
    )
    args = dict(isin=None, register=None, min_position_pct=None, q=None, limit=100, offset=0)
    args.update(params)
    return await routes.aggregated_short_positions(request, **args)


async def main(out_path):
    cache = Cache()
    await cache.connect()
    real = ShortPositionsIntlClient(cache)
    try:
        read = await real.get_registers()
    finally:
        await real.close()
    assert read is not None and all(r["status"] == "ok" for r in read["registers"].values())

    dk_down = {
        "rows": [r for r in read["rows"] if r["register"] != "dk"],
        "registers": {
            "uk": read["registers"]["uk"],
            "dk": {
                **{
                    k: v
                    for k, v in read["registers"]["dk"].items()
                    if k not in ("summary", "bytes_read", "source_last_modified")
                },
                "status": "unavailable",
                "reason": "register_unreachable",
            },
        },
    }
    live = Replay(read)
    payload = {
        "_provenance": (
            "route reelle du back (aggregated_short_positions, #1010) avec le vrai "
            "ShortPositionsIntlClient, reseau reel le 2026-12-12 ; variantes rejouees sur les "
            "deux registres lus ; voir gen_short_positions_europe_2026_12_12.py"
        ),
        "top": await call(live, limit=15),
        "search_name": await call(live, q="rio tinto", limit=50),
        "search_isin": await call(live, isin=["DK0062498333"], limit=50),
        "search_none": await call(live, q="aixtron", limit=50),
        "dk_down": await call(Replay(dk_down), limit=15),
        "all_down": await call(Replay(None), limit=15),
        "client_missing": await call(None, limit=15),
    }
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(payload, fh, ensure_ascii=False, indent=2, default=str)
    for name in ("top", "search_name", "search_isin", "search_none", "dk_down"):
        d = payload[name]["data"]
        print(name, payload[name]["source"], d["filtered"], d["positions"][:2])
    for name, reg in payload["top"]["data"]["registers"].items():
        print(name, reg["summary"]["issuers"], reg["summary"]["rows_at_latest_position_date"],
              reg["summary"]["position_date"]["max"])


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1]))
