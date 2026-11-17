"""Produit `scripts/fixtures/off_exchange_2026_11_17.json` du front (R41-2).

Copie ici pour la tracabilite ; il ne tourne PAS depuis le front. Lance depuis
la racine de `finterminal-back` (`main` apres `#352`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

Le corps sort de la VRAIE route `GET /api/v1/ticker/{s}/off-exchange` (sans
parametre : ce que le hook du front demande, 18 semaines, sans detail),
application entiere montee dans le processus (`TestClient(app.main.app)`) avec
le vrai `FinraService` (anonyme, reseau reel) et le vrai `YFinanceService`
(volume consolide, fractionnements). Rien n'est ecrit a la main.

Cas : EOG (Tier 1), RIO et TMDX (Tier 2 : derniere semaine deux semaines plus
vieille, par calendrier), CRWD (fractionnement 4:1 du 2026-07-02 dans la
fenetre : part `null` nommee `split_in_window` avant lui), un symbole US que
FINRA ne connait pas (`status: no_rows`), AIXA.DE (404 `out_of_coverage`).

Cas SIMULE, nomme dans `_provenance` : EOG_FINRA_MUET, la vraie route avec
`app.state.finra` retire -> `source: "none"` (la route rend le meme corps quand
FINRA ne repond pas).
"""

import json
import os
import sys

sys.path.insert(0, os.getcwd())

from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402

PANEL = ("EOG", "RIO", "TMDX", "CRWD", "ZZQXW", "AIXA.DE")


def main(out_path):
    out = {"_provenance": (
        "vraie route /api/v1/ticker/{s}/off-exchange du back (main apres #352), application "
        "montee dans le processus, vrai FinraService (anonyme) et vrai YFinanceService, reseau "
        "reel, lu le 2026-11-17 ; EOG_FINRA_MUET : service FINRA retire de l'application "
        "(SIMULE) ; voir gen_off_exchange_2026_11_17.py")}
    with TestClient(app) as client:
        for symbol in PANEL:
            r = client.get(f"/api/v1/ticker/{symbol}/off-exchange")
            out[symbol] = {"http_status": r.status_code, "body": r.json()}
        finra = app.state.finra
        app.state.finra = None
        try:
            r = client.get("/api/v1/ticker/EOG/off-exchange")
            out["EOG_FINRA_MUET"] = {"http_status": r.status_code, "body": r.json()}
        finally:
            app.state.finra = finra
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=1)
    for k, v in out.items():
        if k == "_provenance":
            continue
        b = v["body"]
        d = b.get("data") if isinstance(b, dict) else None
        if not isinstance(d, dict):
            print(k, v["http_status"], b)
            continue
        reasons = sorted({w["share_unavailable_reason"] or "-" for w in d["series"]})
        print(k, v["http_status"], b.get("source"), d.get("status"), d.get("tier"),
              d.get("latest"), len(d["series"]), reasons)


if __name__ == "__main__":
    main(sys.argv[1])
