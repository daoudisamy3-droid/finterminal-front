"""Produit `scripts/fixtures/dcf_postes_manquants_2026_12_20.json` du front (F151).

Copie ici pour la tracabilite ; il ne tourne PAS depuis le front. Lance depuis
la racine de `finterminal-back` (`main` apres D226, `#1274`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

Les corps sortent de la VRAIE route `GET /api/v1/ticker/{s}/dcf`, application
montee dans le processus. Rien n'est ecrit a la main, rien n'est coupe. Le poste
n'a pas de cle FRED, et sans taux sans risque le cout du capital nommerait un
autre terme qu'en production : le lecteur FRED est REMPLACE par l'export public
`fredgraph.csv` des memes series, comme dans `gen_equity_valuation_2026_11_23.py`.

Cas : RKLB (cout de la dette ecarte, taux d'impot non defini), NAVN (beta sur
285 seances pour 378), XOM (resultat operationnel absent du depot), EOG (tout
est servi).
"""

import json
import os
import subprocess
import sys

PANEL = ("RKLB", "NAVN", "XOM", "EOG")


class PublicFredExport:
    """`get_series_latest` de `FredClient`, lu dans l'export public sans cle."""

    # Marqueur non vide : `load_rates` teste la presence d'une cle, pas sa valeur.
    api_key = "export-public-sans-cle"

    async def get_series_latest(self, series_id):
        from curl_cffi import requests as creq

        url = f"https://fred.stlouisfed.org/graph/fredgraph.csv?id={series_id}"
        r = creq.get(url, impersonate="chrome124", timeout=60)
        r.raise_for_status()
        last = None
        for line in r.text.splitlines()[1:]:
            day, _, raw = line.partition(",")
            try:
                last = {"value": float(raw), "date": day}
            except ValueError:
                continue
        return last

    async def close(self):
        """Appele par l'arret de l'app ; aucune session a fermer."""


def read_one(symbol):
    sys.path.insert(0, os.getcwd())
    from fastapi.testclient import TestClient

    from app.main import app

    with TestClient(app) as client:
        app.state.fred = PublicFredExport()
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
        "vraie route /api/v1/ticker/{s}/dcf du back (main apres #1274), application montee "
        "dans le processus ; lecteur FRED REMPLACE par l'export public fredgraph.csv des memes "
        "series ; corps entiers ; lu le 2026-12-20 ; "
        "voir gen_dcf_postes_manquants_2026_12_20.py")}
    for symbol, run in runs.items():
        text = run.communicate()[0]
        if run.returncode != 0:
            sys.exit(f"{symbol} : echec, rien n'est ecrit")
        out[symbol] = json.loads(next(x for x in text.splitlines() if x.startswith("@@"))[2:])
    with open(out_path, "w", encoding="utf-8", newline="\n") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=2)
    for symbol in PANEL:
        d = out[symbol]["data"]
        coc = d["cost_of_capital"]
        print(symbol, "wacc", coc["wacc"]["value"], coc["wacc"]["missing_inputs"],
              "| ke", coc["cost_of_equity"]["missing_inputs"],
              "| beta", coc["beta"]["reason"], coc["beta"]["observations"],
              "| flux", d["free_cash_flow"]["missing_inputs"],
              "| central", d["dcf_fcff"]["scenarios"]["central"]["missing_inputs"])


if __name__ == "__main__":
    if sys.argv[1] == "--un":
        read_one(sys.argv[2])
    else:
        main(sys.argv[1])
