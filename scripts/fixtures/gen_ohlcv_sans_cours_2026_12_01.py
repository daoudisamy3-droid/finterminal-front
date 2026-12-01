"""Produit `scripts/fixtures/ohlcv_sans_cours_2026_12_01.json` du front (F56).

Copie ici pour la tracabilite ; il ne tourne PAS depuis le front. Lance depuis
la racine de `finterminal-back` (`main` apres `#796`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

Le corps sort de la VRAIE route `GET /api/v1/ticker/{s}/ohlcv` (`timeframe` par
defaut `1day`), application entiere montee dans le processus
(`TestClient(app.main.app)`) avec le vrai `YFinanceService` (reseau). Rien n'est
ecrit a la main. `period=6mo` pour un fichier court : meme branche, meme forme
que le `max` du hook.

Cas : 6525.T, dont la derniere ligne (jour lu) n'a ni Open, ni High, ni Low, ni
Close alors que le volume est servi. Le script REFUSE d'ecrire si la derniere
ligne a une cloture : la fixture ne porterait plus le cas.
"""

import json
import os
import sys

sys.path.insert(0, os.getcwd())

from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402

SYMBOL = "6525.T"


def main(out_path):
    with TestClient(app) as client:
        r = client.get(f"/api/v1/ticker/{SYMBOL}/ohlcv", params={"period": "6mo"})
    body = r.json()
    rows = body.get("data") or []
    print(r.status_code, body.get("source"), len(rows))
    for row in rows[-4:]:
        print(row.get("Date"), row.get("Open"), row.get("Close"), row.get("Volume"))
    if not rows or rows[-1].get("Close") is not None:
        print("la derniere ligne a une cloture : rien d'ecrit")
        sys.exit(2)
    out = {
        "_provenance": (
            "vraie route /api/v1/ticker/6525.T/ohlcv?period=6mo (timeframe 1day par defaut) "
            "du back (main apres #796), application montee dans le processus, vrai "
            "YFinanceService ; lu le 2026-12-01"
        ),
        SYMBOL: {"http_status": r.status_code, "body": body},
    }
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, separators=(",", ":"))


if __name__ == "__main__":
    main(sys.argv[1])
