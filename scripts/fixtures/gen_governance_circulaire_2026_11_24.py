"""Produit `scripts/fixtures/governance_circulaire_2026_11_24.json` du front (R42-2).

Copie ici pour la tracabilite ; il ne tourne PAS depuis le front. Lance depuis
la racine de `finterminal-back` (`main` apres `#525`, cache governance `v3`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

Les corps sortent de la VRAIE route `GET /api/v1/ticker/{s}/governance`,
application entiere montee dans le processus (`TestClient(app.main.app)`),
vrai `EDGARService` (contact SEC pose sur le poste depuis le 2026-11-22). Rien
n'est ecrit a la main, rien n'est coupe.

Cas : TMDX (tableau 402(x) publie, le texte est un NOM), JNJ (tableau publie,
le texte est une DATE), EOG et DIS (aucune attribution declaree, drapeaux
balises), MPWR (circulaire de R42-0), AIXA.DE (cotation non US : 404
`out_of_coverage`).
"""

import json
import os
import sys

sys.path.insert(0, os.getcwd())

from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402

PANEL = ("TMDX", "JNJ", "EOG", "DIS", "MPWR", "AIXA.DE")


def main(out_path):
    out = {"_provenance": (
        "vraie route /api/v1/ticker/{s}/governance du back (main apres #525, cache v3), "
        "application montee dans le processus, vrai EDGARService (contact SEC du poste) ; "
        "corps entiers ; lu le 2026-11-24 ; voir gen_governance_circulaire_2026_11_24.py")}
    with TestClient(app) as client:
        for symbol in PANEL:
            r = client.get(f"/api/v1/ticker/{symbol}/governance")
            if r.status_code == 503:
                # Plafond mural de 18 s sur un cache froid : la relance repond
                # (description de l'outil MCP, mesure sur XOM).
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
        t = d.get("award_timing") or {}
        p = d.get("peer_group_composition") or {}
        print(k, b.get("source"), (d.get("insider_trading_policy") or {}).get("adopted"),
              t.get("mnpi_considered"), t.get("dates_predetermined"),
              t.get("mnpi_disclosure_timed_for_comp_value"),
              t.get("awards_close_to_mnpi_status"), t.get("awards_close_to_mnpi_total"),
              p.get("chars"), p.get("truncated"), (d.get("counters") or {}).get("degraded_fields"))


if __name__ == "__main__":
    main(sys.argv[1])
