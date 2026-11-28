"""Produit `scripts/fixtures/dividendes_non_lus_2026_11_28.json` du front (F38).

Copie dans le front pour la tracabilite ; il ne tourne PAS depuis le front.
Lance depuis la racine de `finterminal-back` (`main`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

Les corps sortent de la VRAIE route `GET /api/v1/ticker/{symbol}/dividends-splits`
montee dans FastAPI et appelee par `TestClient`. Les pannes sont provoquees par des
services de remplacement (aucun reseau) : les deux sources en echec, puis FMP qui
ne repond que pour l'une des deux jambes (l'autre sort alors a `null`).
"""

import json
import os
import sys

sys.path.insert(0, os.getcwd())

from fastapi import FastAPI  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from app.exceptions import SourceUnavailableError  # noqa: E402
from app.routes.ticker import router  # noqa: E402


async def panne(symbol):
    raise SourceUnavailableError("fmp", "panne simulee")


async def dividendes(symbol):
    return [{"date": "2026-10-16", "adjDividend": 1.02, "dividend": 1.02}]


async def splits(symbol):
    return [{"date": "2005-06-01", "numerator": 2, "denominator": 1}]


class Source:
    def __init__(self, div, spl):
        self.get_dividends_history = div
        self.get_splits_history = spl
        self.get_dividends = div
        self.get_splits = spl


CAS = {
    "deux_sources_en_panne": Source(panne, panne),
    "jambe_dividendes_absente": Source(panne, splits),
    "jambe_splits_absente": Source(dividendes, panne),
}


def main(out_path):
    out = {"_provenance": (
        "corps par la vraie route /api/v1/ticker/{symbol}/dividends-splits du back (main), "
        "sources remplacees pour provoquer les pannes, aucun reseau"
    )}
    for nom, fmp in CAS.items():
        app = FastAPI()
        app.include_router(router)
        app.state.fmp = fmp
        app.state.edgar = None
        app.state.yfinance = Source(panne, panne)
        resp = TestClient(app).get("/api/v1/ticker/EOG/dividends-splits")
        out[nom] = {"status": resp.status_code, "body": resp.json()}
        print(nom, resp.status_code, resp.json())
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=1)


if __name__ == "__main__":
    main(sys.argv[1])
