"""Produit `scripts/fixtures/macro_gdpnow_2026_11_17.json` du front.

Copié ici pour la traçabilité ; il ne tourne PAS depuis le front. Lancé depuis
la racine de `finterminal-back` (`main` au 2026-11-17, `eaeded6`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

Tous les corps sortent de la VRAIE route `macro_gdpnow` (`app/routes/macro.py`)
avec le VRAI `AtlantaFedClient` (réseau réel : le classeur de l'Atlanta Fed).

FRED : le poste n'a pas de `FRED_API_KEY` (doctrine du back). La valeur vient
donc de l'export PUBLIC `fredgraph.csv?id=GDPNOW` (même base, sans clé, lu par
`curl_cffi`), rendu à la route sous la forme `series/observations` ; et
`last_updated` — que seule l'API à clé sert — est RECOPIÉ du corps de
production lu au MCP le 2026-11-17 (`2026-11-09 11:02:40-06`). Une seule
valeur transcrite, nommée ici et dans `_provenance`. Rien d'autre n'est écrit
à la main :

- `latest` : comme en production (classe « plus de 30 jours », 52 jours) ;
- `late_class` / `after_class` : `last_updated` posé au 2026-12-10 puis au
  2027-01-05 — la même valeur à deux autres positions, pour exercer les deux
  autres classes d'erreur par la vraie route ;
- `no_last_updated` : fiche FRED sans `last_updated` (`estimate_date_unknown`) ;
- `workbook_down` : classeur muet (`source_unavailable`), la valeur reste ;
- `workbook_client_missing` : pas de client Atlanta Fed (`client_missing`) ;
- `fred_key_missing` : client FRED sans clé (`source: atlantafed`) ;
- `fred_down` : FRED ne rend rien (`source_unavailable`) ;
- `all_down` : ni FRED ni classeur (`source: none`).
"""

import asyncio
import csv
import io
import json
import os
import sys
from types import SimpleNamespace

sys.path.insert(0, os.getcwd())

from curl_cffi import requests as cffi

from app.cache import Cache
from app.routes import macro as routes
from app.services.atlantafed import AtlantaFedClient

PROD_LAST_UPDATED = "2026-11-09 11:02:40-06"


def read_fredgraph():
    resp = cffi.get(
        "https://fred.stlouisfed.org/graph/fredgraph.csv?id=GDPNOW",
        impersonate="chrome124",
        timeout=60,
    )
    resp.raise_for_status()
    rows = list(csv.reader(io.StringIO(resp.text)))
    # En-tête `observation_date,GDPNOW` ; on rend les cinq dernières, comme
    # `limit=5` de la route.
    obs = [{"date": d, "value": v} for d, v in rows[1:] if d]
    return {"observations": obs[-5:]}


class ReplayFred:
    """Rend à la route ce que l'API FRED rendrait, sur la valeur de l'export public."""

    def __init__(self, observations, last_updated, *, api_key="replay", down=False):
        self.api_key = api_key
        self._obs = observations
        self._last_updated = last_updated
        self._down = down

    async def get_series_observations(self, series_id, limit=None, ttl_key=None):
        return None if self._down else self._obs

    async def get_series_info(self, series_id, ttl_key=None):
        if self._down:
            return None
        info = {"id": series_id, "frequency": "Quarterly"}
        if self._last_updated is not None:
            info["last_updated"] = self._last_updated
        return info


class MuteAtlanta:
    async def gdpnow_summary(self):
        return None


async def call(fred, atl):
    request = SimpleNamespace(app=SimpleNamespace(state=SimpleNamespace(fred=fred, atlantafed=atl)))
    return await routes.macro_gdpnow(request)


async def main(out_path):
    cache = Cache()
    await cache.connect()
    atl = AtlantaFedClient(cache=cache)
    obs = read_fredgraph()
    fred = ReplayFred(obs, PROD_LAST_UPDATED)
    try:
        payload = {
            "_provenance": (
                "route reelle du back (macro_gdpnow) avec le vrai AtlantaFedClient, reseau reel le "
                "2026-11-17 ; observations FRED lues sur l'export public fredgraph.csv?id=GDPNOW ; "
                "last_updated recopie du corps de production lu au MCP (2026-11-09 11:02:40-06), "
                "pose au 2026-12-10 et au 2027-01-05 pour late_class et after_class ; "
                "voir gen_macro_gdpnow_2026_11_17.py"
            ),
            "latest": await call(fred, atl),
            "late_class": await call(ReplayFred(obs, "2026-12-10 08:00:00-06"), atl),
            "after_class": await call(ReplayFred(obs, "2027-01-05 08:00:00-06"), atl),
            "no_last_updated": await call(ReplayFred(obs, None), atl),
            "workbook_down": await call(fred, MuteAtlanta()),
            "workbook_client_missing": await call(fred, None),
            "fred_key_missing": await call(ReplayFred(obs, PROD_LAST_UPDATED, api_key=None), atl),
            "fred_down": await call(ReplayFred(obs, PROD_LAST_UPDATED, down=True), atl),
            "all_down": await call(ReplayFred(obs, PROD_LAST_UPDATED, api_key=None), None),
        }
    finally:
        await atl.close()
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(payload, fh, ensure_ascii=False, indent=2, default=str)
    cur = payload["latest"]["data"]["current"]
    wb = payload["latest"]["data"]["workbook"]
    print(
        "ok", payload["latest"]["source"], cur["quarter"], cur["value"], cur["estimate_date"],
        cur["days_before_quarter_end"], cur["expected_error"]["mae"], cur["workbook_estimate_date"],
        len(wb["evolution"]), len(wb["track_record"]), wb["accuracy"]["mae"],
        payload["late_class"]["data"]["current"]["horizon_class"],
        payload["after_class"]["data"]["current"]["horizon_class"],
        payload["fred_key_missing"]["source"], payload["all_down"]["source"],
    )


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1]))
