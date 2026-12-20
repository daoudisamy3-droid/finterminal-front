"""Produit `scripts/fixtures/postes_manquants_2026_12_20.json` du front (F152).

Copie ici pour la tracabilite ; il ne tourne PAS depuis le front. Lance depuis
la racine de `finterminal-back` (`main` apres D224-2, `#1277`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

Les corps sortent des VRAIES routes, application montee dans le processus. Rien
n'est ecrit a la main. Seule coupe : `history` des bandes, que l'ecran ne lit
pas pour nommer un poste, est ramene a ses deux premiers exercices.
"""

import json
import os
import subprocess
import sys

# Windows refuse un horodatage d'avant 1970 (premiere cotation de XOM et JPM) :
# la synthese n'est lue que pour les deux cotations recentes.
TEAR = ("NAVN", "RKLB")
PANEL = ("XOM", "JPM", "NAVN", "RKLB")
ROUTES = {
    "quality": "quality?years=2",
    "bands": "valuation-bands",
    "returns": "shareholder-returns?years=2",
    "tear": "tear-sheet",
}


def codes(node):
    """Tous les codes de `missing_inputs` et `inputs_missing` d'un corps."""
    if isinstance(node, dict):
        for key, val in node.items():
            if key in ("missing_inputs", "inputs_missing") and isinstance(val, list):
                yield from val
            else:
                yield from codes(val)
    elif isinstance(node, list):
        for item in node:
            yield from codes(item)


def read_one(symbol):
    sys.path.insert(0, os.getcwd())
    from fastapi.testclient import TestClient

    from app.main import app

    out = {}
    with TestClient(app) as client:
        for name, path in ROUTES.items():
            if name == "tear" and symbol not in TEAR:
                continue
            for _ in range(5):
                r = client.get(f"/api/v1/ticker/{symbol}/{path}")
                if r.status_code != 503:
                    break
            if r.status_code != 200:
                sys.exit(f"{symbol} {name} : HTTP {r.status_code}")
            out[name] = r.json()
    history = out["bands"]["data"].get("history")
    if history:
        out["bands"]["data"]["history"] = history[:2]
    sys.stdout.write("\n@@" + json.dumps(out) + "\n")


def main(out_path):
    runs = {s: subprocess.Popen([sys.executable, __file__, "--un", s], stdout=subprocess.PIPE, text=True)
            for s in PANEL}
    out = {"_provenance": (
        "vraies routes /api/v1/ticker/{s}/{quality,valuation-bands,shareholder-returns,tear-sheet} "
        "du back (main apres #1277), application montee dans le processus ; history des bandes "
        "coupe a deux exercices ; lu le 2026-12-20 ; voir gen_postes_manquants_2026_12_20.py")}
    for symbol, run in runs.items():
        text = run.communicate()[0]
        if run.returncode != 0:
            sys.exit(f"{symbol} : echec, rien n'est ecrit")
        out[symbol] = json.loads(next(x for x in text.splitlines() if x.startswith("@@"))[2:])
    with open(out_path, "w", encoding="utf-8", newline="\n") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=1)
    for symbol in PANEL:
        for name in out[symbol]:
            print(symbol, name, sorted(set(codes(out[symbol][name]))))


if __name__ == "__main__":
    if sys.argv[1] == "--un":
        read_one(sys.argv[2])
    else:
        main(sys.argv[1])
