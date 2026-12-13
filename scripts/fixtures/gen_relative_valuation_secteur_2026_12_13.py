"""Produit `scripts/fixtures/relative_valuation_secteur_2026_12_13.json` du front (F127).

Copie ici pour la tracabilite ; il ne tourne PAS depuis le front. Lance depuis
la racine de `finterminal-back` (`main` apres `#1077`, D167) :

    .venv/Scripts/python <ce fichier> <chemin du json> <dossier des CSV>

La VRAIE route `/api/v1/ticker/ADBE/relative-valuation`, application montee dans
le processus, vrais clients SEC (contact du poste) et Yahoo. Le poste n'a pas la
base : les secteurs sont lus dans les CSV `NMS`, `NYQ`, `NGM` et `NCM` de
FinanceDatabase (MIT, la source de la table `universe`), la liste des pairs est
celle que le MCP a servie le 2026-12-13, `selection` est donc null. Les
effectifs du secteur ne sont pas ceux de la production. `data.definitions` est
garde, rien n'est ecrit a la main.
"""

import csv
import json
import os
import sys
from types import SimpleNamespace

sys.path.insert(0, os.getcwd())

from fastapi.testclient import TestClient  # noqa: E402

from app.db.database import get_db  # noqa: E402
from app.main import app  # noqa: E402
from app.routes import ticker  # noqa: E402

PEERS = "CDNS SNPS NOW INTU SNOW CRM ADSK VEEV CRWD TWLO".split()
SECTOR = "Information Technology"


def universe_rows(folder):
    rows = {}
    for name in ("NMS", "NYQ", "NGM", "NCM"):
        with open(os.path.join(folder, f"{name}.csv"), encoding="utf-8", newline="") as fh:
            for record in csv.DictReader(fh):
                if record.get("symbol") and record.get("sector"):
                    rows[record["symbol"]] = record["sector"]
    return list(rows.items())


class Result:
    def __init__(self, rows):
        self.rows = rows

    def scalar_one_or_none(self):
        return SECTOR

    def all(self):
        return self.rows

    def scalars(self):
        return Result([])


class Session:
    rows = []

    async def execute(self, statement, *_args, **_kwargs):
        text = str(statement)
        wanted = "universe.symbol" in text and "universe.sector" in text
        return Result(self.rows if wanted else [])


async def peers(_symbol, _session):
    return SimpleNamespace(data=[SimpleNamespace(symbol=s) for s in PEERS], selection=None)


async def db():
    yield Session()


def main(out_path, folder):
    Session.rows = universe_rows(folder)
    ticker.get_peers = peers
    app.dependency_overrides[get_db] = db
    with TestClient(app) as client:
        r = client.get("/api/v1/ticker/ADBE/relative-valuation")
        r.raise_for_status()
        body = r.json()
    out = {
        "_provenance": (
            "vraie route relative-valuation du back (main apres #1077), application montee dans "
            "le processus, vrais SEC et Yahoo ; poste sans base : secteurs des CSV FinanceDatabase "
            "NMS, NYQ, NGM et NCM, liste des pairs recopiee du MCP, selection null ; lu le 2026-12-13"
        ),
        "ADBE": body,
    }
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=2)
    for name, m in body["data"]["sector"]["metrics"].items():
        print(name, m["value"], m["n"], m["percentile"], m["reason"])


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
