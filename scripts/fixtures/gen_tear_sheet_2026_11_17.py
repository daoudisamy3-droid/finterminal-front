"""Produit `scripts/fixtures/tear_sheet_2026_11_17.json` du front (R31-2).

Copie ici pour la tracabilite ; il ne tourne PAS depuis le front. Lance depuis
la racine de `finterminal-back` (`main` apres `#331`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

Le corps sort de la VRAIE route `GET /api/v1/ticker/{s}/tear-sheet`, application
entiere montee dans le processus (`TestClient(app.main.app)`) : la route
rappelle ses huit routes par le transport ASGI, avec le vrai `YFinanceService`
(reseau). Rien n'est ecrit a la main.

Le poste n'a ni cle FMP ni contact SEC : profil, ratios et objectif de cours y
passent par yfinance, et `/quality` d'un emetteur US tombe SANS SEC — c'est le
cas « un outil muet » (EOG), reel et non simule. Ce n'est donc pas la
production, c'est la composition reelle sur la chaine de repli.

Cas : AIXA.DE (EUR, 25 sur 26), NVO (valorisation retenue par la garde de
devise), RIO.L (cotation en pence, GBp), TTAN (institutions au-dela de 100 %),
EOG (`ticker_quality` muet), INCONNU (symbole introuvable -> 404 nu).
"""

import json
import os
import sys

sys.path.insert(0, os.getcwd())

from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402

PANEL = ("AIXA.DE", "NVO", "RIO.L", "TTAN", "EOG")
UNKNOWN = "ZZZZQX"


def main(out_path):
    out = {"_provenance": (
        "vraie route /api/v1/ticker/{s}/tear-sheet du back (main apres #331), application "
        "montee dans le processus, vrai YFinanceService ; poste sans FMP ni SEC, donc chaine "
        "de repli yfinance et /quality US muet (EOG) ; lu le 2026-11-17")}
    with TestClient(app) as client:
        for symbol in PANEL:
            r = client.get(f"/api/v1/ticker/{symbol}/tear-sheet")
            out[symbol] = {"http_status": r.status_code, "body": r.json()}
        r = client.get(f"/api/v1/ticker/{UNKNOWN}/tear-sheet")
        out["INCONNU"] = {"http_status": r.status_code, "body": r.json()}
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=2)
    for k, v in out.items():
        if k == "_provenance":
            continue
        b = v["body"]
        d = b.get("data") if isinstance(b, dict) else None
        print(k, v["http_status"], None if not d else (d["coverage"], d["tools_unavailable"]))


if __name__ == "__main__":
    main(sys.argv[1])
