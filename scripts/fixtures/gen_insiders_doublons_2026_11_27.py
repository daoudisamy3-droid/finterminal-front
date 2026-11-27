"""Produit `scripts/fixtures/insiders_doublons_2026_11_27.json` du front (F26).

Copie ici pour la tracabilite ; il ne tourne PAS depuis le front. Lance depuis
la racine de `finterminal-back` (`main` apres `#601`, cache smart money `v6`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

Les corps sortent de la VRAIE route `GET /api/v1/ticker/{s}/insiders`,
application entiere montee dans le processus (`TestClient(app.main.app)`),
vrai `EDGARService` (contact SEC pose sur le poste). Rien n'est ecrit a la
main, rien n'est coupe.

Cas : TTAN et NAVN (lignes declarees par deux depots, `docs/phase0/` du back),
EOG (titre du portefeuille, aucun doublon attendu).
"""

import json
import os
import sys

sys.path.insert(0, os.getcwd())

from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402

PANEL = ("TTAN", "NAVN", "EOG")


def main(out_path):
    out = {"_provenance": (
        "vraie route /api/v1/ticker/{s}/insiders du back (main apres #601, cache v6), "
        "application montee dans le processus, vrai EDGARService (contact SEC du poste) ; "
        "corps entiers ; lu le 2026-11-27 ; voir gen_insiders_doublons_2026_11_27.py")}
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
              signal.get("n_duplicate_excluded"), signal.get("n_zero_share_excluded"),
              signal.get("value_disposed"), signal.get("filings_count"),
              signal.get("filings_failed"))


if __name__ == "__main__":
    main(sys.argv[1])
