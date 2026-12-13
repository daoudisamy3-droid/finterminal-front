"""Produit `scripts/fixtures/insiders_voisin_plan_2026_12_13.json` du front (F123).

Copie ici pour la tracabilite ; il ne tourne PAS depuis le front. Lance depuis
la racine de `finterminal-back` (`main` apres `#1067`, D164, cache smart money
`v10`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

Les corps sortent de la VRAIE route `GET /api/v1/ticker/{s}/insiders`,
application entiere montee dans le processus (`TestClient(app.main.app)`),
vrai `EDGARService` (contact SEC pose sur le poste). Rien n'est ecrit a la
main, rien n'est coupe.

Cas : SPG (achats a cote d'un dividende reinvesti, `signal.n_purchase_beside_plan`
et `beside_plan_purchase` par ligne), EOG (titre du portefeuille, aucun achat
voisin attendu).
"""

import json
import os
import sys

sys.path.insert(0, os.getcwd())

from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402

PANEL = ("SPG", "EOG")


def main(out_path):
    out = {"_provenance": (
        "vraie route /api/v1/ticker/{s}/insiders du back (main apres #1067, cache v10), "
        "application montee dans le processus, vrai EDGARService (contact SEC du poste) ; "
        "corps entiers ; lu le 2026-12-13 ; voir gen_insiders_voisin_plan_2026_12_13.py")}
    with TestClient(app) as client:
        for symbol in PANEL:
            r = client.get(f"/api/v1/ticker/{symbol}/insiders")
            for _ in range(3):
                if r.status_code != 503:
                    break
                r = client.get(f"/api/v1/ticker/{symbol}/insiders")
            r.raise_for_status()
            out[symbol] = r.json()
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=2)
    for symbol in PANEL:
        data = out[symbol].get("data")
        signal = data.get("signal") if isinstance(data, dict) else None
        if not signal:
            print(symbol, "pas de signal")
            continue
        print(symbol, len(data["transactions"]),
              signal.get("n_purchase_beside_plan"),
              signal.get("n_plan_purchase_excluded"),
              sum(t.get("beside_plan_purchase") is True for t in data["transactions"]),
              signal.get("filings_count"), signal.get("filings_failed"))


if __name__ == "__main__":
    main(sys.argv[1])
