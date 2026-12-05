"""Produit `scripts/fixtures/tear_sheet_inities_2026_12_05.json` du front (F71).

Copie ici pour la tracabilite ; il ne tourne PAS depuis le front. Lance depuis
la racine de `finterminal-back` (`main` apres `#876`, `shape_version` 5) :

    .venv/Scripts/python <ce fichier> <chemin du json>

Meme montage que `gen_tear_sheet_pe_2026_12_05.py` : la VRAIE route, application
entiere montee dans le processus, vrai `YFinanceService` (reseau). Cas : EOG (la
part des inities, vide avant `#876`) et OXY (Yahoo y compte un gros
actionnaire). Rien n'est ecrit a la main.
"""

import json
import os
import sys

sys.path.insert(0, os.getcwd())

from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402

PANEL = ("EOG", "OXY")


def main(out_path):
    out = {"_provenance": (
        "vraie route /api/v1/ticker/{s}/tear-sheet du back (main apres #876), application "
        "montee dans le processus, vrai YFinanceService ; poste sans FMP ni SEC ; lu le 2026-12-05")}
    with TestClient(app) as client:
        for symbol in PANEL:
            r = client.get(f"/api/v1/ticker/{symbol}/tear-sheet")
            out[symbol] = {"http_status": r.status_code, "body": r.json()}
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=2)
    for k, v in out.items():
        if k == "_provenance":
            continue
        d = v["body"].get("data")
        print(k, v["http_status"], None if not d else (d["shape_version"], d["coverage"],
                                                       d["rubrics"]["consensus_ownership"]["insiders_pct"]))


if __name__ == "__main__":
    main(sys.argv[1])
