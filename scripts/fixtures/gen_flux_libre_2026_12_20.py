"""Produit `scripts/fixtures/flux_libre_2026_12_20.json` du front (F156).

Copie ici pour la tracabilite ; il ne tourne PAS depuis le front. Lance depuis
la racine de `finterminal-back` (`main` apres D229, `#1288`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

Les corps sortent de la VRAIE route `/ratios`, application montee dans le
processus, vrais clients SEC et Yahoo. Rien n'est ecrit a la main.
"""

import json
import os
import sys

sys.path.insert(0, os.getcwd())

from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402

SYMBOLS = ("EOG", "KO", "JPM", "RIO", "NVO", "AIXA.DE")


def read(client, path):
    for _ in range(5):
        r = client.get(path)
        amounts = r.json().get("data", {}).get("amounts", {}) if r.status_code == 200 else {}
        # Une SEC lente rend `source_unavailable` : vrai corps, mais pas le cas voulu.
        if amounts and amounts["freeCashflow_unavailable_reason"] != "source_unavailable":
            return r.json()
    sys.exit(f"{path} : HTTP {r.status_code}, rien n'est ecrit")


def main(out_path):
    out = {"_provenance": (
        "vraie route /ratios du back (main apres #1288), application montee dans le processus, "
        "vrais SEC et Yahoo ; lu le 2026-12-20")}
    with TestClient(app) as client:
        for symbol in SYMBOLS:
            out[symbol] = read(client, f"/api/v1/ticker/{symbol}/ratios")
    with open(out_path, "w", encoding="utf-8", newline="\n") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=1)
    for symbol in SYMBOLS:
        a = out[symbol]["data"]["amounts"]
        print(symbol, a["currency"], a["freeCashflow"], a["freeCashflow_window_end"],
              a["freeCashflow_unavailable_reason"], a["leveredFreeCashflow"])


if __name__ == "__main__":
    main(sys.argv[1])
