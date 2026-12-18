"""Produit `scripts/fixtures/governance_echelle_2026_12_18.json` du front (F142).

Copie ici pour la tracabilite ; il ne tourne PAS depuis le front. Lance depuis
la racine de `finterminal-back` (`main` apres D217, `#1220`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

Les corps sortent de la VRAIE route `GET /api/v1/ticker/{s}/governance`,
application montee dans le processus, vrai `EDGARService`. Rien n'est ecrit a la
main, rien n'est coupe.

Cas : LMAT (tout retire), SMR (rendements et un verse), WOR (paie retiree, dont
des annees a plusieurs dirigeants s'il y en a), EOG (rien).
"""

import json
import os
import sys

sys.path.insert(0, os.getcwd())

from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402

PANEL = ("LMAT", "SMR", "WOR", "EOG")


def main(out_path):
    out = {"_provenance": (
        "vraie route /api/v1/ticker/{s}/governance du back (main apres #1220), "
        "application montee dans le processus, vrai EDGARService (contact SEC du poste) ; "
        "corps entiers ; lu le 2026-12-18 ; voir gen_governance_echelle_2026_12_18.py")}
    with TestClient(app) as client:
        for symbol in PANEL:
            r = client.get(f"/api/v1/ticker/{symbol}/governance")
            # Plafond mural de 18 s sur un cache froid : la relance repond.
            for _ in range(4):
                if r.status_code != 503:
                    break
                r = client.get(f"/api/v1/ticker/{symbol}/governance")
            body = r.json()
            if r.status_code != 200:
                out[symbol] = {"_http_status": r.status_code, **body}
                continue
            out[symbol] = body
    with open(out_path, "w", encoding="utf-8", newline="\n") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=2)
    for k, b in out.items():
        if k.startswith("_"):
            continue
        if "_http_status" in b:
            print(k, b["_http_status"], b.get("error"))
            continue
        for y in ((b.get("data") or {}).get("pay_vs_performance") or {}).get("years") or []:
            print(k, y["fiscal_year_end"], y["peo_unavailable_reason"], y["scale_errors"])


if __name__ == "__main__":
    main(sys.argv[1])
