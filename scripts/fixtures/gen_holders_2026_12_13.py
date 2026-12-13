"""Produit `scripts/fixtures/holders_2026_12_13.json` du front (F126).

Copie ici pour la tracabilite ; il ne tourne PAS depuis le front. Lance depuis
la racine de `finterminal-back` (`main`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

La VRAIE route, application entiere montee dans le processus, vrai
`YFinanceService` (reseau). PODD : la part des institutions depasse 100 % ;
EOG : elle reste en dessous. Les listes de detenteurs sont retirees (seul
l'agregat sert). Rien n'est ecrit a la main.
"""

import json
import os
import sys

sys.path.insert(0, os.getcwd())

from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402

PANEL = ("PODD", "EOG")


def main(out_path):
    out = {"_provenance": (
        "vraie route /api/v1/ticker/{s}/holders du back (main), application montee dans le "
        "processus, vrai YFinanceService ; poste sans base ; listes de detenteurs retirees ; "
        "lu le 2026-12-13")}
    with TestClient(app) as client:
        for symbol in PANEL:
            r = client.get(f"/api/v1/ticker/{symbol}/holders")
            body = r.json()
            if isinstance(body.get("data"), dict):
                body["data"]["top_holders"] = []
                body["data"]["top_mutual_funds"] = []
            out[symbol] = {"http_status": r.status_code, "body": body}
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=2)
    for k, v in out.items():
        if k == "_provenance":
            continue
        d = v["body"].get("data") or {}
        sys.stdout.write(f"{k} {v['http_status']} {d.get('aggregate')}\n")


if __name__ == "__main__":
    main(sys.argv[1])
