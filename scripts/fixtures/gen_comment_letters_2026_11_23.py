"""Produit `scripts/fixtures/comment_letters_2026_11_23.json` du front (R39-2).

Copie ici pour la tracabilite ; il ne tourne PAS depuis le front. Lance depuis
la racine de `finterminal-back` (`main` apres `#350`, route `/comment-letters`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

Les corps sortent de la VRAIE route `GET /api/v1/ticker/{s}/comment-letters`,
application entiere montee dans le processus (`TestClient(app.main.app)`),
vrai `EDGARService` (contact SEC pose sur le poste depuis le 2026-11-22). Rien
n'est ecrit a la main, rien n'est coupe.

Cas : EOG (lignes des deux formes), MPWR (aucune ligne, index incomplet :
« rien depuis » la premiere date lue), RIO (le plus charge du panel de R39-0,
20-F), ARDX (des `CORRESP` qui ne repondent a aucune lettre), AIXA.DE
(cotation non US : 404 `out_of_coverage`), ZZZZQ (symbole absent de la table
SEC).
"""

import json
import os
import sys

sys.path.insert(0, os.getcwd())

from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402

PANEL = ("EOG", "MPWR", "RIO", "ARDX", "AIXA.DE", "ZZZZQ")


def main(out_path):
    out = {"_provenance": (
        "vraie route /api/v1/ticker/{s}/comment-letters du back (main apres #350), "
        "application montee dans le processus, vrai EDGARService (contact SEC du poste) ; "
        "corps entiers ; lu le 2026-11-23 ; voir gen_comment_letters_2026_11_23.py")}
    with TestClient(app) as client:
        for symbol in PANEL:
            r = client.get(f"/api/v1/ticker/{symbol}/comment-letters")
            body = r.json()
            if r.status_code != 200:
                out[symbol] = {"_http_status": r.status_code, **body}
                continue
            out[symbol] = body
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=2)
    for k, b in out.items():
        if k.startswith("_"):
            continue
        if "_http_status" in b:
            print(k, b["_http_status"], b.get("error"))
            continue
        d = b.get("data") or {}
        w = d.get("window") or {}
        print(k, b.get("source"), d.get("counts"), d.get("latest_filing_date"),
              d.get("latest_age_days"), w.get("covers_from"), w.get("complete"))


if __name__ == "__main__":
    main(sys.argv[1])
