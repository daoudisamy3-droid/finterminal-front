"""Produit `scripts/fixtures/macro_profits_incertitude_2026_12_30.json` du front (F185).

Copie ici pour la tracabilite ; il ne tourne PAS depuis le front. Lance depuis
la racine de `finterminal-back` (`main` apres `#1515`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

Meme montage que `gen_macro_series_detail_levels_2026_12_30.py` (F184) : les
VRAIES routes `GET /api/v1/macro/us/extended?groups=...` et
`GET /api/v1/macro/us/series/{key}/detail`, le VRAI routeur, le VRAI
`FredClient` et son cache. Seul l'appel HTTP (`FredClient._get`) est remplace,
le poste n'ayant pas de `FRED_API_KEY` :

- une serie : export public `fredgraph.csv?id=<SERIE>` (plus recentes d'abord,
  coupees a `limit`, case vide rendue « . ») ;
- une lecture ALFRED (profits, series revisees) : millesimes releves sur
  `alfred.stlouisfed.org/series/downloaddata?seid=<SERIE>`, valeurs lues par
  `alfredgraph.csv` (douze colonnes au plus, chaque colonne verifiee presente).

Tout est REEL, rien n'est simule :
  EXTENDED   les trois groupes `profits`, `uncertainty`, `uncertainty_topics`
             (19 series), tels que la page Macro les lit.
  DETAIL     sept series en detail : CORPORATE_PROFITS_ADJUSTED (trimestrielle,
             Md$, tendance, revisee), POLICY_UNCERTAINTY (mensuelle, un rang),
             POLICY_UNCERTAINTY_DAILY (quotidienne 7 j/7, courbe a la semaine),
             POLICY_UNCERTAINTY_NEWS (depuis 1900, tendance), GLOBAL_UNCERTAINTY_PPP
             (tendance), EPU_SOVEREIGN_DEBT et EPU_FINREG (zeros reels : pas de %).
"""

import asyncio
import csv
import io
import json
import os
import re
import sys

sys.path.insert(0, os.getcwd())

import httpx  # noqa: E402
from curl_cffi import requests as cffi  # noqa: E402
from fastapi import FastAPI  # noqa: E402

from app.cache import Cache  # noqa: E402
from app.routes import macro as routes  # noqa: E402
from app.services.fred import FredClient  # noqa: E402

GROUPS = ("profits", "uncertainty", "uncertainty_topics")
DETAIL = (
    "CORPORATE_PROFITS_ADJUSTED", "POLICY_UNCERTAINTY", "POLICY_UNCERTAINTY_DAILY",
    "POLICY_UNCERTAINTY_NEWS", "GLOBAL_UNCERTAINTY_PPP", "EPU_SOVEREIGN_DEBT", "EPU_FINREG",
)
ALFRED_COLUMNS = 12


def _text(url):
    resp = cffi.get(url, impersonate="chrome124", timeout=180)
    resp.raise_for_status()
    return resp.text


def read_fredgraph(series_id):
    rows = list(csv.reader(io.StringIO(_text(f"https://fred.stlouisfed.org/graph/fredgraph.csv?id={series_id}"))))
    return [(d, v if v.strip() else ".") for d, v in rows[1:] if d]


def realtime_rows(series_id, obs_date):
    """Les lignes ALFRED d'une observation : une par millesime qui la publie ou la change."""
    page = _text(f"https://alfred.stlouisfed.org/series/downloaddata?seid={series_id}")
    candidates = sorted(d for d in set(re.findall(r"\b(\d{4}-\d{2}-\d{2})\b", page)) if d >= obs_date)
    values = []
    for i in range(0, len(candidates), ALFRED_COLUMNS):
        chunk = candidates[i : i + ALFRED_COLUMNS]
        url = (
            "https://alfred.stlouisfed.org/graph/alfredgraph.csv?id="
            + ",".join([series_id] * len(chunk))
            + "&vintage_date="
            + ",".join(chunk)
        )
        table = list(csv.reader(io.StringIO(_text(url))))
        header = table[0]
        wanted = [f"{series_id}_{d.replace('-', '')}" for d in chunk]
        assert header[1:] == wanted, (header, wanted)  # plafond muet de colonnes : refuse
        line = next((r for r in table[1:] if r and r[0] == obs_date), None)
        for j, d in enumerate(chunk):
            values.append((d, (line[j + 1].strip() if line else "") or None))
    rows, previous = [], None
    for d, v in values:
        if v is not None and v != previous:
            rows.append({"date": obs_date, "realtime_start": d, "realtime_end": "9999-12-31", "value": v})
        if v is not None:
            previous = v
    return rows


