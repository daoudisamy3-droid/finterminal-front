"""Produit `scripts/fixtures/multiple_douze_mois_2026_12_20.json` du front (F153).

Copie ici pour la tracabilite ; il ne tourne PAS depuis le front. Lance depuis
la racine de `finterminal-back` (`main` apres D228, `#1281`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

Les corps sortent de la VRAIE route, application montee dans le processus. Rien
n'est ecrit a la main ; l'historique est borne par la route (`years=2`), ce qui
ne touche ni la distribution ni les percentiles.
"""

import json
import os
import subprocess
import sys

PANEL = ("EOG", "GOOGL", "CRWD", "JPM", "NAVN", "RIO")


def read_one(symbol):
    sys.path.insert(0, os.getcwd())
    from fastapi.testclient import TestClient

    from app.main import app

    with TestClient(app) as client:
        for _ in range(5):
            r = client.get(f"/api/v1/ticker/{symbol}/valuation-bands?years=2")
            if r.status_code != 503:
                break
    if r.status_code != 200:
        sys.exit(f"{symbol} : HTTP {r.status_code}")
    sys.stdout.write("\n@@" + json.dumps(r.json()) + "\n")


def main(out_path):
    runs = {s: subprocess.Popen([sys.executable, __file__, "--un", s], stdout=subprocess.PIPE, text=True)
            for s in PANEL}
    out = {"_provenance": (
        "vraie route /api/v1/ticker/{s}/valuation-bands?years=2 du back (main apres #1281), "
        "application montee dans le processus ; lu le 2026-12-20 ; "
        "voir gen_multiple_douze_mois_2026_12_20.py")}
    for symbol, run in runs.items():
        text = run.communicate()[0]
        if run.returncode != 0:
            sys.exit(f"{symbol} : echec, rien n'est ecrit")
        out[symbol] = json.loads(next(x for x in text.splitlines() if x.startswith("@@"))[2:])
    with open(out_path, "w", encoding="utf-8", newline="\n") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=1)
    for symbol in PANEL:
        d = out[symbol]["data"]
        print(symbol, json.dumps(d.get("current_ttm"))[:900])
        for key, b in (d.get("bands") or {}).items():
            dist = b.get("distribution") or {}
            print("  ", key, b.get("current"), dist.get("current_percentile"), "|", b.get("ttm"),
                  dist.get("ttm_percentile"), b.get("ttm_reason"))


if __name__ == "__main__":
    if sys.argv[1] == "--un":
        read_one(sys.argv[2])
    else:
        main(sys.argv[1])
