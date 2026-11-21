"""Produit `scripts/fixtures/markets_sessions_2026_11_21.json` du front (F13, F22).

Copie ici pour la tracabilite ; il ne tourne PAS depuis le front. Lance depuis
la racine de `finterminal-back` (`main` apres `#440`, neuf places) :

    .venv/Scripts/python <ce fichier> <chemin du json>

Le corps sort de la VRAIE route `GET /api/v1/markets/sessions`, montee dans
FastAPI et appelee par `TestClient`, avec la vraie bibliotheque
`exchange_calendars` du back : rien n'est ecrit a la main. Le calcul est local
(aucun reseau) ; seul `at` est fixe, pour que chaque cas soit rejouable.

Cas (instant `at` en UTC) :
- THANKSGIVING  2026-11-26T16:00Z : New York ferme (jour ferie), Toronto et
  Londres ouvertes, Tokyo avant l'ouverture ; les cinq places de F13 identiques
  au corps de production lu au MCP le 2026-11-20 (`calendar_bounds` excepte).
- PAUSE_TOKYO   2026-11-27T03:00Z : Tokyo en pause de midi (11:30-12:30).
- PAUSE_HONGKONG 2026-11-27T04:30Z : Hong Kong en pause de midi (12:00-13:00).
- SEANCE_COURTE 2026-11-27T18:30Z : New York apres une cloture anticipee a 13:00.
- OUVERTES      2026-11-20T15:00Z : New York, Toronto, Londres, Francfort et
  Paris ouvertes.
- WEEKEND       2026-11-28T12:00Z : les neuf places fermees, week-end.
- HORS_BORNES   2028-06-01T15:00Z : au-dela du calendrier (un an apres son
  chargement), `status: null` et `outside_calendar_bounds`.
"""

import json
import os
import sys

sys.path.insert(0, os.getcwd())

from fastapi import FastAPI  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from app.routes.markets import router  # noqa: E402

CASES = {
    "THANKSGIVING": "2026-11-26T16:00:00Z",
    "PAUSE_TOKYO": "2026-11-27T03:00:00Z",
    "PAUSE_HONGKONG": "2026-11-27T04:30:00Z",
    "SEANCE_COURTE": "2026-11-27T18:30:00Z",
    "OUVERTES": "2026-11-20T15:00:00Z",
    "WEEKEND": "2026-11-28T12:00:00Z",
    "HORS_BORNES": "2028-06-01T15:00:00Z",
}


def main(out_path):
    app = FastAPI()
    app.include_router(router)
    client = TestClient(app)
    out = {"_provenance": (
        "corps par la vraie route /api/v1/markets/sessions du back (main apres #440, neuf "
        "places), exchange_calendars du back, instant `at` fixe par cas ; THANKSGIVING "
        "recoupe, pour les cinq places de F13, au corps de production lu au MCP le "
        "2026-11-20 (calendar_bounds excepte)")}
    for name, at in CASES.items():
        resp = client.get("/api/v1/markets/sessions", params={"at": at})
        assert resp.status_code == 200, (name, resp.status_code)
        out[name] = resp.json()
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=2)
    for name in CASES:
        d = out[name]["data"]
        print(name, [(e["exchange"], e["status"], e["closed_reason"]) for e in d["exchanges"]])
        print("  not_served", [n["exchange"] for n in d["not_served"]])


if __name__ == "__main__":
    main(sys.argv[1])