class ReplayFred(FredClient):
    """Le vrai client ; seul `_get` lit les exports publics au lieu de l'API."""

    def __init__(self, csv_by_id, cache):
        super().__init__(api_key="replay", cache=cache)
        self._csv = csv_by_id

    async def _get(self, endpoint, params, cache_namespace, cache_id, ttl_key, *, use_cache=True):
        assert endpoint == "/series/observations", endpoint
        assert set(params) <= {"series_id", "sort_order", "limit", "realtime_start", "realtime_end",
                               "observation_start"}, params
        sid = params["series_id"]
        if "realtime_start" in params:
            rows = realtime_rows(sid, params["observation_start"])
            return {"count": len(rows), "observations": rows}
        assert "observation_start" not in params, params  # aucune fenetre : desc + limit suffit
        rows = list(reversed(self._csv[sid]))  # sort_order=desc
        rows = rows[: int(params["limit"])]
        return {"observations": [{"date": d, "value": v} for d, v in rows]}


async def main(out_path):
    cache = Cache()
    await cache.connect()
    app = FastAPI()
    app.include_router(routes.router)
    app.state.cache = cache
    # Les series des trois groupes : celles que la route etendue demandera.
    from app.services import macro_extended as mx

    group_keys = [k for g in GROUPS for k in mx.GROUPS[g]]
    wanted = sorted({FredClient.SERIES[k] for k in (*DETAIL, *group_keys)})
    csv_by_id = {sid: read_fredgraph(sid) for sid in wanted}
    app.state.fred = ReplayFred(csv_by_id, cache)

    transport = httpx.ASGITransport(app=app)
    out = {
        "_provenance": (
            "routes reelles /api/v1/macro/us/extended?groups=profits,uncertainty,uncertainty_topics et "
            "/api/v1/macro/us/series/{key}/detail du back (main apres #1515), vrai FredClient, seul _get "
            "remplace : chaque serie lue sur l'export public fredgraph.csv, chaque lecture ALFRED sur "
            "alfredgraph.csv, le 2026-12-30 (pas de cle FRED sur le poste). Tout est reel. "
            "Voir gen_macro_profits_incertitude_2026_12_30.py"
        ),
        "series_read": wanted,
    }
    async with httpx.AsyncClient(transport=transport, base_url="http://exemple") as c:
        r = await c.get("/api/v1/macro/us/extended", params={"groups": ",".join(GROUPS)}, timeout=600)
        assert r.status_code == 200, r.text[:300]
        out["EXTENDED"] = r.json()
        for key in DETAIL:
            r = await c.get(f"/api/v1/macro/us/series/{key}/detail", timeout=600)
            assert r.status_code == 200, (key, r.status_code, r.text[:200])
            out[key] = r.json()
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, separators=(",", ":"))
    for g in GROUPS:
        grp = out["EXTENDED"]["data"][g]
        print(g, grp["status"], len(grp["indicators"]))
    for key in DETAIL:
        d = out[key]["data"]
        p = d["percentile"]
        rev = d["revisions"]
        print(
            key, d["series_id"], d["first_date"], d["last_date"], d["last_value"], d["change_unit"],
            d["change_pct_unavailable_reason"], d["percentile_rule"], p and p["full"]["rank"],
            len(d["gaps"]), d["missing_values"] and d["missing_values"]["count"],
            rev and json.dumps(rev["last_value"]),
        )


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1]))
