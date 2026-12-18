"""Produit `scripts/fixtures/governance_deux_patrons_2026_12_18.json` du front (F145).

Copie ici pour la tracabilite ; il ne tourne PAS depuis le front. Lance depuis
la racine de `finterminal-back` (`main` apres D219-2, `#1229`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

Les corps sortent de la VRAIE route `GET /api/v1/ticker/{s}/governance`,
application montee dans le processus, vrai `EDGARService`. Rien n'est ecrit a la
main, rien n'est coupe.

Cas : PHUN (deux patrons par an et leur total publie), PODD (deux patrons, aucun
total commun), EOG (un seul patron).
"""

import json
import os
import sys

sys.path.insert(0, os.getcwd())

from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402

PANEL = ("PHUN", "PODD", "EOG")


def main(out_path):
    out = {"_provenance": (
        "vraie route /api/v1/ticker/{s}/governance du back (main apres #1229), "
        "application montee dans le processus, vrai EDGARService (contact SEC du poste) ; "
        "corps entiers ; lu le 2026-12-18 ; voir gen_governance_deux_patrons_2026_12_18.py")}
    with TestClient(app) as client:
        for symbol in PANEL:
            r = client.get(f"/api/v1/ticker/{symbol}/governance")
            # Plafond mural de 18 s sur un cache froid : la relance repond.
            for _ in range(4):
                if r.status_code != 503:
                    break
                r = client.get(f"/api/v1/ticker/{symbol}/governance")
            if r.status_code != 200:
                print(symbol, r.status_code, "rien n'est ecrit")
                sys.exit(3)
            out[symbol] = r.json()
    with open(out_path, "w", encoding="utf-8", newline="\n") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=2)
    for symbol in PANEL:
        for y in out[symbol]["data"]["pay_vs_performance"]["years"]:
            print(symbol, y["fiscal_year_end"], y["peo_unavailable_reason"], y["peos_combined"])


if __name__ == "__main__":
    main(sys.argv[1])
