"""Produit `scripts/fixtures/dcf_cout_dette_refuse_2026_12_20.json` du front (F150).

Copie ici pour la tracabilite ; il ne tourne PAS depuis le front. Lance depuis
la racine de `finterminal-back` (`main` apres D224, `#1271`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

Les corps sortent de la VRAIE route `GET /api/v1/ticker/{s}/dcf`, application
montee dans le processus. Rien n'est ecrit a la main, rien n'est coupe. Le poste
n'a pas de cle FRED : taux sans risque et reperes Moody's y sont `null`, le cout
de la dette n'en depend pas.

Cas : ESLT et RKLB (cout de la dette refuse), TTAN (dette a zero), EOG (taux servi).
"""

import json
import os
import subprocess
import sys

PANEL = ("ESLT", "RKLB", "TTAN", "EOG")


def read_one(symbol):
    sys.path.insert(0, os.getcwd())
    from fastapi.testclient import TestClient

    from app.main import app

    with TestClient(app) as client:
        for _ in range(5):
            r = client.get(f"/api/v1/ticker/{symbol}/dcf")
            if r.status_code != 503:
                break
    if r.status_code != 200:
        sys.exit(f"{symbol} : HTTP {r.status_code}")
    sys.stdout.write("\n@@" + json.dumps(r.json()) + "\n")


def main(out_path):
    runs = {s: subprocess.Popen([sys.executable, __file__, "--un", s], stdout=subprocess.PIPE, text=True)
            for s in PANEL}
    out = {"_provenance": (
        "vraie route /api/v1/ticker/{s}/dcf du back (main apres #1271), application montee "
        "dans le processus, sans cle FRED ; corps entiers ; lu le 2026-12-20 ; "
        "voir gen_dcf_cout_dette_refuse_2026_12_20.py")}
    for symbol, run in runs.items():
        text = run.communicate()[0]
        if run.returncode != 0:
            sys.exit(f"{symbol} : echec, rien n'est ecrit")
        out[symbol] = json.loads(next(x for x in text.splitlines() if x.startswith("@@"))[2:])
    with open(out_path, "w", encoding="utf-8", newline="\n") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=2)
    for symbol in PANEL:
        kd = out[symbol]["data"]["cost_of_capital"]["cost_of_debt"]
        print(symbol, kd["value"], kd["reason"], kd["effective"].get("rejected_rate"))


if __name__ == "__main__":
    if sys.argv[1] == "--un":
        read_one(sys.argv[2])
    else:
        main(sys.argv[1])
