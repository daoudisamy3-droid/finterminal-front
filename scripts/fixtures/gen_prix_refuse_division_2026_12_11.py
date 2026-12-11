"""Produit `scripts/fixtures/prix_refuse_division_2026_12_11.json` du front (F108).

Copie ici pour la tracabilite ; il ne tourne PAS depuis le front. Lance depuis
la racine de `finterminal-back` (`main` apres `#989`, D144), PENDANT QUE LA
SOURCE EST DANS L'ETAT FAUTIF (le 2026-12-11 a l'aube : BLNK regroupe ce jour,
30 pour 1, serie deja divisee sans la division) :

    .venv/Scripts/python <ce fichier> <chemin du json>

Les VRAIES routes, application entiere montee dans le processus, vrais services
(reseau). Le poste n'a pas la base : la LISTE des pairs est celle que la
production a servie au MCP le 2026-12-11 pour BLNK, `selection` n'est donc pas
servie (null).

Sort en 3 sans rien ecrire si une reponse n'est pas celle attendue.
"""

import json
import os
import sys
from datetime import datetime, timezone
from types import SimpleNamespace

sys.path.insert(0, os.getcwd())

from fastapi.testclient import TestClient  # noqa: E402

from app.db.database import get_db  # noqa: E402
from app.main import app  # noqa: E402
from app.routes import ticker  # noqa: E402

T = "/api/v1/ticker"
PEERS = ["LASE", "STI", "PPSI", "BYRN", "BEEM", "MVST", "FLUX", "CHPT", "ENVX", "ULBI"]
ROUTES = {
    "bandes": f"{T}/BLNK/valuation-bands?years=2",
    "rendement": f"{T}/BLNK/shareholder-returns?years=2",
    "qualite": f"{T}/BLNK/quality?years=2",
    "pairs": f"{T}/BLNK/relative-valuation",
}
REFUSED = "split_not_yet_in_price_series"


class Result:
    def scalar_one_or_none(self):
        return "Industrials"

    def all(self):
        return []

    def scalars(self):
        return self


class Session:
    async def execute(self, *_args, **_kwargs):
        return Result()


async def peers(_symbol, _session):
    return SimpleNamespace(data=[SimpleNamespace(symbol=s) for s in PEERS], selection=None)


async def db():
    yield Session()


def main(out_path):
    ticker.get_peers = peers
    app.dependency_overrides[get_db] = db
    out = {}
    with TestClient(app) as client:
        for key, path in ROUTES.items():
            r = client.get(path)
            out[key] = {"http_status": r.status_code, "body": r.json()}

    def data(key):
        return out[key]["body"].get("data") or {}

    seen = {k: (data(k).get("market_data" if k == "qualite" else "price_basis") or {}).get("reason")
            for k in out}
    print(json.dumps({"http": {k: r["http_status"] for k, r in out.items()}, "raisons": seen},
                     indent=1))
    if any(r["http_status"] != 200 for r in out.values()) or set(seen.values()) != {REFUSED}:
        print("reponse inattendue : rien d'ecrit")
        sys.exit(3)
    read_at = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%MZ")
    out = {"_provenance": (
        "vraies routes du back (main apres #989, D144), vrais services (reseau), lu le "
        f"{read_at} ; BLNK regroupe ce jour (30 pour 1) ; liste des pairs recopiee du MCP "
        "(poste sans base), selection null ; voir gen_prix_refuse_division_2026_12_11.py"), **out}
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=1)


if __name__ == "__main__":
    main(sys.argv[1])
