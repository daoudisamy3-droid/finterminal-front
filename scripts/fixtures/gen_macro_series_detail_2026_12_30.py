"""Produit `scripts/fixtures/macro_series_detail_2026_12_30.json` du front (F183).

Copie ici pour la tracabilite ; il ne tourne PAS depuis le front. Lance depuis
la racine de `finterminal-back` (`main` apres `#1510`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

La VRAIE route `GET /api/v1/macro/us/series/{key}/detail`
(`app/routes/macro.py`) est montee avec le VRAI routeur et le VRAI
`FredClient` : sa `get_series_history`, sa `get_series_observations`, son
cache, et `macro_level_detail.build` de l'application. Seul l'appel HTTP
(`FredClient._get`) est remplace : le poste n'a pas de `FRED_API_KEY`, chaque
serie est lue sur l'export PUBLIC `fredgraph.csv?id=<SERIE>` (meme base, sans
cle, lu par `curl_cffi`) et rendue a `_get` sous la forme `series/observations`
de l'API (plus recentes d'abord, coupees a `limit`, case vide rendue « . »).
Rien n'est ecrit a la main.

Cas REELS : TREASURY_10Y (moyenne mensuelle longue GS10), TREASURY_20Y (trou
1986-1993), SPREAD_10Y_2Y (episodes sous zero et recessions USREC), TIPS_10Y
(calcul « 10 ans moins inflation »), HIGH_YIELD_SPREAD (serie ICE et sa note
de licence), SLOOS_CI_LARGE (trimestrielle, echantillon natif). Cas SIMULES,
nommes dans `_provenance` :
  USREC_MUET     SPREAD_10Y_3M, USREC ne repond pas ;
  MENSUEL_MUET   MOODYS_BAA, BAA (moyenne mensuelle) ne repond pas ;
  SERIE_MUETTE   EFFR, la serie elle-meme ne repond pas ;
  SANS_CLE       client sans cle FRED.
Et HORS_PANNEAU : la route reelle repond 422 sur VIX (corps garde tel quel).
"""

import asyncio
import csv
import io
import json
import os
import sys

sys.path.insert(0, os.getcwd())

import httpx  # noqa: E402
from curl_cffi import requests as cffi  # noqa: E402
from fastapi import FastAPI  # noqa: E402

from app.cache import Cache  # noqa: E402
from app.routes import macro as routes  # noqa: E402
from app.services import macro_level_detail as mld  # noqa: E402
from app.services.fred import FredClient  # noqa: E402

REAL = ("TREASURY_10Y", "TREASURY_20Y", "SPREAD_10Y_2Y", "TIPS_10Y", "HIGH_YIELD_SPREAD", "SLOOS_CI_LARGE")
SIMULATED = {
    "USREC_MUET": ("SPREAD_10Y_3M", {"USREC"}),
    "MENSUEL_MUET": ("MOODYS_BAA", {"BAA"}),
    "SERIE_MUETTE": ("EFFR", {FredClient.SERIES["EFFR"]}),
}


def read_fredgraph(series_id):
    resp = cffi.get(
        f"https://fred.stlouisfed.org/graph/fredgraph.csv?id={series_id}",
        impersonate="chrome124",
        timeout=120,
    )
    resp.raise_for_status()
    rows = list(csv.reader(io.StringIO(resp.text)))
    return [(d, v if v.strip() else ".") for d, v in rows[1:] if d]


class ReplayFred(FredClient):
    """Le vrai client ; seul `_get` lit l'export public au lieu de l'API."""

    def __init__(self, csv_by_id, cache, *, api_key="replay", mute=()):
        super().__init__(api_key=api_key, cache=cache)
        self._csv = csv_by_id
        self._mute = set(mute)

    async def _get(self, endpoint, params, cache_namespace, cache_id, ttl_key, *, use_cache=True):
        assert endpoint == "/series/observations", endpoint
        sid = params["series_id"]
        if sid in self._mute:
            return None
        rows = list(reversed(self._csv[sid]))  # sort_order=desc
        rows = rows[: int(params["limit"])]
        return {"observations": [{"date": d, "value": v} for d, v in rows]}


async def make_app(csv_by_id, **kw):
    cache = Cache()
    await cache.connect()
    app = FastAPI()
    app.include_router(routes.router)
    app.state.cache = cache
    app.state.fred = ReplayFred(csv_by_id, cache, **kw)
    return app


async def get(app, key, expected=200):
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://exemple") as c:
        r = await c.get(f"/api/v1/macro/us/series/{key}/detail", timeout=180)
    assert r.status_code == expected, (key, r.status_code, r.text[:200])
    return r.json()


def ids_for(key):
    ids = [FredClient.SERIES[key]]
    if key in mld.CURVE_SPREADS:
        ids.append(mld.RECESSION_SERIES)
    if key in mld.LONG_MONTHLY:
        ids.append(mld.LONG_MONTHLY[key])
    if key == mld.APPROX_REAL_KEY:
        ids.extend(mld.APPROX_REAL_SERIES)
    return ids


async def main(out_path):
    keys = [*REAL, *(k for k, _ in SIMULATED.values())]
    wanted = sorted({sid for k in keys for sid in ids_for(k)})
    csv_by_id = {sid: read_fredgraph(sid) for sid in wanted}
    out = {
        "_provenance": (
            "route reelle /api/v1/macro/us/series/{key}/detail du back (main apres #1510), vrai "
            "FredClient, seul _get remplace : chaque serie lue sur l'export public fredgraph.csv "
            "le 2026-12-30 (pas de cle FRED sur le poste). REELS : " + ", ".join(REAL) + ". "
            "SIMULES : USREC_MUET (SPREAD_10Y_3M, USREC muette), MENSUEL_MUET (MOODYS_BAA, BAA "
            "muette), SERIE_MUETTE (EFFR, la serie muette), SANS_CLE (client sans cle). "
            "HORS_PANNEAU : le 422 reel sur VIX. Voir gen_macro_series_detail_2026_12_30.py"
        ),
        "series_read": wanted,
    }
    app = await make_app(csv_by_id)
    for key in REAL:
        out[key] = await get(app, key)
    for name, (key, mute) in SIMULATED.items():
        out[name] = await get(await make_app(csv_by_id, mute=mute), key)
    out["SANS_CLE"] = await get(await make_app(csv_by_id, api_key=None), "TREASURY_10Y")
    out["HORS_PANNEAU"] = await get(app, "VIX", expected=422)
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, separators=(",", ":"))
    for key in REAL:
        d = out[key]["data"]
        p = d["percentile"]
        print(
            key, d["series_id"], d["first_date"], d["last_date"], d["last_value"], d["sampling"],
            len(d["points"]), len(d["gaps"]), p["full"]["rank"],
            p["last_10y"] and p["last_10y"]["rank"],
            d["episodes_below_zero"] and len(d["episodes_below_zero"]["episodes"]),
            d["monthly_long"] and d["monthly_long"].get("months"),
            d["approx_real_rate"] and d["approx_real_rate"].get("months"),
        )
    for name in (*SIMULATED, "SANS_CLE", "HORS_PANNEAU"):
        print(name, json.dumps(out[name], ensure_ascii=True)[:160])


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1]))
