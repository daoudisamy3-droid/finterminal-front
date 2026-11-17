"""Produit `scripts/fixtures/intraday_volatility_2026_11_17.json` du front (R48-2).

Copie ici pour la tracabilite ; il ne tourne PAS depuis le front. Lance depuis
la racine de `finterminal-back` (`main` apres `#361`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

Le corps sort de la VRAIE route `GET /api/v1/ticker/{s}/intraday-volatility`
(sans parametre : ce que le hook du front demande), application entiere montee
dans le processus (`TestClient(app.main.app)`) avec le vrai `YFinanceService`,
reseau reel. Rien n'est ecrit a la main.

Cas : EOG (New York, 7 cases), RIO.L (Londres, case d'ouverture a 08:00),
AIXA.DE (Francfort), 6525.T (Tokyo, 09:00 a 15:00),
un symbole inconnu (404 nu). Deux cas sont SIMULES, nommes dans
`_provenance`, en remplacant `get_history` du service : une panne de source
(503) et une serie vide (404 `out_of_coverage`, aucune case servable).
"""

import json
import os
import sys

sys.path.insert(0, os.getcwd())

from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402

PANEL = ("EOG", "RIO.L", "AIXA.DE", "6525.T", "ZZQXW")


def _simulate(client, label):
    """503 ou aucune case : la vraie route, le service de prix remplace."""
    from app.services.yfinance_service import YFinanceService
    from app.exceptions import SourceUnavailableError

    original = YFinanceService.get_history

    async def muet(self, *a, **k):
        raise SourceUnavailableError("yfinance", "simule : source muette")

    async def vide(self, *a, **k):
        return []

    YFinanceService.get_history = muet if label == "muette" else vide
    try:
        r = client.get("/api/v1/ticker/EOG/intraday-volatility")
        return {"http_status": r.status_code, "body": r.json()}
    finally:
        YFinanceService.get_history = original


def main(out_path):
    out = {"_provenance": (
        "vraie route /api/v1/ticker/{s}/intraday-volatility du back (main apres #361), "
        "application montee dans le processus, vrai YFinanceService, reseau reel, lu le "
        "2026-11-17 ; EOG_SOURCE_MUETTE : get_history remplace par une fonction qui leve "
        "SourceUnavailableError (SIMULE) ; EOG_SANS_CASE : get_history remplace par une "
        "fonction qui rend une liste vide (SIMULE) ; voir gen_intraday_volatility_2026_11_17.py")}
    with TestClient(app) as client:
        for symbol in PANEL:
            r = client.get(f"/api/v1/ticker/{symbol}/intraday-volatility")
            out[symbol] = {"http_status": r.status_code, "body": r.json()}
        out["EOG_SOURCE_MUETTE"] = _simulate(client, "muette")
        out["EOG_SANS_CASE"] = _simulate(client, "vide")
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=1)
    for k, v in out.items():
        if k == "_provenance":
            continue
        b = v["body"]
        d = b.get("data") if isinstance(b, dict) else None
        if not isinstance(d, dict):
            print(k, v["http_status"], str(b)[:160])
            continue
        print(k, v["http_status"], b.get("source"), d["window"], d["opening_bucket"],
              d["session_last_bucket"], [x["start"] for x in d["buckets"]],
              [x["start"] for x in d["buckets_dropped"]])


if __name__ == "__main__":
    main(sys.argv[1])
