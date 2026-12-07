"""Produit `scripts/fixtures/relative_valuation_2026_12_05.json` du front (F66).

Copie ici pour la tracabilite ; il ne tourne PAS depuis le front. Lance depuis
la racine de `finterminal-back` (`main` apres `#870`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

La VRAIE route `/api/v1/ticker/{s}/relative-valuation`, application montee dans
le processus, vrais clients SEC et Yahoo. Le poste n'a pas la base : la LISTE
des pairs (`/peers`, lue en base) est remplacee par celle que la production a
servie au MCP le 2026-12-05, et le secteur par celui qu'elle a servi. Le bloc
`selection` n'est donc pas servi (null) et les cadres sectoriels sont ceux que
la route rend sans base. Les multiples, leurs medianes et `target_reason` sont
calcules par le back. Rien n'est ecrit a la main.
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

PANEL = {
    "TTAN": ("Information Technology",
             ["ACIW", "AGYS", "ALRM", "AMPL", "APPF", "APPN", "ASAN", "AUR", "AVPT", "BILL"]),
    "MPWR": ("Information Technology",
             ["ADI", "ALAB", "CBRS", "CRDO", "ENTG", "FSLR", "GFS", "KLAC", "LSCC", "MCHP"]),
    "RIO": ("Materials", ["BGL", "GMTL", "GSM", "LZM"]),
}


class Result:
    def __init__(self, sector):
        self.sector = sector

    def scalar_one_or_none(self):
        return self.sector

    def all(self):
        return []

    def scalars(self):
        return self


class Session:
    sector = None

    async def execute(self, *_args, **_kwargs):
        return Result(self.sector)


async def peers(symbol, _session):
    return SimpleNamespace(
        data=[SimpleNamespace(symbol=s) for s in PANEL[symbol.upper()][1]], selection=None)


async def db():
    yield Session()


def main(out_path):
    ticker.get_peers = peers
    app.dependency_overrides[get_db] = db
    out = {"_provenance": (
        "vraie route /api/v1/ticker/{s}/relative-valuation du back (main apres #870), application "
        "montee dans le processus, vrais SEC et Yahoo ; liste des pairs et secteur recopies du MCP "
        "(poste sans base), selection null ; lu le 2026-12-05")}
    with TestClient(app) as client:
        for symbol, (sector, _) in PANEL.items():
            Session.sector = sector
            r = client.get(f"/api/v1/ticker/{symbol}/relative-valuation")
            out[symbol] = {"http_status": r.status_code, "body": r.json()}
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=2)
    for symbol in PANEL:
        v = out[symbol]
        d = v["body"].get("data")
        print(symbol, v["http_status"])
        if d:
            for name, b in d["peers"]["multiples"].items():
                print("  ", name, b["target"], b.get("target_reason"), b["premium_pct"], b["reason"])
        else:
            print(v["body"])


if __name__ == "__main__":
    main(sys.argv[1])
