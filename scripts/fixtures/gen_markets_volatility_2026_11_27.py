"""Produit `scripts/fixtures/markets_volatility_2026_11_27.json` du front (F27).

Copie ici pour la tracabilite ; il ne tourne PAS depuis le front. Lance depuis
la racine de `finterminal-back` (`main` apres `#624`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

Les fichiers Cboe sont lus UNE fois en direct par le vrai `CboeClient`
(`curl_cffi`), puis rejoues : les corps sortent de la VRAIE route
`GET /api/v1/markets/volatility`, forme `v2`. Rien n'est ecrit a la main.

Cas : NOMINAL (reseau reel), EN_ATTENTE (DERIVE : le reglement du jour recopie
la veille, `settlement_pending`), COURBE_MUETTE (DERIVE : le reglement du jour
ne repond pas), VVIX_MUET (DERIVE : le fichier VVIX en 403), SKEW_MUET (DERIVE :
le fichier SKEW ne repond pas -- il porte l'indice ET son annee), TOUT_MUET
(DERIVE : Cboe entier muet, `source: none`), SANS_CLIENT (route sans client).
"""

import json
import os
import sys
from datetime import datetime, timezone

sys.path.insert(0, os.getcwd())

from fastapi import FastAPI  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from app.routes.markets import router  # noqa: E402
from app.services import vix_structure as vx  # noqa: E402
from app.services.cboe import CboeClient  # noqa: E402
from tests.test_vix_structure import make_client  # noqa: E402

NOW = datetime.now(timezone.utc).replace(microsecond=0)
SEEN: dict = {}


class Recorder:
    """Lit en direct une fois par adresse ; `down` et `swap` derivent un cas."""

    def __init__(self, down=(), swap=None):
        self.down = down
        self.swap = swap or {}
        self.live = CboeClient(cache=None)

    async def __call__(self, url):
        if any(d in url for d in self.down):
            return None
        url = self.swap.get(url.rsplit("=", 1)[-1], url) if "settlement" in url else url
        if url not in SEEN:
            SEEN[url] = await self.live._get(url)
        return SEEN[url]


def route(replay):
    client = make_client(replay) if replay is not None else None
    if client is not None:
        real = client.get_volatility
        client.get_volatility = lambda: real(NOW)
    app = FastAPI()
    app.include_router(router)
    app.state.cboe = client
    return TestClient(app).get("/api/v1/markets/volatility").json()


def main(out_path):
    out = {"_provenance": (
        f"fichiers Cboe lus en direct depuis le poste le {NOW.isoformat()}, corps par la vraie route "
        "/api/v1/markets/volatility et le vrai CboeClient (back main apres #624) ; EN_ATTENTE, COURBE_MUETTE, "
        "VVIX_MUET, SKEW_MUET, TOUT_MUET et SANS_CLIENT sont DERIVES (reglement recopie ou adresse muette)")}
    out["NOMINAL"] = route(Recorder())
    sessions = vx.last_closed_session(NOW)
    day, previous = sessions["session"].isoformat(), sessions["previous"].isoformat()
    previous_url = next(u for u in SEEN if u.endswith("dt=" + previous))
    out["EN_ATTENTE"] = route(Recorder(swap={day: previous_url}))
    out["COURBE_MUETTE"] = route(Recorder(down=("dt=" + day,)))
    out["VVIX_MUET"] = route(Recorder(down=("VVIX_History",)))
    out["SKEW_MUET"] = route(Recorder(down=("SKEW_History",)))
    out["TOUT_MUET"] = route(Recorder(down=("cboe.com",)))
    out["SANS_CLIENT"] = route(None)
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=2)
    for k, v in out.items():
        if k == "_provenance":
            continue
        d = v["data"]
        print(k, v["source"], None if d is None else (
            d["curve"]["status"], d["curve"].get("settlement_pending"),
            [(i["symbol"], i["status"], i["session_date"]) for i in d["indices"]], d["skew_history"]["status"]))
    n = out["NOMINAL"]["data"]
    print(n["curve"]["session_date"], n["curve"]["contracts"][:1], len(n["curve"]["contracts"]),
          n["curve"]["weekly_excluded"])
    print(json.dumps(n["indices"]))
    s = n["skew_history"]
    print(len(s["points"]), s["history_last_date"], s["points"][0], s["points"][-1])
    print(out["EN_ATTENTE"]["data"]["curve"]["session_date"],
          out["EN_ATTENTE"]["data"]["curve"]["requested_session_date"],
          out["EN_ATTENTE"]["data"]["curve"]["contracts"][0])


if __name__ == "__main__":
    main(sys.argv[1])
