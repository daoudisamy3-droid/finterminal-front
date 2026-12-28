"""Produit `scripts/fixtures/ohlcv_historique_court_2026_12_28.json` du front (F169).

Copie ici pour la tracabilite ; il ne tourne PAS depuis le front. Lance depuis
la racine de `finterminal-back` :

    .venv/Scripts/python <ce fichier> <chemin du json>

Le corps sort de la VRAIE route `GET /api/v1/ticker/{s}/ohlcv`, sans aucun
parametre : `period=max` et `timeframe=1day`, exactement la requete du hook
`useTickerOHLCV`. Application entiere montee dans le processus
(`TestClient(app.main.app)`), vrai `YFinanceService` (reseau). Rien n'est ecrit
a la main.

Cas : CRWV, introduit en bourse en mars 2025, donc moins de trois ans
d'historique. Le script REFUSE d'ecrire si la premiere ligne servie a plus de
trois ans : la fixture ne porterait plus le cas.
"""

import json
import os
import sys
from datetime import date, timedelta

sys.path.insert(0, os.getcwd())

from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402

SYMBOL = "CRWV"


def main(out_path):
    with TestClient(app) as client:
        r = client.get(f"/api/v1/ticker/{SYMBOL}/ohlcv")
    body = r.json()
    rows = body.get("data") or []
    print(r.status_code, body.get("source"), len(rows))
    if not rows:
        print("aucune ligne : rien d'ecrit")
        sys.exit(2)
    first = str(rows[0].get("Date"))[:10]
    last = str(rows[-1].get("Date"))[:10]
    print("premiere", first, "derniere", last, "regle", (body.get("adjustment_rule") or {}).get("default"))
    if date.fromisoformat(first) < date.today() - timedelta(days=365 * 3):
        print("historique de plus de trois ans : rien d'ecrit")
        sys.exit(2)
    out = {
        "_provenance": (
            f"vraie route /api/v1/ticker/{SYMBOL}/ohlcv sans parametre (period max, "
            "timeframe 1day, la requete du hook) du back main, application montee dans "
            f"le processus, vrai YFinanceService ; lu le {date.today().isoformat()}"
        ),
        SYMBOL: {"http_status": r.status_code, "body": body},
    }
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, separators=(",", ":"))


if __name__ == "__main__":
    main(sys.argv[1])
