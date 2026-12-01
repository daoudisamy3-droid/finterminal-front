"""Produit `scripts/fixtures/macro_momentum_2026_12_01.json` du front.

Copié ici pour la traçabilité ; il ne tourne PAS depuis le front. Lancé depuis
la racine de `finterminal-back` (`main` au 2026-12-01, `12041fa`, `#780`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

Les corps sortent des VRAIES routes `macro_extended` (`?groups=cycle`) et
`macro_dashboard` (`app/routes/macro.py`) avec le VRAI `FredClient`. Seul
l'appel HTTP (`FredClient._get`) est remplacé : le poste n'a pas de
`FRED_API_KEY`, chaque série est lue sur l'export PUBLIC `fredgraph.csv` et
rendue sous la forme `series/observations` (plus récentes d'abord, coupées à
`limit`).

- `cycle` : le groupe `cycle` tel que servi ;
- `retail` : le tableau de bord, COUPÉ à sa seule clé `retail_sales` (les
  autres séries sont rendues muettes, sans effet sur celle-ci) ;
- `month_missing` : le groupe `cycle`, l'antépénultième mois de `PAYEMS`
  retiré de l'export (cas dérivé d'une seule modification).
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
    return [(d, v if v.strip() else ".") for d, v in rows[1:] if d]


class ReplayFred(FredClient):
    """Le vrai client ; seul `_get` lit l'export public au lieu de l'API."""

    def __init__(self, csv_by_id, cache):
        super().__init__(api_key="replay", cache=cache)
        self._csv = csv_by_id

    async def _get(self, endpoint, params, cache_namespace, cache_id, ttl_key):
        assert endpoint == "/series/observations", endpoint
        sid = params["series_id"]
        if sid not in self._csv:
            return None
        rows = list(reversed(self._csv[sid]))[: int(params["limit"])]
        return {"observations": [{"date": d, "value": v} for d, v in rows]}


async def request_for(csv_by_id):
    cache = Cache()
    await cache.connect()
    fred = ReplayFred(csv_by_id, cache)
    return SimpleNamespace(app=SimpleNamespace(state=SimpleNamespace(fred=fred, cache=cache)))


async def main(out_path):
    cycle_ids = [FredClient.SERIES[k] for k in mx.GROUPS["cycle"]]
    csv_by_id = {sid: read_fredgraph(sid) for sid in [*cycle_ids, "RSAFS"]}

    cycle = await routes.macro_extended(await request_for(csv_by_id), groups="cycle")
    dashboard = await routes.macro_dashboard(
        await request_for({"RSAFS": csv_by_id["RSAFS"]})
    )
    retail = {**dashboard, "data": {"retail_sales": dashboard["data"]["retail_sales"]}}

    holed = dict(csv_by_id)
    removed = holed["PAYEMS"][-3][0]
    holed["PAYEMS"] = [r for r in holed["PAYEMS"] if r[0] != removed]
    month_missing = await routes.macro_extended(await request_for(holed), groups="cycle")

    payload = {
        "_provenance": (
            "routes reelles du back (macro_extended groups=cycle, macro_dashboard) avec le vrai "
            "FredClient, seul _get remplace : series lues sur l'export public fredgraph.csv le "
            "2026-12-01 ; retail = tableau de bord coupe a retail_sales ; month_missing : mois "
            f"{removed} retire de PAYEMS ; voir gen_macro_momentum_2026_12_01.py"
        ),
        "cycle": cycle,
        "retail": retail,
        "month_missing": month_missing,
    }
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(payload, fh, ensure_ascii=False, indent=2, default=str)

    ind = cycle["data"]["cycle"]["indicators"]
    for name, entry in (
        ("payems", ind["nonfarm_payrolls"]),
        ("indpro", ind["industrial_production"]),
        ("rsafs", retail["data"]["retail_sales"]),
        ("hole", month_missing["data"]["cycle"]["indicators"]["nonfarm_payrolls"]),
    ):
        sys.stdout.write(name + " " + json.dumps(entry["momentum_3m_vs_12m"], ensure_ascii=True) + "\n")


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1]))
