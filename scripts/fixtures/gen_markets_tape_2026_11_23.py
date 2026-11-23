"""Produit `scripts/fixtures/markets_tape_2026_11_23.json` du front (F3-e).

Copie ici pour la tracabilite ; il ne tourne PAS depuis le front. Lance depuis
la racine de `finterminal-back` (`main` apres `#488`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

Les corps sortent des VRAIES routes `GET /api/v1/markets/indices`, `/forex` et
`/commodities` (celles que le bandeau lit), application entiere montee dans le
processus (`TestClient(app.main.app)`) avec le vrai `YFinanceService` (reseau).
Rien n'est ecrit a la main.

Cas `*_none` : la meme route montee seule, sans aucune source (`yfinance` et
`twelvedata` absents de `app.state`), cache vide. C'est le corps que la route
rend quand aucune source ne repond (`source: "none"`, `data` vide, 200).

Les `sparkline_30d` sont retirees du gel (le bandeau ne les lit pas) : seul ce
champ est retire, les autres restent tels que servis.
"""

import json
import os
import sys

sys.path.insert(0, os.getcwd())

from fastapi import FastAPI  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from app.cache import Cache  # noqa: E402
from app.main import app  # noqa: E402
from app.routes.markets import router  # noqa: E402

KINDS = ("indices", "forex", "commodities")


def _strip(body):
    data = body.get("data")
    if isinstance(data, dict):
        body = dict(body)
        body["data"] = {
            k: ({f: x for f, x in v.items() if f != "sparkline_30d"} if isinstance(v, dict) else v)
            for k, v in data.items()
        }
    return body


def main(out_path):
    out = {"_provenance": (
        "vraies routes /api/v1/markets/indices|forex|commodities du back (main apres #488), "
        "application montee dans le processus, vrai YFinanceService, lu le 2026-11-23 ; "
        "sparkline_30d retiree (non lue par le bandeau). *_none : meme route montee seule "
        "sans aucune source, cache vide")}
    with TestClient(app) as client:
        for kind in KINDS:
            r = client.get(f"/api/v1/markets/{kind}")
            out[kind] = {"http_status": r.status_code, "body": _strip(r.json())}

    bare = FastAPI()
    bare.include_router(router)
    bare.state.cache = Cache()
    bare.state.yfinance = None
    bare.state.twelvedata = None
    with TestClient(bare) as client:
        for kind in KINDS:
            r = client.get(f"/api/v1/markets/{kind}")
            out[f"{kind}_none"] = {"http_status": r.status_code, "body": r.json()}

    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=1)
    for k, v in out.items():
        if k == "_provenance":
            continue
        b = v["body"]
        d = b.get("data") or {}
        print(k, v["http_status"], b.get("source"), len(d), list(d)[:14])


if __name__ == "__main__":
    main(sys.argv[1])
