"""Produit `scripts/fixtures/macro_term_premium_2026_11_18.json` du front.

Copié ici pour la traçabilité ; il ne tourne PAS depuis le front. Lancé depuis
la racine de `finterminal-back` (`main` au 2026-11-18, `f79d543`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

Tous les corps sortent de la VRAIE route `macro_extended`
(`app/routes/macro.py`, `?groups=rates`) avec le VRAI `FredClient` : sa
`get_extended_group`, sa `get_series_observations`, son cache. Seul l'appel
HTTP (`FredClient._get`) est remplacé.

FRED : le poste n'a pas de `FRED_API_KEY` (doctrine du back). Chaque série du
groupe est donc lue sur l'export PUBLIC `fredgraph.csv?id=<SÉRIE>` (même base,
sans clé, lu par `curl_cffi`) et rendue à `_get` sous la forme
`series/observations` de l'API : plus récentes d'abord, coupées à `limit`, une
case vide de l'export rendue `"."` comme le fait l'API. Rien n'est écrit à la
main :

- `latest` : le groupe `rates` tel que la route le sert (19 séries) ;
- `term_premium_down` : `THREEFYTP10` ne répond pas (les 18 autres oui) — la
  ligne sort `null` et le groupe `partial`, par la vraie route ;
- `fred_key_missing` : client sans clé — groupe `unavailable`,
  `source: "none"`, aucun appel.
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
from app.services import macro_extended as mx
from app.services.fred import FredClient


def read_fredgraph(series_id):
    resp = cffi.get(
        f"https://fred.stlouisfed.org/graph/fredgraph.csv?id={series_id}",
        impersonate="chrome124",
        timeout=60,
    )
    resp.raise_for_status()
    rows = list(csv.reader(io.StringIO(resp.text)))
    # En-tête `observation_date,<SÉRIE>`, ordre croissant ; une case vide est
    # le « . » de l'API.
    return [(d, v if v.strip() else ".") for d, v in rows[1:] if d]


class ReplayFred(FredClient):
    """Le vrai client ; seul `_get` lit l'export public au lieu de l'API."""

    def __init__(self, csv_by_id, cache, *, api_key="replay", mute=()):
        super().__init__(api_key=api_key, cache=cache)
        self._csv = csv_by_id
        self._mute = set(mute)

    async def _get(self, endpoint, params, cache_namespace, cache_id, ttl_key):
        assert endpoint == "/series/observations", endpoint
        sid = params["series_id"]
        if sid in self._mute:
            return None
        rows = list(reversed(self._csv[sid]))  # sort_order=desc
        rows = rows[: int(params["limit"])]
        return {"observations": [{"date": d, "value": v} for d, v in rows]}


async def call(fred):
    request = SimpleNamespace(
        app=SimpleNamespace(state=SimpleNamespace(fred=fred, cache=fred.cache))
    )
    return await routes.macro_extended(request, groups="rates")


async def fresh(csv_by_id, **kw):
    cache = Cache()
    await cache.connect()
    return ReplayFred(csv_by_id, cache, **kw)


async def main(out_path):
    ids = [FredClient.SERIES[k] for k in mx.GROUPS["rates"]]
    csv_by_id = {sid: read_fredgraph(sid) for sid in ids}
    payload = {
        "_provenance": (
            "route reelle du back (macro_extended, groups=rates) avec le vrai FredClient, "
            "seul _get remplace : chaque serie lue sur l'export public fredgraph.csv le "
            "2026-11-18 (pas de cle FRED sur le poste) ; term_premium_down : THREEFYTP10 "
            "muette, les 18 autres servies ; fred_key_missing : client sans cle ; "
            "voir gen_macro_term_premium_2026_11_18.py"
        ),
        "series_read": ids,
        "latest": await call(await fresh(csv_by_id)),
        "term_premium_down": await call(await fresh(csv_by_id, mute={"THREEFYTP10"})),
        "fred_key_missing": await call(await fresh(csv_by_id, api_key=None)),
    }
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(payload, fh, ensure_ascii=False, indent=2, default=str)
    tp = payload["latest"]["data"]["rates"]["indicators"]["term_premium_10y"]
    print(
        "ok", len(ids), payload["latest"]["source"], payload["latest"]["data"]["rates"]["status"],
        tp["value"], tp["date"], tp["series_id"], len(tp["history_12mo"]),
        payload["term_premium_down"]["data"]["rates"]["status"],
        payload["term_premium_down"]["data"]["rates"]["indicators"]["term_premium_10y"],
        payload["fred_key_missing"]["source"],
    )


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1]))
