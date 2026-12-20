"""Produit `scripts/fixtures/pairs_douze_mois_2026_12_20.json` du front (F154).

Copie ici pour la tracabilite ; il ne tourne PAS depuis le front. Lance depuis
la racine de `finterminal-back` (`main` apres D228-2, `#1283`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

La VRAIE route `/api/v1/ticker/{s}/relative-valuation`, application montee dans
le processus, vrais clients SEC et Yahoo. Le poste n'a pas la base : la LISTE
des pairs (`/peers`, lue en base) est remplacee par celle que la production a
servie au MCP le 2026-12-20, et le secteur par celui qu'elle a servi. Le bloc
`selection` n'est donc pas servi (null). Les multiples, leurs medianes, les
pairs sortis (`peers_left_out`) et `target_reason` sont calcules par le back.
Rien n'est ecrit a la main.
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
    "EOG": ("Energy", ["OXY", "FANG", "DVN", "EQT", "EXE", "PR", "OVV", "APA", "RRC", "AR"]),
    "PODD": ("Health Care", ["GMED", "PEN", "BAX", "TFX", "SOLV", "HAE", "GKOS", "MMED", "MMSI", "ICUI"]),
    "KO": ("Consumer Staples", ["PEP", "MNST", "KDP"]),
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
        "vraie route /api/v1/ticker/{s}/relative-valuation du back (main apres #1283), application "
        "montee dans le processus, vrais SEC et Yahoo ; liste des pairs et secteur recopies du MCP "
        "(poste sans base), selection null ; lu le 2026-12-20")}
    with TestClient(app) as client:
        for symbol, (sector, _) in PANEL.items():
            Session.sector = sector
            for _ in range(5):
                r = client.get(f"/api/v1/ticker/{symbol}/relative-valuation")
                if r.status_code != 503:
                    break
            out[symbol] = {"http_status": r.status_code, "body": r.json()}
    with open(out_path, "w", encoding="utf-8", newline="\n") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=1)
    for symbol in PANEL:
        v = out[symbol]
        d = v["body"].get("data")
        print(symbol, v["http_status"])
        ttm = ((d or {}).get("peers") or {}).get("ttm") or {}
        print("  fenetre cible", (ttm.get("window_ends") or {}).get("target"))
        for name, b in (ttm.get("multiples") or {}).items():
            print("  ", name, b["target"], b.get("target_reason"), b["premium_pct"], b["reason"],
                  b.get("peers_left_out"))


if __name__ == "__main__":
    main(sys.argv[1])
