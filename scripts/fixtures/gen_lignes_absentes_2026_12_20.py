"""Produit `scripts/fixtures/lignes_absentes_2026_12_20.json` du front (F160).

Copie ici pour la tracabilite ; il ne tourne PAS depuis le front. Lance depuis
la racine de `finterminal-back` (`main` apres `#1299`, D236-3) :

    .venv/Scripts/python <ce fichier> <chemin du json>

Vraies routes, application entiere montee dans le processus, vrais
`EDGARService` et `YFinanceService` (reseau), comme
`gen_quarters_semaines_2026_12_20.py`. Rien n'est ecrit a la main.

Cas : EOG et AIXA.DE (detenues), `/fundamentals` en annuel et en trimestriel
(le corps porte `absent_lines`, D236-3) ; EOG aussi `/fundamentals/quarters`,
le temoin 10-Q de la vue Trimestres.
"""

import json
import os
import sys

sys.path.insert(0, os.getcwd())

from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402

PANEL = ("EOG", "AIXA.DE")


def corps(r):
    return {"http_status": r.status_code, "body": r.json()}


def main(out_path):
    out = {"_provenance": (
        "vraies routes /api/v1/ticker/{s}/fundamentals (annuel et period=quarter) "
        "et /api/v1/ticker/EOG/fundamentals/quarters du back (main apres #1299), "
        "application montee dans le processus, vrais EDGARService et YFinanceService ; "
        "lu le 2026-12-20")}
    with TestClient(app) as client:
        for s in PANEL:
            out[s] = {
                "annual": corps(client.get(f"/api/v1/ticker/{s}/fundamentals")),
                "quarter": corps(client.get(f"/api/v1/ticker/{s}/fundamentals", params={"period": "quarter"})),
            }
        out["EOG"]["quarters"] = corps(
            client.get("/api/v1/ticker/EOG/fundamentals/quarters", params={"quarters": 12}))
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=1)
    for s in PANEL:
        for k, v in out[s].items():
            body = v["body"] if isinstance(v["body"], dict) else {}
            print(s, k, v["http_status"], body.get("source"), json.dumps(body.get("absent_lines", "-"))[:160])


if __name__ == "__main__":
    main(sys.argv[1])
