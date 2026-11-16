"""Produit `scripts/fixtures/markets_volatility_2026_11_16.json` du front (R23-2).

Copie ici pour la tracabilite ; il ne tourne PAS depuis le front. Lance depuis
la racine de `finterminal-back` (`main` apres `#307`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

Les fichiers Cboe sont REJOUES depuis le gel `docs/phase0/vix-structure-brut.json`
(lecture du 2026-11-16 a 22:56 UTC depuis le poste : le cloud ne joint pas
Cboe). Le corps sort de la VRAIE route `GET /api/v1/markets/volatility`, montee
avec le vrai `CboeClient` : rien n'est ecrit a la main. On reutilise le
`Replay` des tests du back pour ne pas en maintenir deux.

Cas : NOMINAL (neuf mensuelles, sept indices, un an de SKEW), EN_ATTENTE
(DERIVE : le fichier du jour recopie la veille, `settlement_pending`),
COURBE_MUETTE (DERIVE : l'adresse du reglement du jour ne repond pas), VVIX_MUET
(DERIVE : une cotation en 403), SKEW_MUET (DERIVE : le fichier d'historique ne
repond pas), TOUT_MUET (DERIVE : Cboe entier muet, `source: none`),
SANS_CLIENT (route sans client).
"""

import json
import os
import sys

sys.path.insert(0, os.getcwd())

from fastapi import FastAPI  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from app.routes.markets import router  # noqa: E402
from tests.test_vix_structure import READ_AT, Replay, make_client, settlement_text  # noqa: E402


def route(replay):
    client = make_client(replay) if replay is not None else None
    if client is not None:
        real = client.get_volatility
        client.get_volatility = lambda: real(READ_AT)
    app = FastAPI()
    app.include_router(router)
    app.state.cboe = client
    return TestClient(app).get("/api/v1/markets/volatility").json()


def main(out_path):
    stale = settlement_text("prev")
    out = {"_provenance": (
        "fichiers Cboe rejoues depuis docs/phase0/vix-structure-brut.json du back (lecture du 2026-11-16 22:56 UTC), "
        "corps par la vraie route /api/v1/markets/volatility et le vrai CboeClient (main apres #307) ; "
        "EN_ATTENTE, COURBE_MUETTE, VVIX_MUET, SKEW_MUET, TOUT_MUET et SANS_CLIENT sont DERIVES (fichier recopie ou adresse muette)")}
    out["NOMINAL"] = route(Replay())
    out["EN_ATTENTE"] = route(Replay(by_date={"2026-11-16": stale, "2026-11-13": stale}))
    out["COURBE_MUETTE"] = route(Replay(down=("dt=2026-11-16",)))
    out["VVIX_MUET"] = route(Replay(down=("_VVIX",)))
    out["SKEW_MUET"] = route(Replay(down=("SKEW_History",)))
    out["TOUT_MUET"] = route(Replay(down=("cboe.com",)))
    out["SANS_CLIENT"] = route(None)
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=2)
    for k, v in out.items():
        if k == "_provenance":
            continue
        d = v["data"]
        print(k, v["source"], None if d is None else (
            d["curve"]["status"], d["curve"].get("settlement_pending"),
            [i["status"] for i in d["indices"]], d["skew_history"]["status"]))


if __name__ == "__main__":
    main(sys.argv[1])
