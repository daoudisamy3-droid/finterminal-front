"""Produit `scripts/fixtures/debt_maturities_2026_12_12.json` du front (F116).

Copie ici pour la tracabilite ; il ne tourne PAS depuis le front. Lance depuis
la racine de `finterminal-back` (main apres #1020), contact SEC deja declare
dans l'environnement du poste :

    .venv/Scripts/python <ce fichier> <chemin du json>

Les corps sortent de la VRAIE route `GET /api/v1/ticker/{s}/fundamentals/long`,
application entiere montee dans le processus, reseau reel. Rien n'est ecrit a la
main. Seuls `source`, `data.debt_maturities` et la serie `long_term_debt` sont
gardes (les autres series pesent des dizaines de Ko et le bloc ne les lit pas).
"""

import json
import os
import sys

os.environ["DATABASE_URL"] = ""
os.environ.pop("FINTERMINAL_API_KEY", None)
sys.path.insert(0, os.getcwd())

from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402

PANEL = ("KEX", "JPM", "OXY", "EOG", "XOM", "RIO", "RGLD", "TMDX", "TTAN", "AIXA.DE")


def main(out_path):
    out = {"_provenance": (
        "vraie route /api/v1/ticker/{s}/fundamentals/long du back (apres #1020), application "
        "montee dans le processus, reseau reel, lu le 2026-12-12 ; seuls source et "
        "data.debt_maturities et data.concepts.long_term_debt gardes ; voir gen_debt_maturities_2026_12_12.py")}
    with TestClient(app) as client:
        for symbol in PANEL:
            r = client.get(f"/api/v1/ticker/{symbol}/fundamentals/long")
            body = r.json()
            data = body.get("data") or {}
            out[symbol] = {
                "http_status": r.status_code,
                "body": {"source": body.get("source"),
                         "data": {"debt_maturities": data.get("debt_maturities"),
                                  "concepts": {"long_term_debt": (data.get("concepts") or {}).get("long_term_debt")}}},
            }
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=1)
    for k, v in out.items():
        if k == "_provenance":
            continue
        b = v["body"]["data"]["debt_maturities"] or {}
        print(k, v["http_status"], v["body"]["source"], b.get("reason"), b.get("fiscal_period_end"),
              b.get("latest_fiscal_year_end"), b.get("family"), b.get("tranches"))


if __name__ == "__main__":
    main(sys.argv[1])
