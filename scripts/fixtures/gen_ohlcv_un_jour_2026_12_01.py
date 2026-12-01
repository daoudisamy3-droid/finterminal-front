"""Produit `scripts/fixtures/ohlcv_un_jour_2026_12_01.json` du front (F57).

Copie ici pour la tracabilite ; il ne tourne PAS depuis le front. Lance depuis
la racine de `finterminal-back` (`main` apres `#797`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

Le corps sort de la VRAIE route `GET /api/v1/ticker/{s}/ohlcv` (`timeframe` par
defaut `1day`), application entiere montee dans le processus
(`TestClient(app.main.app)`) avec le vrai `YFinanceService` (reseau). Rien n'est
ecrit a la main. `period=1mo` pour un fichier court : meme branche, meme forme
que le `max` du hook.

Cas : RIO lu pendant la seance de New York, dont la derniere ligne est nommee EN
COURS par `partial_candles.last`. Le script REFUSE d'ecrire si ce bloc est vide :
la fixture ne porterait plus le cas.
"""

import json
import os
import sys

sys.path.insert(0, os.getcwd())

from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402

SYMBOL = "RIO"


def main(out_path):
    with TestClient(app) as client:
        r = client.get(f"/api/v1/ticker/{SYMBOL}/ohlcv", params={"period": "1mo"})
    body = r.json()
    rows = body.get("data") or []
    last = (body.get("partial_candles") or {}).get("last")
    print(r.status_code, body.get("source"), len(rows), last)
    for row in rows[-3:]:
        print(row.get("Date"), row.get("Close"))
    if not rows or not last:
        print("aucune seance en cours : rien d'ecrit")
        sys.exit(2)
    out = {
        "_provenance": (
            "vraie route /api/v1/ticker/RIO/ohlcv?period=1mo (timeframe 1day par defaut) "
            "du back (main apres #797), application montee dans le processus, vrai "
            "YFinanceService ; lu le 2026-12-01 en seance de New York"
        ),
        SYMBOL: {"http_status": r.status_code, "body": body},
    }
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, separators=(",", ":"))


if __name__ == "__main__":
    main(sys.argv[1])
