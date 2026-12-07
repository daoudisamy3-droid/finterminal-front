"""Produit `scripts/fixtures/filing_alerts_2026_12_04.json` du front (F60).

Copie ici pour la tracabilite ; il ne tourne PAS depuis le front. Lance depuis
la racine de `finterminal-back` (`main` apres `#853`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

Les corps sortent de la VRAIE route `GET /api/v1/ticker/{s}/filing-alerts`
(24 mois, limite 200 : les parametres de la fiche), application entiere montee
dans le processus (`TestClient(app.main.app)`), vrai `EDGARService` (contact SEC
pose sur le poste). Rien n'est ecrit a la main.

Cas : ARDX (restructuration 2.05 acceptee le 2026-12-03), CORZ (plus de neuf
types presents), AAPL (peu de types), RIO (depose des 6-K : fenetre vide),
AIXA.DE (hors couverture SEC).
"""

import json
import os
import sys

sys.path.insert(0, os.getcwd())

from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402

PANEL = ("ARDX", "CORZ", "AAPL", "RIO", "AIXA.DE")


def main(out_path):
    out = {"_provenance": (
        "vraie route /api/v1/ticker/{s}/filing-alerts?months=24&limit=200 du back "
        "(main apres #853), application montee dans le processus, vrai EDGARService "
        "(contact SEC du poste) ; lu le 2026-12-04")}
    with TestClient(app) as client:
        for symbol in PANEL:
            r = client.get(f"/api/v1/ticker/{symbol}/filing-alerts",
                           params={"months": 24, "limit": 200})
            out[symbol] = {"http_status": r.status_code, "body": r.json()}
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=1)
    for symbol in PANEL:
        body = out[symbol]["body"]
        data = body.get("data") or {}
        present = {k: v for k, v in (data.get("counts_by_type") or {}).items() if v}
        print(symbol, out[symbol]["http_status"], len(data.get("definitions") or []),
              len(data.get("alerts") or []), len(present), present)


if __name__ == "__main__":
    main(sys.argv[1])
