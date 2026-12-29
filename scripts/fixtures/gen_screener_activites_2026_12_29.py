"""Produit `scripts/fixtures/screener_activites_2026_12_29.json` du front (F175).

Copie ici pour la tracabilite ; il ne tourne PAS depuis le front. Lance depuis
la racine de `finterminal-back` (`main` apres `#1488`, lot 3-3c en production) :

    .venv/Scripts/python <ce fichier> <chemin du json>

La VRAIE route `/api/v1/screener/global`, application entiere montee dans le
processus, vrais services (reseau : screener mondial Yahoo et fiche yfinance de
chaque ligne). Aucun cas derive : chaque corps est une reponse de la route.

Sort en 3 sans rien ecrire si le cas qui fonde l'ecran manque : sur `region=sa`
avec `exclude_activities=msci`, au moins une banque retiree et nommee.
"""

import json
import os
import sys
from datetime import datetime, timezone

sys.path.insert(0, os.getcwd())

from fastapi.testclient import TestClient

from app.main import app as full_app

CASES = {
    "sa_msci": "/api/v1/screener/global?region=sa&exclude_activities=msci&limit=25",
    "sa_sp": "/api/v1/screener/global?region=sa&exclude_activities=sp&limit=25",
    "sa_sans_case": "/api/v1/screener/global?region=sa&limit=25",
    "fr_msci": "/api/v1/screener/global?region=fr&exclude_activities=msci&limit=30",
    "limite_101": "/api/v1/screener/global?region=sa&exclude_activities=msci&limit=101",
    "methode_inconnue": "/api/v1/screener/global?region=sa&exclude_activities=aaoifi&limit=25",
}


def main(out_path):
    out = {}
    with TestClient(full_app) as client:
        for key, path in CASES.items():
            r = client.get(path)
            out[key] = {"request": path, "http_status": r.status_code, "body": r.json()}
            body = r.json()
            block = body.get("activity_exclusion") if isinstance(body, dict) else None
            print(key, r.status_code, None if block is None else (
                block.get("rows_checked"), block.get("rows_removed"), block.get("rows_kept_part"),
                block.get("rows_kept_without_industry"), block.get("rows_kept_label_not_in_vocabulary"),
                block.get("rows_kept_fiche_unreadable")),
                len(body.get("items") or []) if isinstance(body, dict) else None)
    sa = out["sa_msci"]
    removed = ((sa["body"] or {}).get("activity_exclusion") or {}).get("removed") or []
    if sa["http_status"] != 200 or not any(r.get("label") == "Banks Regional" for r in removed):
        print("aucune banque retiree sur region=sa : rien d'ecrit")
        sys.exit(3)
    read_at = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%MZ")
    out = {"_provenance": (
        "vraie route /api/v1/screener/global du back (main apres #1488, lot 3-3c), vrais "
        f"services (reseau), lu le {read_at} ; aucun cas derive ; voir "
        "gen_screener_activites_2026_12_29.py"), **out}
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=1)


if __name__ == "__main__":
    main(sys.argv[1])
