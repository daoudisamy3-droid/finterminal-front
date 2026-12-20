"""Produit `scripts/fixtures/quarters_semaines_2026_12_20.json` du front (F159).

Copie ici pour la tracabilite ; il ne tourne PAS depuis le front. Lance depuis
la racine de `finterminal-back` (`main` apres `#1294`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

Vraies routes, application entiere montee dans le processus, vrais
`EDGARService` (contact SEC du poste) et `YFinanceService` (reseau), comme
`gen_fundamentals_quarters_2026_11_23.py`. Rien n'est ecrit a la main ; du
corps Yahoo, seul `balance_sheet`, que l'ecran ne lit pas, est retire.

Cas : KR (premier trimestre de 16 semaines, range par Yahoo 23 jours plus tot),
PEP (trimestres de 12 semaines, ranges jusqu'a 25 jours plus tard), AAPL (fins
decalees de 3 ou 4 jours), EOG (detenue, fins de mois : rien ne change).
"""

import json
import os
import sys
from concurrent.futures import ThreadPoolExecutor

sys.path.insert(0, os.getcwd())

from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402

PANEL = ("KR", "PEP", "AAPL", "EOG")


def lire(client, symbol):
    q = client.get(f"/api/v1/ticker/{symbol}/fundamentals/quarters", params={"quarters": 12})
    y = client.get(f"/api/v1/ticker/{symbol}/fundamentals", params={"period": "quarter"})
    yahoo = y.json()
    (yahoo.get("data") or {}).pop("balance_sheet", None)
    return symbol, {
        "quarters": {"http_status": q.status_code, "body": q.json()},
        "yahoo": {"http_status": y.status_code, "body": yahoo},
    }


def main(out_path):
    out = {"_provenance": (
        "vraies routes /api/v1/ticker/{s}/fundamentals/quarters et "
        "/api/v1/ticker/{s}/fundamentals?period=quarter du back (main apres #1294), "
        "application montee dans le processus, vrais EDGARService et YFinanceService ; "
        "lu le 2026-12-20 ; balance_sheet retire")}
    with TestClient(app) as client, ThreadPoolExecutor(4) as pool:
        out.update(pool.map(lambda s: lire(client, s), PANEL))
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=1)
    for s in PANEL:
        print(s, out[s]["quarters"]["http_status"], out[s]["yahoo"]["http_status"])


if __name__ == "__main__":
    main(sys.argv[1])
