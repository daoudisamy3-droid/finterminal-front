"""Produit `scripts/fixtures/pink_sheet_2026_12_12.json` du front.

Copié ici pour la traçabilité ; il ne tourne PAS depuis le front. Lancé depuis
la racine de `finterminal-back` (`main` au 2026-12-12) :

    .venv/Scripts/python <ce fichier> <chemin du json>

Tous les corps sortent des VRAIES routes `pink_sheet_catalogue`,
`pink_sheet_series` et `pink_sheet_definitions` (`app/routes/macro.py`) avec le
VRAI `WorldBankClient` (réseau réel, sans clé). Le classeur est lu UNE fois puis
rejoué à la route pour chaque variante :

- `catalogue`, `definitions` : les deux corps entiers ;
- `brent` : `keys=<clé du Brent>`, 120 mois (l'ouverture de l'écran) ;
- `index` : la première série dont l'unité n'est pas un prix en dollars ;
- `holes` : la série qui porte le plus d'absences, toute la profondeur ;
- `unknown` : une clé qui n'existe pas ;
- `down` : la source muette (`network_error`) ; `client_missing` : pas de client.
"""

import asyncio
import json
import os
import sys
from types import SimpleNamespace

sys.path.insert(0, os.getcwd())

from app.cache import Cache
from app.routes import macro as routes
from app.services import pink_sheet
from app.services.worldbank import WorldBankClient


class Replay:
    def __init__(self, parsed, reason=None):
        self._answer = (parsed, reason)

    async def get_pink_sheet(self):
        return self._answer


def request(client):
    return SimpleNamespace(app=SimpleNamespace(state=SimpleNamespace(worldbank=client)))


async def main(out_path):
    cache = Cache()
    await cache.connect()
    real = WorldBankClient(cache=cache)
    parsed, reason = await real.get_pink_sheet()
    assert parsed is not None, reason

    live = request(Replay(parsed))
    series = parsed["series"]
    brent = next(k for k in series if "brent" in k)
    index = next(k for k, s in series.items() if not s["unit_is_price_in_usd"])
    def gaps(k):
        # Les mois absents ne sont pas dans `points` : le trou est un saut de période.
        months = [int(p["period"][:4]) * 12 + int(p["period"][5:]) for p in series[k]["points"]]
        return sum(b - a - 1 for a, b in zip(months, months[1:]))

    holes = max(series, key=gaps)
    print("trous", {k: gaps(k) for k in series if gaps(k)})

    async def one(key, months=pink_sheet.DEFAULT_MONTHS):
        return await routes.pink_sheet_series(live, keys=key, months=months)

    payload = {
        "_provenance": (
            "routes reelles du back (pink_sheet_catalogue, _series, _definitions) avec le vrai "
            "WorldBankClient, reseau reel le 2026-12-12 ; variantes rejouees sur le classeur lu ; "
            "voir gen_pink_sheet_2026_12_12.py"
        ),
        "catalogue": await routes.pink_sheet_catalogue(live),
        "definitions": await routes.pink_sheet_definitions(live),
        "brent": await one(brent),
        "index": await one(index, 24),
        "holes": await one(holes, pink_sheet.MAX_MONTHS),
        "unknown": await one("pas_une_serie", 12),
        "down": await routes.pink_sheet_catalogue(request(Replay(None, "network_error"))),
        "client_missing": await routes.pink_sheet_catalogue(request(None)),
    }
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(payload, fh, ensure_ascii=False, separators=(",", ":"), default=str)

    d = payload["catalogue"]["data"]
    print(brent, "|", index, "|", holes)
    print(d["updated_on"], d["coverage"]["last_period"], len(d["catalogue"]))
    print(sorted({s["unit"] for s in d["catalogue"]}))
    print(payload["brent"]["data"]["series"][brent]["latest"])
    print(payload["definitions"]["data"]["count"], payload["definitions"]["data"]["notes"][1])


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1]))
