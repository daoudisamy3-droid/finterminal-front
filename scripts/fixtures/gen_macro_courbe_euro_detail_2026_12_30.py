"""Produit `scripts/fixtures/macro_courbe_euro_detail_2026_12_30.json` du front (F186).

Copie ici pour la tracabilite ; il ne tourne PAS depuis le front. Lance depuis
la racine de `finterminal-back` (`main` apres `#1515`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

La VRAIE route `GET /api/v1/macro/eu/curve/{variante}/{cle}/detail`
(`app/routes/macro.py`) est montee avec le VRAI routeur et le VRAI `EcbClient`
(flux YC de la BCE, lu en ligne), et `euro_curve_detail.build` de
l'application. Rien n'est ecrit a la main.

Cas REELS : aaa/10Y, all_ratings/10Y, aaa/3M (la plus lourde, sous zero),
aaa/10Y_2Y et all_ratings/10Y_3M (episodes sous zero). Cas SIMULES, nommes dans
`_provenance` :
  BCE_MUETTE    le client BCE ne repond pas (`get_curve_series_history` rend None) ;
  SANS_CLIENT   aucun client BCE sur l'application (`ecb_unavailable`).
Et HORS_PANNEAU : la route reelle repond 422 sur `aaa/VIX` (corps garde tel quel).
"""

import asyncio
import json
import os
import sys

sys.path.insert(0, os.getcwd())

import httpx  # noqa: E402
from fastapi import FastAPI  # noqa: E402

from app.cache import Cache  # noqa: E402
from app.routes import macro as routes  # noqa: E402
from app.services.ecb import EcbClient  # noqa: E402

REAL = (("aaa", "10Y"), ("all_ratings", "10Y"), ("aaa", "3M"), ("aaa", "10Y_2Y"), ("all_ratings", "10Y_3M"))


class MuteEcb(EcbClient):
    async def get_curve_series_history(self, full_key, start, end):
        return None


async def make_app(ecb_class=EcbClient, with_ecb=True):
    cache = Cache()
    await cache.connect()
    app = FastAPI()
    app.include_router(routes.router)
    app.state.cache = cache
    if with_ecb:
        app.state.ecb = ecb_class(cache=cache)
    return app


async def get(app, variant, key, expected=200):
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://exemple") as c:
        r = await c.get(f"/api/v1/macro/eu/curve/{variant}/{key}/detail", timeout=300)
    assert r.status_code == expected, (variant, key, r.status_code, r.text[:200])
    return r.json()


async def main(out_path):
    app = await make_app()
    out = {
        "_provenance": (
            "route reelle /api/v1/macro/eu/curve/{variante}/{cle}/detail du back (main apres #1515), "
            "vrai EcbClient lu en ligne sur le flux YC de la BCE le 2026-12-30. REELS : "
            + ", ".join(f"{v}/{k}" for v, k in REAL)
            + ". SIMULES : BCE_MUETTE (client BCE sans reponse), SANS_CLIENT (pas de client BCE). "
            "HORS_PANNEAU : le 422 reel sur aaa/VIX. Voir gen_macro_courbe_euro_detail_2026_12_30.py"
        ),
    }
    for variant, key in REAL:
        out[f"{variant}/{key}"] = await get(app, variant, key)
    out["BCE_MUETTE"] = await get(await make_app(MuteEcb), "aaa", "10Y")
    out["SANS_CLIENT"] = await get(await make_app(with_ecb=False), "aaa", "10Y")
    out["HORS_PANNEAU"] = await get(app, "aaa", "VIX", expected=422)
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, separators=(",", ":"))
    for variant, key in REAL:
        d = out[f"{variant}/{key}"]["data"]
        print(
            variant, key, d["first_date"], d["last_date"], d["last_value"], len(d["points"]),
            d["percentile"]["full"]["rank"], d["episodes_below_zero"] and len(d["episodes_below_zero"]["episodes"]),
        )
    for name in ("BCE_MUETTE", "SANS_CLIENT", "HORS_PANNEAU"):
        print(name, json.dumps(out[name], ensure_ascii=True)[:160])


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1]))
