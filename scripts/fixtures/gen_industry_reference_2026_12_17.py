"""Produit `scripts/fixtures/industry_reference_2026_12_17.json` du front (F139).

Copie ici pour la tracabilite ; il ne tourne PAS depuis le front. Lance depuis
la racine de `finterminal-back` (`main` apres `#1196`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

Les corps sortent de la VRAIE route `GET /api/v1/ticker/{s}/industry-reference`
(application entiere montee dans le processus). La route ne fait aucun appel
reseau : elle lit le jeu fige du back. Rien n'est ecrit a la main.

Cas : EOG (titre du portefeuille), NVO et RIO (listes a l'etranger), JPM
(banque : marges brute et operationnelle sans objet), SCHW (courtier),
ASML (tableau europe), AIXA.DE (cotation allemande), ZZZZ (hors de sa liste),
SATS (symbole passe a une autre societe).
"""

import json
import os
import sys

sys.path.insert(0, os.getcwd())

from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402

PANEL = ("EOG", "NVO", "RIO", "JPM", "SCHW", "ASML", "AIXA.DE", "SATS", "ZZZZ")


def main(out_path):
    out = {"_provenance": (
        "vraie route /api/v1/ticker/{s}/industry-reference du back (main apres #1196), "
        "application montee dans le processus ; jeu fige du back, aucun appel reseau ; "
        "lu le 2026-12-17")}
    with TestClient(app) as client:
        for symbol in PANEL:
            r = client.get(f"/api/v1/ticker/{symbol}/industry-reference")
            out[symbol] = {"_http_status": r.status_code, **r.json()}
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=2)
    for k, v in out.items():
        if k.startswith("_"):
            continue
        d = v["data"]
        i, c = d["industry"], d["country"]
        print(k, v["_http_status"], d["unavailable_reason"], d["matched_by"],
              i and (i["name"], i["region"], i["firms"], i["margins"]["gross"]["reason"]),
              c and (c["name"], c["unavailable_reason"]))


if __name__ == "__main__":
    main(sys.argv[1])
