"""Produit `scripts/fixtures/macro_geopolitical_2026_12_12.json` du front.

Copie ici pour la tracabilite ; il ne tourne PAS depuis le front. Lance depuis
la racine de `finterminal-back` (`main` au 2026-12-12, `0df99baa`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

Tous les corps sortent de la VRAIE route `geopolitical_risk`
(`app/routes/macro.py`, back `#1029`). `daily` et `monthly` passent par le VRAI
`GprClient` (reseau reel : fichiers publics des auteurs, sans cle). Variantes,
une modification chacune :

- `network_error` : le telechargement ne rend rien ;
- `http_503` : le site rend 503 ;
- `file_unexpected_shape` : le corps n'est pas un fichier Stata ;
- `client_missing` : pas de client.
"""

import asyncio
import json
import os
import sys
from types import SimpleNamespace

sys.path.insert(0, os.getcwd())

from app.cache import Cache
from app.routes import macro as routes
from app.services import gpr


class Muted(gpr.GprClient):
    def __init__(self, cache, answer):
        super().__init__(cache)
        self._answer = answer

    async def _download(self, url):
        return self._answer


async def call(client, frequency, points):
    request = SimpleNamespace(app=SimpleNamespace(state=SimpleNamespace(gpr=client)))
    return await routes.geopolitical_risk(request, frequency=frequency, points=points)


async def muted(answer):
    cache = Cache()
    await cache.connect()
    return await call(Muted(cache, answer), "daily", 365)


async def main(out_path):
    cache = Cache()
    await cache.connect()
    real = gpr.GprClient(cache=cache)
    try:
        daily = await call(real, "daily", 365)
        monthly = await call(real, "monthly", gpr.MAX_POINTS)
    finally:
        await real.close()
    assert daily["data"] and monthly["data"], (daily, monthly)

    payload = {
        "_provenance": (
            "route reelle du back (geopolitical_risk, #1029) avec le vrai GprClient, reseau reel le "
            "2026-12-12 : daily 365 points, monthly 1600 points ; pannes obtenues en remplacant le seul "
            "telechargement ; voir gen_macro_geopolitical_2026_12_12.py"
        ),
        "daily": daily,
        "monthly": monthly,
        "network_error": await muted(None),
        "http_503": await muted((503, b"", None)),
        "file_unexpected_shape": await muted((200, b"<html></html>", None)),
        "client_missing": await call(None, "daily", 365),
    }
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(payload, fh, ensure_ascii=False, separators=(",", ":"), default=str)
        fh.write("\n")
    for name in ("daily", "monthly"):
        d = payload[name]["data"]
        print(name, d["latest"], d["window"], d["coverage"], d["base"])


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1]))
