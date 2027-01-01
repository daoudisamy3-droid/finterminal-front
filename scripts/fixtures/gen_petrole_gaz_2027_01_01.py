"""Produit `scripts/fixtures/petrole_gaz_2027_01_01.json` du front (F200).

Copie ici pour la tracabilite ; il ne tourne PAS depuis le front. Lance depuis
la racine de `finterminal-back` (`main` au 2027-01-01, `0ccc7471`, R149-5d
`#1600`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

Tous les corps sortent de la VRAIE route (`app/routes/etats_petrole_gaz.py`)
montee dans une application FastAPI et lue par `TestClient` : memes codes HTTP,
memes corps d'erreur que la production. Le jeu est un fichier statique du back
(`app/data/etats_petrole_gaz.json`, photo 2021 du Factbook) : aucune base,
aucun reseau, rien a simuler. Hors panel (`WLD`, un agregat de la Banque
mondiale) : le vrai 404.
"""

import json
import os
import sys

sys.path.insert(0, os.getcwd())

from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.routes import etats_petrole_gaz as routes

PAYS = ("FRA", "SAU", "USA", "NOR", "CHE", "BEL", "SWE", "SGP", "WLD")


def main(out_path):
    app = FastAPI()
    app.include_router(routes.router)
    client = TestClient(app)
    payload = {
        "_provenance": (
            "route reelle du back (etats_petrole_gaz, R149-5d #1600, main 0ccc7471) lue par TestClient "
            "le 2027-01-01 ; jeu statique du back, aucune variante fabriquee ; voir gen_petrole_gaz_2027_01_01.py"
        ),
    }
    for code in PAYS:
        r = client.get(f"/api/v1/macro/states/petroleum-gas/{code}")
        payload[code] = {"http_status": r.status_code, "body": r.json()}
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(payload, fh, ensure_ascii=False, separators=(",", ":"))
        fh.write("\n")
    for code in PAYS:
        e = payload[code]
        d = e["body"].get("data") or {}
        print(code, e["http_status"], (d.get("oil") or {}).get("value"), (d.get("gas") or {}).get("value"))


if __name__ == "__main__":
    main(sys.argv[1])
