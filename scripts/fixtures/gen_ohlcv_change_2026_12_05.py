"""Produit `scripts/fixtures/ohlcv_change_2026_12_05.json` du front (F79).

Copie ici pour la tracabilite ; il ne tourne PAS depuis le front. Lance depuis
la racine de `finterminal-back` (`main` apres `#890`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

Corps de la VRAIE route `GET /api/v1/ticker/{s}/ohlcv`, application entiere
montee dans le processus (`TestClient(app.main.app)`) avec le vrai
`YFinanceService` (reseau). `period` court pour un fichier court. Rien n'est
ecrit a la main.

- `quotidien`, `hebdomadaire`, `mensuel` : EURUSD=X aux trois intervalles.
- `action` : AAPL en quotidien, temoin sans `closes_basis`.

Le script REFUSE d'ecrire (code 3) si une base ou une raison n'est pas celle
attendue : la fixture ne porterait plus le cas.
"""

import json
import os
import sys
from datetime import datetime, timezone

sys.path.insert(0, os.getcwd())

from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402

CAS = {
    "quotidien": ("EURUSD=X", {"period": "1mo"}, ("fx_daily_bar_near_open", None)),
    "hebdomadaire": (
        "EURUSD=X",
        {"period": "3mo", "timeframe": "1week"},
        (None, "fx_weekly_close_not_established"),
    ),
    "mensuel": (
        "EURUSD=X",
        {"period": "1y", "timeframe": "1month"},
        ("fx_month_bar_not_period_close", None),
    ),
    "action": ("AAPL", {"period": "1mo"}, None),
}


def main(out_path):
    out = {
        "_provenance": (
            "vraie route /api/v1/ticker/{s}/ohlcv du back (main apres #890), application "
            "montee dans le processus, vrai YFinanceService (reseau), lu le "
            f"{datetime.now(timezone.utc).strftime('%Y-%m-%dT%H:%MZ')} ; "
            "voir gen_ohlcv_change_2026_12_05.py"
        )
    }
    with TestClient(app) as client:
        for key, (symbol, params, attendu) in CAS.items():
            r = client.get(f"/api/v1/ticker/{symbol}/ohlcv", params=params)
            body = r.json()
            rows = body.get("data") or []
            lu = (
                (body.get("closes_basis"), body.get("closes_basis_unavailable_reason"))
                if "closes_basis" in body
                else None
            )
            print(key, r.status_code, body.get("source"), len(rows), lu)
            if r.status_code != 200 or not rows or lu != attendu:
                print("cas inattendu : rien d'ecrit")
                sys.exit(3)
            out[key] = {"http_status": r.status_code, "body": body}
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, separators=(",", ":"))


if __name__ == "__main__":
    main(sys.argv[1])
