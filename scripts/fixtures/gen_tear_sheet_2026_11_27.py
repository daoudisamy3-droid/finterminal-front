"""Produit `scripts/fixtures/tear_sheet_2026_11_27.json` du front (F24).

Copie ici pour la tracabilite ; il ne tourne PAS depuis le front. Lance depuis
la racine de `finterminal-back` (`main` apres `#593`, `shape_version` 2) :

    .venv/Scripts/python <ce fichier> <chemin du json>

Meme montage que `gen_tear_sheet_2026_11_17.py` : la VRAIE route, application
entiere montee dans le processus, vrai `YFinanceService` (reseau). Cas : TTAN et
6525.T, dont l'historique est trop court pour le GARCH (404 `out_of_coverage`
relaye comme raison, hors de `tools_unavailable`). Rien n'est ecrit a la main.
"""

import json
import os
import sys

sys.path.insert(0, os.getcwd())

from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402

PANEL = ("TTAN", "6525.T")


def main(out_path):
    out = {"_provenance": (
        "vraie route /api/v1/ticker/{s}/tear-sheet du back (main apres #593), application "
        "montee dans le processus, vrai YFinanceService ; poste sans FMP ; lu le 2026-11-27")}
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
        print(k, v["http_status"], None if not d else (d["coverage"], d["tools_unavailable"],
                                                       d["rubrics"]["risk"]["volatility"],
                                                       d["tools"]["ticker_volatility"]))


if __name__ == "__main__":
    main(sys.argv[1])
