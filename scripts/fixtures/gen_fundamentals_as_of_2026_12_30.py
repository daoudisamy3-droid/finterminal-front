"""Produit `scripts/fixtures/fundamentals_as_of_2026_12_30.json` du front (F188).

Copie ici pour la tracabilite ; il ne tourne PAS depuis le front. Lance depuis
la racine de `finterminal-back` (main apres #1525), contact SEC deja declare
dans l'environnement du poste :

    .venv/Scripts/python <ce fichier> <chemin du json>

Les corps sortent de la VRAIE route `GET /api/v1/ticker/{s}/fundamentals/as-of`,
application entiere montee dans le processus, vrai `EDGARService`, reseau reel
(companyfacts et index des depots de la SEC). Rien n'est ecrit a la main.

Cas : RIO au 2022-03-15 (chiffres revises depuis), EOG au 2024-03-15 (tous
identiques), TTAN au 2024-03-15 (avant son premier rapport annuel), RIO au
2018-06-01 (avant le XBRL du 20-F), puis les deux refus de la route : une date
future (422) et une cotation non US (404 `out_of_coverage`).
"""

import json
import os
import sys
from datetime import date, timedelta

os.environ["DATABASE_URL"] = ""
os.environ.pop("FINTERMINAL_API_KEY", None)
sys.path.insert(0, os.getcwd())

from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402

CASES = (
    ("RIO", "2022-03-15"),
    ("EOG", "2024-03-15"),
    ("TTAN", "2024-03-15"),
    ("RIO", "2018-06-01"),
    ("RIO.L", "2022-03-15"),
)


def main(out_path):
    out = {"_provenance": (
        "vraie route /api/v1/ticker/{s}/fundamentals/as-of du back (main apres #1525), "
        "application montee dans le processus, vrai EDGARService, reseau reel (SEC), lu le "
        "2026-12-30 ; corps entiers ; voir gen_fundamentals_as_of_2026_12_30.py")}
    with TestClient(app) as client:
        for symbol, as_of in CASES:
            r = client.get(f"/api/v1/ticker/{symbol}/fundamentals/as-of", params={"date": as_of})
            out[f"{symbol}@{as_of}"] = {"http_status": r.status_code, "body": r.json()}
        tomorrow = (date.today() + timedelta(days=1)).isoformat()
        r = client.get("/api/v1/ticker/RIO/fundamentals/as-of", params={"date": tomorrow})
        out["RIO@future"] = {"http_status": r.status_code, "body": r.json(), "date": tomorrow}
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=1)
    for k, v in out.items():
        if k == "_provenance":
            continue
        data = (v["body"] or {}).get("data") or {}
        sys.stdout.write(
            f"{k} {v['http_status']} source={v['body'].get('source')} "
            f"known={data.get('annual_reports_known')} reason={data.get('reason')} "
            f"with_data={(data.get('coverage') or {}).get('concepts_with_data')}\n"
        )


if __name__ == "__main__":
    main(sys.argv[1])
