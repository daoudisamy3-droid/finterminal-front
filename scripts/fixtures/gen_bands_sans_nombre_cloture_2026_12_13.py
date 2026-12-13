"""Produit `scripts/fixtures/bands_sans_nombre_cloture_2026_12_13.json` du front (F124).

Copie ici pour la tracabilite ; il ne tourne PAS depuis le front. Lance depuis
la racine de `finterminal-back` (`main` apres `#1070`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

La VRAIE route `/api/v1/ticker/{s}/valuation-bands` (historique entier : le
dernier exercice chiffre de BSX date de 2019), application montee dans le
processus, vrais clients SEC (contact du poste) et Yahoo. Rien n'est ecrit a la
main. BSX (aucun multiple courant), KO (meme code, simple repli de base).
`data.definitions` est retire (volume, non lu).
"""

import json
import os
import sys

sys.path.insert(0, os.getcwd())

from fastapi.testclient import TestClient  # noqa: E402

from app.db.database import get_db  # noqa: E402
from app.main import app  # noqa: E402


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


async def db():
    yield Session()


def main(out_path):
    app.dependency_overrides[get_db] = db
    out = {"_provenance": (
        "vraie route valuation-bands du back (main apres #1070), application montee dans le "
        "processus, vrais SEC et Yahoo ; sans data.definitions ; lu le 2026-12-13")}
    with TestClient(app) as client:
        for symbol in ("BSX", "KO"):
            r = client.get(f"/api/v1/ticker/{symbol}/valuation-bands")
            r.raise_for_status()
            body = r.json()
            body["data"].pop("definitions", None)
            out[symbol] = body
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=2)
    for symbol in ("BSX", "KO"):
        data = out[symbol]["data"]
        print(symbol, data["current"]["reason"], data.get("market_value_share_basis_reason"),
              [h["year"] for h in data["history"] if h["market_value_of_equity"]][:2])


if __name__ == "__main__":
    main(sys.argv[1])
