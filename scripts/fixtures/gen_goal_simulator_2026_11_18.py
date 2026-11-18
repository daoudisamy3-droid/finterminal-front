"""Produit `scripts/fixtures/goal_simulator_2026_11_18.json` du front.

Copié ici pour la traçabilité ; il ne tourne PAS depuis le front. Lancé depuis
la racine de `finterminal-back` (`main` au 2026-11-18, `0c7479f`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

Chaque corps sort de la VRAIE route `GET /api/v1/goal/simulate`
(`app/routes/goal.py`, back `#394`), montée dans une application FastAPI et
appelée par `TestClient` : la validation de FastAPI (422 à `detail` LISTE) et
celle du module (422 à `detail` CHAÎNE) sont donc les vraies. Le calcul n'a
aucune source : rien n'est simulé, chaque cas est un jeu de paramètres nommé.

- `fv_daoudi` : 327,92 € de départ (la valeur du portefeuille lue au MCP le
  2026-11-18), 150 €/mois, 240 mois, 7 % ; le même corps a été lu en
  production au MCP (`goal_simulator`) le même jour, épinglé par le check ;
- `fv_begin` : le même, versement en début de mois ;
- `fv_zero_rate` : le même à 0 % (la valeur future = les versements) ;
- `pmt_target` : 100 000 € en 240 mois à 7 % depuis 327,92 € ;
- `pmt_start_alone` : 1 000 € à 15 % sur 1 200 mois pour 1 M€ (versement
  NÉGATIF, `start_alone_reaches_target`) ;
- `nper_target` : 150 €/mois jusqu'à 50 000 € à 7 % ;
- `nper_already` : départ 1 000 € pour un objectif de 500 € ;
- `nper_unreachable` : 10 €/mois à −20 % pour 100 000 € ;
- `nper_beyond` : 1 €/mois à 1 % pour 10 M€ ;
- `refused_missing` : `solve=fv` sans `months` (422 du module, chaîne) ;
- `refused_rate` : taux de −99 % (422 du module, chaîne) ;
- `refused_months` : 1 201 mois (422 de FastAPI, liste).
"""

import json
import os
import sys

sys.path.insert(0, os.getcwd())

from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.routes.goal import router

app = FastAPI()
app.include_router(router)
client = TestClient(app)

BASE = {"annual_rate_pct": 7, "present_value": 327.92}
CASES = {
    "fv_daoudi": {"solve": "fv", **BASE, "monthly_contribution": 150, "months": 240},
    "fv_begin": {"solve": "fv", **BASE, "monthly_contribution": 150, "months": 240, "timing": "begin"},
    "fv_zero_rate": {"solve": "fv", "annual_rate_pct": 0, "present_value": 327.92, "monthly_contribution": 150, "months": 240},
    "pmt_target": {"solve": "pmt", **BASE, "target_value": 100000, "months": 240},
    "pmt_start_alone": {"solve": "pmt", "annual_rate_pct": 15, "present_value": 1000, "target_value": 1000000, "months": 1200},
    "nper_target": {"solve": "nper", **BASE, "monthly_contribution": 150, "target_value": 50000},
    "nper_already": {"solve": "nper", "annual_rate_pct": 7, "present_value": 1000, "monthly_contribution": 150, "target_value": 500},
    "nper_unreachable": {"solve": "nper", "annual_rate_pct": -20, "present_value": 0, "monthly_contribution": 10, "target_value": 100000},
    "nper_beyond": {"solve": "nper", "annual_rate_pct": 1, "present_value": 0, "monthly_contribution": 1, "target_value": 10000000},
    "refused_missing": {"solve": "fv", **BASE, "monthly_contribution": 150},
    "refused_rate": {"solve": "fv", "annual_rate_pct": -99, "present_value": 0, "monthly_contribution": 150, "months": 240},
    "refused_months": {"solve": "fv", **BASE, "monthly_contribution": 150, "months": 1201},
}


def main(out_path):
    payload = {
        "_provenance": (
            "route reelle du back (GET /api/v1/goal/simulate, #394) montee dans FastAPI et appelee "
            "par TestClient le 2026-11-18 ; calcul sans source, chaque cas est un jeu de parametres "
            "nomme ; fv_daoudi identique au corps de production lu au MCP le meme jour ; voir "
            "gen_goal_simulator_2026_11_18.py"
        ),
    }
    for name, params in CASES.items():
        r = client.get("/api/v1/goal/simulate", params=params)
        payload[name] = {"_params": params, "_http_status": r.status_code, "body": r.json()}
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(payload, fh, ensure_ascii=False, indent=2)
    print("ok", {k: v["_http_status"] for k, v in payload.items() if k != "_provenance"})


if __name__ == "__main__":
    main(sys.argv[1])
