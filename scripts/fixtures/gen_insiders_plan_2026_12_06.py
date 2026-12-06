"""Produit `scripts/fixtures/insiders_plan_2026_12_06.json` du front (F92).

Copie ici pour la tracabilite ; il ne tourne PAS depuis le front. Lance depuis
la racine de `finterminal-back` (`main` apres `#919`, D117, cache smart money
`v9`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

Les corps sortent de la VRAIE route `GET /api/v1/ticker/{s}/insiders`,
application entiere montee dans le processus (`TestClient(app.main.app)`),
vrai `EDGARService` (contact SEC pose sur le poste). Rien n'est ecrit a la
main, rien n'est coupe.

Cas : TSM (achats d'un plan des salaries, `signal.n_plan_purchase_excluded`),
EOG (titre du portefeuille, aucun achat de plan attendu).
"""

import json
import os
import sys

sys.path.insert(0, os.getcwd())

from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402

PANEL = ("TSM", "EOG")


def main(out_path):
    out = {"_provenance": (
        "vraie route /api/v1/ticker/{s}/insiders du back (main apres #919, cache v9), "
        "application montee dans le processus, vrai EDGARService (contact SEC du poste) ; "
        "corps entiers ; lu le 2026-12-06 ; voir gen_insiders_plan_2026_12_06.py")}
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
        body = out[symbol]
        data = body.get("data")
        signal = data.get("signal") if isinstance(data, dict) else None
        if not signal:
            print(symbol, body.get("source"), "pas de signal")
            continue
        print(symbol, body.get("source"), len(data["transactions"]),
              signal.get("n_plan_purchase_excluded"),
              signal.get("n_duplicate_excluded"), signal.get("n_zero_share_excluded"),
              signal.get("filings_count"), signal.get("filings_failed"))


if __name__ == "__main__":
    main(sys.argv[1])
