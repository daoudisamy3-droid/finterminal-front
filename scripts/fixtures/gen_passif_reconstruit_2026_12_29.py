"""Produit `scripts/fixtures/passif_reconstruit_2026_12_29.json` du front (F178).

Copie ici pour la tracabilite ; il ne tourne PAS depuis le front. Lance depuis
la racine de `finterminal-back` (`main` apres D33, qui sert
`reconstructed_inputs` et `liabilities_reconstruction`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

Les corps sortent des VRAIES routes `/quality?years=2` et `/tear-sheet`,
application montee dans le processus, vrais services (SEC et Yahoo, reseau
reel). Rien n'est ecrit a la main, rien n'est coupe.

Panel :
- EOG : ne publie pas son total des dettes (`input_tags.liabilities` vide),
  le Z'' le lit reconstruit (`reconstructed_inputs: ["liabilities[2025]"]`) ;
- AAPL : publie le total, `reconstructed_inputs` vide partout (temoin).
"""

import json
import os
import subprocess
import sys

PANEL = ("EOG", "AAPL")
ROUTES = {"quality": "quality?years=2", "tear": "tear-sheet"}


def reconstructed(node):
    """Tous les `reconstructed_inputs` non vides d'un corps."""
    if isinstance(node, dict):
        for key, val in node.items():
            if key == "reconstructed_inputs" and isinstance(val, list):
                yield from val
            else:
                yield from reconstructed(val)
    elif isinstance(node, list):
        for item in node:
            yield from reconstructed(item)


def read_one(symbol):
    sys.path.insert(0, os.getcwd())
    from fastapi.testclient import TestClient

    from app.main import app

    out = {}
    with TestClient(app) as client:
        for name, path in ROUTES.items():
            for _ in range(5):
                r = client.get(f"/api/v1/ticker/{symbol}/{path}")
                if r.status_code != 503:
                    break
            if r.status_code != 200:
                sys.exit(f"{symbol} {name} : HTTP {r.status_code}")
            out[name] = r.json()
    sys.stdout.write("\n@@" + json.dumps(out) + "\n")


def main(out_path):
    runs = {s: subprocess.Popen([sys.executable, __file__, "--un", s], stdout=subprocess.PIPE, text=True)
            for s in PANEL}
    out = {"_provenance": (
        "vraies routes /api/v1/ticker/{s}/{quality?years=2,tear-sheet} du back (main apres D33), "
        "application montee dans le processus ; lu le 2026-12-29 ; "
        "voir gen_passif_reconstruit_2026_12_29.py")}
    for symbol, run in runs.items():
        text = run.communicate()[0]
        if run.returncode != 0:
            sys.exit(f"{symbol} : echec, rien n'est ecrit")
        out[symbol] = json.loads(next(x for x in text.splitlines() if x.startswith("@@"))[2:])
    with open(out_path, "w", encoding="utf-8", newline="\n") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=1)
    for symbol in PANEL:
        for name in out[symbol]:
            print(symbol, name, sorted(set(reconstructed(out[symbol][name]))))


if __name__ == "__main__":
    if sys.argv[1] == "--un":
        read_one(sys.argv[2])
    else:
        main(sys.argv[1])
