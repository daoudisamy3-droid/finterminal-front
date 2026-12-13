"""Produit `scripts/fixtures/industry_recessions_2026_12_13.json` du front (F130).

Copie ici pour la tracabilite ; il ne tourne PAS depuis le front. Lance depuis
la racine de `finterminal-back` (`main` apres `#1089`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

La VRAIE route `GET /api/v1/markets/industry-recessions`
(`app/routes/discovery.py`) est montee avec le VRAI routeur et le VRAI
`FrenchClient` (reseau reel : la bibliotheque de French). Le poste n'a pas la
cle FRED : la serie `USREC` est lue par l'export public `fredgraph.csv` de la
meme serie, seul remplacement. Cas SIMULES, nommes dans `_provenance` :
  FRENCH_MUET  le telechargement de French echoue ;
  SANS_CLE     route sans service FRED.
"""

import asyncio
import json
import os
import sys
from datetime import date

sys.path.insert(0, os.getcwd())

import httpx  # noqa: E402
from curl_cffi import requests as curl  # noqa: E402
from fastapi import FastAPI  # noqa: E402

from app.cache import Cache  # noqa: E402
from app.routes import discovery as routes  # noqa: E402
from app.services.industry_recessions import FrenchClient  # noqa: E402


class FredPublic:
    api_key = "export-public"

    async def get_series_history(self, series, last_n=None):
        r = curl.get(
            f"https://fred.stlouisfed.org/graph/fredgraph.csv?id={series}",
            impersonate="chrome124",
            timeout=120,
        )
        assert r.status_code == 200, r.status_code
        rows = [line.split(",") for line in r.text.splitlines()[1:]]
        return [(date.fromisoformat(d), float(v)) for d, v in rows if v not in ("", ".")]


class Muet(FrenchClient):
    async def _download(self, url):
        return None


async def get(french, fred):
    app = FastAPI()
    app.include_router(routes.router)
    app.state.french = french
    app.state.fred = fred
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://exemple") as c:
        r = await c.get("/api/v1/markets/industry-recessions", timeout=300)
    assert r.status_code == 200, (r.status_code, r.text[:200])
    return r.json()


async def main(out_path):
    out = {"_provenance": (
        "route reelle /api/v1/markets/industry-recessions du back (main apres #1089), vrai "
        "FrenchClient (reseau reel, 2026-12-13), USREC par l'export public fredgraph.csv (pas de "
        "cle FRED sur le poste) ; FRENCH_MUET (telechargement en echec) et SANS_CLE (route sans "
        "FRED) SIMULES. Voir gen_industry_recessions_2026_12_13.py")}
    out["REEL"] = await get(FrenchClient(cache=Cache()), FredPublic())
    out["FRENCH_MUET"] = await get(Muet(cache=Cache()), FredPublic())
    out["SANS_CLE"] = await get(FrenchClient(cache=Cache()), None)
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, separators=(",", ":"))
    d = out["REEL"]["data"]
    health = next(i for i in d["industries"] if i["code"] == "Hlth")["windows"]["full"]
    print(len(d["recessions"]), d["coverage"], d["beyond_threshold_count"])
    print(health["market_subtracted"]["mean_pct"], health["market_subtracted"]["standard_error_pct"],
          health["market_model"]["mean_pct"], health["market_model"]["standard_error_pct"])
    print(json.dumps(d["not_measured"], ensure_ascii=True))
    print(out["FRENCH_MUET"], out["SANS_CLE"])


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1]))
