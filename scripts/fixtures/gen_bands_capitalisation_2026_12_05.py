"""Produit `scripts/fixtures/bands_capitalisation_2026_12_05.json` du front (F72).

Copie ici pour la tracabilite ; il ne tourne PAS depuis le front. Lance depuis
la racine de `finterminal-back` (`main` apres `#879`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

Les VRAIES routes `/api/v1/ticker/{s}/valuation-bands?years=3` et `/quote`,
application montee dans le processus, vrais clients SEC (contact du poste) et
Yahoo. Rien n'est ecrit a la main. NAVN et TTAN sont comptes sur la moyenne
diluee de l'exercice ; AAPL est le temoin attendu sur une autre base (la
sortie du script la nomme).
"""

import json
import os
import sys

sys.path.insert(0, os.getcwd())

from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402

SYMBOLS = ("NAVN", "TTAN", "AAPL")


def main(out_path):
    out = {"_provenance": (
        "vraies routes /api/v1/ticker/{s}/valuation-bands?years=3 et /quote du back (main apres "
        "#879), application montee dans le processus, vrais SEC et Yahoo ; lu le 2026-12-05")}
    with TestClient(app) as client:
        for symbol in SYMBOLS:
            entry = {}
            for key, path in (("bands", "valuation-bands?years=3"), ("quote", "quote")):
                r = client.get(f"/api/v1/ticker/{symbol}/{path}")
                entry[key] = {"http_status": r.status_code, "body": r.json()}
            out[symbol] = entry
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=2)
    for symbol in SYMBOLS:
        bands = out[symbol]["bands"]
        data = bands["body"].get("data") or {}
        quote = out[symbol]["quote"]["body"]
        row = (quote.get("data") or [{}])[0]
        mv = (data.get("current") or {}).get("market_value_of_equity") or {}
        print(symbol, bands["http_status"], data.get("market_value_share_basis"),
              mv.get("value"), mv.get("shares"), mv.get("shares_filed"))
        print("  quote", out[symbol]["quote"]["http_status"], quote.get("source"),
              row.get("marketCap"), row.get("priced_at"))


if __name__ == "__main__":
    main(sys.argv[1])
