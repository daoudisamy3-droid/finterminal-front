"""Produit `scripts/fixtures/governance_votes_2026_11_24.json` du front (R43-2).

Copie ici pour la tracabilite ; il ne tourne PAS depuis le front. Lance depuis
la racine de `finterminal-back` (`main` apres `#530`, votes caches `v1`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

Les corps sortent de la VRAIE route `GET /api/v1/ticker/{s}/governance`,
application entiere montee dans le processus (`TestClient(app.main.app)`),
vrai `EDGARService` (contact SEC pose sur le poste depuis le 2026-11-22). Rien
n'est ecrit a la main, rien n'est coupe.

Cas (panel de la Phase 0 du back, `docs/phase0/votes-assemblee.md`) : EOG
(libelles repris du texte avant le tableau), TMDX (trois libelles `null`), PSX
(scrutin dispute : listes en `group`), RS (resolutions ecrites en phrases, non
servies), ARDX (vote de frequence), KEX (tableau couche), DIS (le plus lourd),
NVO (emetteur etranger : `no_8k_filed`), AIXA.DE (cotation non US : 404
`out_of_coverage`).
"""

import json
import os
import sys

sys.path.insert(0, os.getcwd())

from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402

PANEL = ("EOG", "TMDX", "PSX", "RS", "ARDX", "KEX", "DIS", "NVO", "AIXA.DE")


def main(out_path):
    out = {"_provenance": (
        "vraie route /api/v1/ticker/{s}/governance du back (main apres #530, votes v1), "
        "application montee dans le processus, vrai EDGARService (contact SEC du poste) ; "
        "corps entiers ; lu le 2026-11-24 ; voir gen_governance_votes_2026_11_24.py")}
    with TestClient(app) as client:
        for symbol in PANEL:
            r = client.get(f"/api/v1/ticker/{symbol}/governance")
            # Plafond mural de 18 s sur un cache froid : la relance repond
            # (description de l'outil MCP, mesure sur XOM). PSX a eu besoin de
            # plus d'une relance le 2026-11-24 (deux 503 de suite).
            for _ in range(3):
                if r.status_code != 503:
                    break
                r = client.get(f"/api/v1/ticker/{symbol}/governance")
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
        mv = d.get("meeting_votes") or {}
        res = mv.get("results") or []
        print(k, d.get("unavailable_reason"), d.get("meeting_votes_unavailable_reason"),
              mv.get("filing_date"), mv.get("results_total"), len(res),
              sum(1 for x in res if x.get("label") is None),
              sum(1 for x in res if x.get("label_source") == "text_before_table"),
              sorted({x.get("group") for x in res if x.get("group")}),
              len(mv.get("frequency") or []), mv.get("rows_not_read"))


if __name__ == "__main__":
    main(sys.argv[1])
