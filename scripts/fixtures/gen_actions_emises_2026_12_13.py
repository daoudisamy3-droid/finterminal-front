"""Produit `scripts/fixtures/actions_emises_2026_12_13.json` du front (F121).

Copie ici pour la tracabilite ; il ne tourne PAS depuis le front. Lance depuis
la racine de `finterminal-back` (`main` apres `#1060`, D160) :

    .venv/Scripts/python <ce fichier> <chemin du json>

Les corps sortent des VRAIES routes `/api/v1/ticker/{s}/quality?years=2`,
`/valuation-bands?years=2`, `/shareholder-returns?years=2`, application montee dans le processus, vrais
`EDGARService` (contact SEC du poste) et `YFinanceService`. Rien n'est ecrit a
la main. `data.definitions` et `data.input_tags` sont retires de `/quality`
(volume). BA = emetteur vise, EOG = temoin.
"""

import json
import os
import sys

sys.path.insert(0, os.getcwd())

from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402


def main(out_path):
    out = {"_provenance": (
        "vraies routes du back (main apres #1060), application montee dans le processus, "
        "vrais EDGARService (contact SEC du poste) et YFinanceService ; "
        "quality sans data.definitions ni data.input_tags ; lu le 2026-12-13 ; "
        "voir gen_actions_emises_2026_12_13.py")}
    with TestClient(app) as client:
        for symbol in ("BA", "EOG"):
            for family in ("quality", "valuation-bands", "shareholder-returns"):
                r = client.get(f"/api/v1/ticker/{symbol}/{family}", params={"years": 2})
                r.raise_for_status()
                body = r.json()
                for key in ("definitions", "input_tags"):
                    if family == "quality":
                        body["data"].pop(key, None)
                out[f"{symbol}_{family}"] = body
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=2)
    for symbol in ("BA", "EOG"):
        q = out[f"{symbol}_quality"]["data"]
        for y in q["years"]:
            print(symbol, y["fiscal_year"], y["altman"]["z"]["value"], y["altman"]["z"]["reason"],
                  y["piotroski"]["criteria"]["no_share_issuance"]["reason"],
                  y["piotroski"]["score"], y["piotroski"]["criteria_evaluated"])
        v = out[f"{symbol}_valuation-bands"]["data"]
        print(symbol, v["market_value_share_basis"], v["market_value_share_basis_reason"],
              v["current"]["market_value_of_equity"])


if __name__ == "__main__":
    main(sys.argv[1])
