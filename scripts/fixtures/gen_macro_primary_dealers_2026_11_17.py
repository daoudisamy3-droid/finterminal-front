"""Produit `scripts/fixtures/macro_primary_dealers_2026_11_17.json` du front.

Copié ici pour la traçabilité ; il ne tourne PAS depuis le front. Lancé depuis
la racine de `finterminal-back` (`main` au 2026-11-17, `677ad1c`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

Tous les corps sortent de la VRAIE route `primary_dealers_positions`
(`app/routes/macro.py`, back `#365`) avec le VRAI `NyFedClient` (réseau réel :
`markets.newyorkfed.org/api/pd/`, sans clé). Les 19 séries sont lues UNE fois,
puis rejouées à la route pour les variantes, chacune obtenue par UNE
modification nommée ici et dans `_provenance` :

- `latest` : comme en production (semaine du 2026-11-04) ;
- `tips_series_down` : la série `PDPOSTIPS-G11` muette (`series_unreachable`)
  → sa ligne passe `unavailable` et l'identité `not_checkable` ;
- `identity_broken` : la dernière semaine de `PDPOSGS-B` majorée de 100 M$
  → l'identité casse (`broken`, écart −100 M$) ;
- `no_numeric` : `PDPOSABS-TOT` sans aucune valeur numérique
  (`no_numeric_value_in_break`) ;
- `no_previous_week` : la semaine d'avant retirée de `PDPOSMBS-TOT`
  → `change_1w_musd: null` ;
- `nyfed_unreachable` : les 19 séries muettes (`source: none`) ;
- `client_missing` : pas de client NY Fed.
"""

import asyncio
import copy
import json
import os
import sys
from datetime import date, timedelta
from types import SimpleNamespace

sys.path.insert(0, os.getcwd())

from app.cache import Cache
from app.routes import macro as routes
from app.services.nyfed import NyFedClient


class Replay:
    """Rend à la route les séries réellement lues, éventuellement modifiées."""

    def __init__(self, series):
        self._series = series

    async def get_positions(self, today=None):
        from app.services import primary_dealers as pd

        if all(v is None for v in self._series.values()):
            return None
        return pd.build_payload(self._series, today or date.today())


async def call(client):
    request = SimpleNamespace(app=SimpleNamespace(state=SimpleNamespace(nyfed=client)))
    return await routes.primary_dealers_positions(request)


async def main(out_path):
    cache = Cache()
    await cache.connect()
    real = NyFedClient(cache=cache)
    try:
        latest = await call(real)
        from app.services import primary_dealers as pd

        series = {k: await real._fetch_series(k) for k in pd.KEYIDS}
    finally:
        await real.close()

    last = latest["data"]["as_of"]
    prev = (date.fromisoformat(last) - timedelta(days=7)).isoformat()

    down = copy.deepcopy(series)
    down["PDPOSTIPS-G11"] = None

    broken = copy.deepcopy(series)
    broken["PDPOSGS-B"][last] = broken["PDPOSGS-B"][last] + 100

    no_num = copy.deepcopy(series)
    no_num["PDPOSABS-TOT"] = {d: None for d in no_num["PDPOSABS-TOT"]}

    no_prev = copy.deepcopy(series)
    del no_prev["PDPOSMBS-TOT"][prev]

    payload = {
        "_provenance": (
            "route reelle du back (primary_dealers_positions, #365) avec le vrai NyFedClient, "
            "reseau reel le 2026-11-17 ; variantes rejouees sur les 19 series lues, une "
            "modification chacune : PDPOSTIPS-G11 muette, PDPOSGS-B +100 M$ sur la derniere "
            "semaine, PDPOSABS-TOT sans valeur numerique, semaine d'avant retiree de "
            "PDPOSMBS-TOT, 19 series muettes, client absent ; voir "
            "gen_macro_primary_dealers_2026_11_17.py"
        ),
        "latest": latest,
        "tips_series_down": await call(Replay(down)),
        "identity_broken": await call(Replay(broken)),
        "no_numeric": await call(Replay(no_num)),
        "no_previous_week": await call(Replay(no_prev)),
        "nyfed_unreachable": await call(Replay({k: None for k in series})),
        "client_missing": await call(None),
    }
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(payload, fh, ensure_ascii=False, indent=2, default=str)
    d = latest["data"]
    print(
        "ok", latest["source"], d["as_of"], d["data_age_days"], d["window"]["weeks"],
        d["lines"][0]["net_musd"], d["treasury_total"]["identity"]["status"],
        payload["tips_series_down"]["data"]["treasury_total"]["identity"]["status"],
        payload["identity_broken"]["data"]["treasury_total"]["identity"]["gap_musd"],
        payload["nyfed_unreachable"]["source"], payload["client_missing"]["data"],
    )


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1]))
