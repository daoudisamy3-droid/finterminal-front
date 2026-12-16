"""Produit `scripts/fixtures/governance_attributions_2026_12_16.json` du front (F136).

Copie ici pour la tracabilite ; il ne tourne PAS depuis le front. Lance depuis
la racine de `finterminal-back` (`main` apres `#1175`, D208-2) :

    .venv/Scripts/python <ce fichier> <chemin du json>

Les corps sortent de la VRAIE route `GET /api/v1/ticker/{s}/governance`,
application entiere montee dans le processus (`TestClient(app.main.app)`),
vrai `EDGARService`. Rien n'est ecrit a la main, rien n'est coupe.

Cas : ORI et BRKR (attributions dont l'emetteur ne dit pas si ce sont des
actions ou des options).
"""

import json
import os
import sys

sys.path.insert(0, os.getcwd())

from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402

PANEL = ("ORI", "BRKR")


def main(out_path):
    out = {"_provenance": (
        "vraie route /api/v1/ticker/{s}/governance du back (main apres #1175), "
        "application montee dans le processus, vrai EDGARService ; corps entiers ; "
        "lu le 2026-12-16 ; voir gen_governance_attributions_2026_12_16.py")}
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
        for block in ("executive_compensation", "director_compensation"):
            data = out[symbol]["data"][block]
            sys.stdout.write("%s %s titles=%s rows=%d with=%d\n" % (
                symbol, block, ascii(data.get("equity_awards_titles")), len(data["rows"]),
                sum(1 for row in data["rows"] if row.get("equity_awards") is not None)))


if __name__ == "__main__":
    main(sys.argv[1])
