"""Produit `scripts/fixtures/ecart_capitalisation_2026_12_13.json` du front (F122).

Copie ici pour la tracabilite ; il ne tourne PAS depuis le front. Lance depuis
la racine de `finterminal-back` (`main` apres `#1064`, D163) :

    .venv/Scripts/python <ce fichier> <chemin du json>

Les VRAIES routes `/api/v1/ticker/{s}/valuation-bands?years=3` et
`/relative-valuation`, application montee dans le processus, vrais clients SEC
(contact du poste) et Yahoo. Rien n'est ecrit a la main. EG (rapport de deux),
NAVN (ecart inverse) et BSX (aucune capitalisation servie, raison). Le poste n'a
pas la base : la LISTE des pairs est remplacee par celle que le MCP
`ticker_peers` a servie le 2026-12-13, le bloc `selection` est donc null.
`data.definitions` et `data.sector` sont retires de `/relative-valuation`
(volume, non lus par le bloc).
"""

import json
import os
import sys
from types import SimpleNamespace

sys.path.insert(0, os.getcwd())

from fastapi.testclient import TestClient  # noqa: E402

from app.db.database import get_db  # noqa: E402
from app.main import app  # noqa: E402
from app.routes import ticker  # noqa: E402

PEERS = {
    "EG": "RNR AXS ACGL WTM SPNT HG",
    "NAVN": "ACIW AGYS ALRM AMPL APPF APPN ASAN AUR AVPT BILL",
    "BSX": "BDX MMM SYK RMD DXCM WST GKOS SOLV BAX PEN",
}


class Result:
    def scalar_one_or_none(self):
        return None

    def all(self):
        return []

    def scalars(self):
        return self


class Session:
    async def execute(self, *_args, **_kwargs):
        return Result()


async def peers(symbol, _session):
    return SimpleNamespace(
        data=[SimpleNamespace(symbol=s) for s in PEERS[symbol.upper()].split()], selection=None)


async def db():
    yield Session()


def main(out_path):
    ticker.get_peers = peers
    app.dependency_overrides[get_db] = db
    out = {"_provenance": (
        "vraies routes valuation-bands?years=3 et relative-valuation du back (main apres #1064), "
        "application montee dans le processus, vrais SEC et Yahoo ; relative-valuation sans "
        "data.definitions ni data.sector ; poste sans base : liste des pairs recopiee du MCP "
        "ticker_peers, selection null ; lu le 2026-12-13")}
    with TestClient(app) as client:
        for symbol in PEERS:
            entry = {}
            for key, path in (("bands", "valuation-bands?years=3"), ("relative", "relative-valuation")):
                r = client.get(f"/api/v1/ticker/{symbol}/{path}")
                r.raise_for_status()
                body = r.json()
                if key == "relative":
                    for drop in ("definitions", "sector"):
                        body["data"].pop(drop, None)
                entry[key] = body
            out[symbol] = entry
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=2)
    for symbol in PEERS:
        data = out[symbol]["bands"]["data"]
        print(symbol, data["current"].get("market_cap_check"))
        block = out[symbol]["relative"]["data"].get("peers") or {}
        print("  peers", (block.get("market_cap_checks") or {}).get("peers"))


if __name__ == "__main__":
    main(sys.argv[1])
