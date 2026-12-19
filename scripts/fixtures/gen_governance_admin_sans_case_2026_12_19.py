"""Produit `scripts/fixtures/governance_admin_sans_case_2026_12_19.json` du front (F149).

Copie ici pour la tracabilite ; il ne tourne PAS depuis le front. Lance depuis
la racine de `finterminal-back` (`main` apres D210-8, `#1253`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

Les corps sortent de la VRAIE route `GET /api/v1/ticker/{s}/governance`,
application montee dans le processus, vrai `EDGARService`. Rien n'est ecrit a la
main, rien n'est coupe. Un processus par societe, tous en meme temps.

Cas : FEMY (quatre administrateurs, un montant chacun), NAII (trois),
ARCT (aucun montant a part, une ligne hors total a garder dite), EOG (rien).
"""

import json
import os
import subprocess
import sys

PANEL = ("FEMY", "NAII", "ARCT", "EOG")


def read_one(symbol):
    sys.path.insert(0, os.getcwd())
    from fastapi.testclient import TestClient

    from app.main import app

    with TestClient(app) as client:
        # Plafond mural de 18 s sur un cache froid : la relance repond.
        for _ in range(5):
            r = client.get(f"/api/v1/ticker/{symbol}/governance")
            if r.status_code != 503:
                break
    if r.status_code != 200:
        sys.exit(f"{symbol} : HTTP {r.status_code}")
    sys.stdout.write("\n@@" + json.dumps(r.json()) + "\n")


def main(out_path):
    runs = {s: subprocess.Popen([sys.executable, __file__, "--un", s], stdout=subprocess.PIPE, text=True)
            for s in PANEL}
    out = {"_provenance": (
        "vraie route /api/v1/ticker/{s}/governance du back (main apres #1253), "
        "application montee dans le processus, vrai EDGARService (contact SEC du poste) ; "
        "corps entiers ; lu le 2026-12-19 ; voir gen_governance_admin_sans_case_2026_12_19.py")}
    for symbol, run in runs.items():
        text = run.communicate()[0]
        if run.returncode != 0:
            sys.exit(f"{symbol} : echec, rien n'est ecrit")
        out[symbol] = json.loads(next(x for x in text.splitlines() if x.startswith("@@"))[2:])
    with open(out_path, "w", encoding="utf-8", newline="\n") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=2)
    for symbol in PANEL:
        pay = out[symbol]["data"]["director_compensation"]
        print(symbol, len(pay["rows"]), "lignes, hors total", pay["rows_off_total"])
        for row in pay["rows"]:
            if row["unclassified"]:
                print("  ", ascii((row["name"], row["total"], row["unclassified"])))


if __name__ == "__main__":
    if sys.argv[1] == "--un":
        read_one(sys.argv[2])
    else:
        main(sys.argv[1])
