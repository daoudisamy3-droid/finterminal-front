"""Produit `scripts/fixtures/governance_dirigeants_2026_12_14.json` du front (F132).

Copie ici pour la tracabilite ; il ne tourne PAS depuis le front. Lance depuis
la racine de `finterminal-back` (`main` apres `#1106`, cache governance `v4`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

Les corps sortent de la VRAIE route `GET /api/v1/ticker/{s}/governance`,
application entiere montee dans le processus (`TestClient(app.main.app)`),
vrai `EDGARService`. Rien n'est ecrit a la main, rien n'est coupe.

Cas : PODD (annees a un et a deux dirigeants, un montant verse negatif),
TMDX (un seul dirigeant toutes les annees).
"""

import json
import os
import sys

sys.path.insert(0, os.getcwd())

from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402

PANEL = ("PODD", "TMDX")


def main(out_path):
    out = {"_provenance": (
        "vraie route /api/v1/ticker/{s}/governance du back (main apres #1106, cache v4), "
        "application montee dans le processus, vrai EDGARService ; corps entiers ; "
        "lu le 2026-12-14 ; voir gen_governance_dirigeants_2026_12_14.py")}
    with TestClient(app) as client:
        for symbol in PANEL:
            r = client.get(f"/api/v1/ticker/{symbol}/governance")
            if r.status_code == 503:
                # Plafond mural de 18 s sur un cache froid : la relance repond.
                r = client.get(f"/api/v1/ticker/{symbol}/governance")
            if r.status_code != 200:
                sys.stdout.write(f"{symbol} {r.status_code}\n")
                sys.exit(3)
            out[symbol] = r.json()
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=2)
    for symbol in PANEL:
        pvp = out[symbol]["data"]["pay_vs_performance"]
        sys.stdout.write(f"{symbol} peo_name={ascii(pvp.get('peo_name'))}\n")
        for y in pvp["years"]:
            sys.stdout.write(ascii((y["fiscal_year_end"], y["peo_total_comp"],
                                    y["peo_actually_paid_comp"],
                                    y.get("peo_unavailable_reason"), y.get("peos"))) + "\n")


if __name__ == "__main__":
    main(sys.argv[1])
