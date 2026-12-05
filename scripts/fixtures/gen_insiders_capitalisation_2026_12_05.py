"""Produit `scripts/fixtures/insiders_capitalisation_2026_12_05.json` du front (F75).

Copie ici pour la tracabilite ; il ne tourne PAS depuis le front. Lance depuis
la racine de `finterminal-back` (`main` apres `#884`, cache smart money `v8`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

Le corps sort de la VRAIE route `GET /api/v1/ticker/{s}/insiders`, application
entiere montee dans le processus (`TestClient(app.main.app)`), vrai
`EDGARService` (contact SEC pose sur le poste). Rien n'est ecrit a la main,
rien n'est coupe. Le poste n'a pas de cle FMP : la capitalisation y vient du
repli yfinance, DATE. La production la lit chez FMP, SANS date : ce cas est
fige a part depuis le MCP (`insiders_capitalisation_prod_2026_12_05.json`).
"""

import json
import os
import sys

sys.path.insert(0, os.getcwd())

from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402

PANEL = ("NAVN",)


def main(out_path):
    out = {"_provenance": (
        "vraie route /api/v1/ticker/{s}/insiders du back (main apres #884, cache v8), "
        "application montee dans le processus, vrai EDGARService (contact SEC du poste) ; "
        "sans cle FMP, capitalisation par yfinance ; corps entiers ; lu le 2026-12-05 ; "
        "voir gen_insiders_capitalisation_2026_12_05.py")}
    with TestClient(app) as client:
        for symbol in PANEL:
            r = client.get(f"/api/v1/ticker/{symbol}/insiders")
            for _ in range(3):
                if r.status_code != 503:
                    break
                r = client.get(f"/api/v1/ticker/{symbol}/insiders")
            r.raise_for_status()
            out[symbol] = r.json()
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=2)
    for symbol in PANEL:
        signal = out[symbol]["data"]["signal"]
        print(symbol, out[symbol]["source"], signal["verdict_reason"],
              signal.get("selling_intensity_bps"), signal.get("market_cap_usd"),
              signal.get("market_cap_source"), signal.get("market_cap_as_of"),
              signal.get("market_cap_as_of_unavailable_reason"),
              signal.get("filings_failed"))


if __name__ == "__main__":
    main(sys.argv[1])
