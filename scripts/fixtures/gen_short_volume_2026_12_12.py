"""Produit `scripts/fixtures/short_volume_2026_12_12.json` du front (F115).

Copie ici pour la tracabilite ; il ne tourne PAS depuis le front. Lance depuis
la racine de `finterminal-back` :

    .venv/Scripts/python <ce fichier> <chemin du json>

Les corps sortent de la VRAIE route `GET /api/v1/ticker/{s}/short-volume` (sans
parametre : ce que le hook du front demande, 30 seances), application entiere
montee dans le processus, vrai `FinraService` (anonyme, reseau reel). Rien n'est
ecrit a la main.

Cas : EOG, RIO, ZZQXW (inconnu de FINRA : `status: no_rows`), AIXA.DE (404
`out_of_coverage`). SIMULE : EOG_FINRA_MUET, la vraie route avec
`app.state.finra` retire -> `source: "none"`.
"""

import json
import os
import sys

os.environ["DATABASE_URL"] = ""
sys.path.insert(0, os.getcwd())

from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402

PANEL = ("EOG", "RIO", "ZZQXW", "AIXA.DE")


def main(out_path):
    out = {"_provenance": (
        "vraie route /api/v1/ticker/{s}/short-volume du back, application montee dans le "
        "processus, vrai FinraService (anonyme), reseau reel, lu le 2026-12-12 ; "
        "EOG_FINRA_MUET : service FINRA retire de l'application (SIMULE) ; voir "
        "gen_short_volume_2026_12_12.py")}
    with TestClient(app) as client:
        for symbol in PANEL:
            r = client.get(f"/api/v1/ticker/{symbol}/short-volume")
            out[symbol] = {"http_status": r.status_code, "body": r.json()}
        finra = app.state.finra
        app.state.finra = None
        try:
            r = client.get("/api/v1/ticker/EOG/short-volume")
            out["EOG_FINRA_MUET"] = {"http_status": r.status_code, "body": r.json()}
        finally:
            app.state.finra = finra
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=1)
    for k, v in out.items():
        if k == "_provenance":
            continue
        b = v["body"]
        d = b.get("data") or {}
        print(k, v["http_status"], b.get("source"), d.get("status"), len(d.get("series") or []),
              (d.get("latest") or {}).get("date"), (d.get("latest") or {}).get("short_ratio"))


if __name__ == "__main__":
    main(sys.argv[1])
