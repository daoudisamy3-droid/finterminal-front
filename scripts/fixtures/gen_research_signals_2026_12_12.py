"""Produit `scripts/fixtures/research_signals_2026_12_12.json` du front.

Copié ici pour la traçabilité ; il ne tourne PAS depuis le front. Lancé depuis
la racine de `finterminal-back` (`main` au 2026-12-12) :

    .venv/Scripts/python <ce fichier> <chemin du json>

Tous les corps sortent des VRAIES routes `GET /api/v1/research/signals` et
`/signals/{acronym}` (`app/routes/research.py`), montées dans FastAPI et appelées
par `TestClient` (validation des paramètres comprise). Le catalogue est lu UNE
fois par le VRAI `ResearchSignalsClient` (réseau réel, sans clé) puis rejoué :

- `first` : la première page (50) ; `second` : `offset=50` ;
- `placebo` : `kind=Placebo` ; `strict` : `min_t_stat=3` ;
- `search` : `q=accrual` ; `none` : une recherche qui ne trouve rien ;
- `sheet_accruals` : une fiche avec t-stat ; `sheet_bm` : une fiche sans t-stat ;
- `sheet_unknown` : acronyme inconnu (404) ;
- `down` : la source muette ; `sheet_down` : la fiche quand la source est muette.
"""

import asyncio
import json
import os
import sys

sys.path.insert(0, os.getcwd())

from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.cache import Cache
from app.routes import research
from app.services.research_signals import ResearchSignalsClient


class Replay:
    def __init__(self, payload):
        self._payload = payload

    async def get_catalogue(self):
        return self._payload


async def read_catalogue():
    cache = Cache()
    await cache.connect()
    client = ResearchSignalsClient(cache=cache)
    payload = await client.get_catalogue()
    await client.close()
    return payload


def main(out_path):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    catalogue = asyncio.run(read_catalogue())
    assert catalogue is not None, "catalogue illisible"

    app = FastAPI()
    app.include_router(research.router)
    tc = TestClient(app)

    def get(path, **params):
        response = tc.get(f"/api/v1/research{path}", params=params)
        return response.json()

    app.state.research_signals = Replay(catalogue)
    payload = {
        "_provenance": (
            "routes reelles du back (research.list_signals et get_signal) via FastAPI TestClient, "
            "vrai ResearchSignalsClient, reseau reel le 2026-12-12 ; variantes rejouees sur le "
            "catalogue lu ; voir gen_research_signals_2026_12_12.py"
        ),
        "first": get("/signals"),
        "second": get("/signals", offset=50),
        "placebo": get("/signals", kind="Placebo"),
        "strict": get("/signals", min_t_stat=3),
        "search": get("/signals", q="accrual"),
        "none": get("/signals", q="zzzz introuvable"),
        "sheet_accruals": get("/signals/Accruals"),
        "sheet_bm": get("/signals/BM"),
    }
    unknown = tc.get("/api/v1/research/signals/PasUnSignal")
    payload["sheet_unknown"] = {"status": unknown.status_code, "body": unknown.json()}
    app.state.research_signals = Replay(None)
    payload["down"] = get("/signals")
    payload["sheet_down"] = get("/signals/Accruals")

    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(payload, fh, ensure_ascii=False, separators=(",", ":"))

    d = payload["first"]["data"]
    print(d["dataset_last_modified"], d["summary"]["signals"], d["filtered"])
    for key in ("placebo", "strict", "search", "none"):
        print(key, payload[key]["data"]["filtered"])
    print(sorted({s["replication_quality"] or "-" for s in catalogue["entries"]}))
    print(sorted({s["stock_weight"] or "-" for s in catalogue["entries"]}))
    print(payload["sheet_accruals"]["data"]["signal"])
    print(payload["sheet_unknown"])


if __name__ == "__main__":
    main(sys.argv[1])
