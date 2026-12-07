"""Produit `scripts/fixtures/ratios_division_2026_12_07.json` du front (F102).

Copie ici pour la tracabilite ; il ne tourne PAS depuis le front. Lance depuis
la racine de `finterminal-back` (`main` apres `#960`, D136), UN JOUR DE DIVISION
ou la veille (le 2026-12-07 : SITM le jour meme, RC la veille) :

    .venv/Scripts/python <ce fichier> <chemin du json>

Les VRAIES routes, application entiere montee dans le processus, vrais services
(reseau). Le poste n'a pas la base : la LISTE des pairs et le secteur sont ceux
que la production a servis au MCP le 2026-12-07, `selection` n'est donc pas
servie (null). Cas DERIVES, nommes `panne_*` : vraie route sur SITM, la source de
prix leve une panne.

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
from app.exceptions import SourceUnavailableError  # noqa: E402
from app.main import app  # noqa: E402
from app.routes import ticker  # noqa: E402

T = "/api/v1/ticker"
PEERS = {
    "SITM": ["FSLR", "SMTC", "MTSI", "SWKS", "CRDO", "RMBS", "AMKR", "LSCC", "VIAV", "SLAB"],
    "SMTC": ["RMBS", "AMKR", "VIAV", "SITM", "SLAB", "FORM", "FSLR", "ALGM", "CRUS", "MTSI"],
    "MPWR": ["ADI", "ALAB", "CBRS", "CRDO", "ENTG", "FSLR", "GFS", "KLAC", "LSCC", "MCHP"],
}
ROUTES = {
    "bandes": f"{T}/SITM/valuation-bands?years=2",
    "bandes_veille": f"{T}/RC/valuation-bands?years=2",
    "rendement": f"{T}/SITM/shareholder-returns?years=2",
    "qualite": f"{T}/SITM/quality?years=2",
    "pairs": f"{T}/SITM/relative-valuation",
    "pairs_un_ampute": f"{T}/SMTC/relative-valuation",
    "pairs_durables": f"{T}/MPWR/relative-valuation",
}
PANNES = {
    "panne_bandes": f"{T}/SITM/valuation-bands?years=2",
    "panne_rendement": f"{T}/SITM/shareholder-returns?years=2",
    "panne_qualite": f"{T}/SITM/quality?years=2",
}


class Result:
    def scalar_one_or_none(self):
        return "Information Technology"

    def all(self):
        return []

    def scalars(self):
        return self


class Session:
    async def execute(self, *_args, **_kwargs):
        return Result()


class EnPanne:
    def __getattr__(self, _name):
        async def down(symbol, *_args, **_kwargs):
            raise SourceUnavailableError(symbol, "panne derivee")
        return down


async def peers(symbol, _session):
    return SimpleNamespace(
        data=[SimpleNamespace(symbol=s) for s in PEERS[symbol.upper()]], selection=None)


async def db():
    yield Session()


def main(out_path):
    ticker.get_peers = peers
    app.dependency_overrides[get_db] = db
    out = {}
    with TestClient(app) as client:
        def get(path):
            r = client.get(path)
            return {"http_status": r.status_code, "body": r.json()}

        for key, path in ROUTES.items():
            out[key] = get(path)
        prices, app.state.yfinance = app.state.yfinance, EnPanne()
        try:
            for key, path in PANNES.items():
                out[key] = get(path)
        finally:
            app.state.yfinance = prices

    def data(key):
        return out[key]["body"].get("data") or {}

    cut, down = "price_history_truncated", "price_source_unavailable"
    seen = {
        **{k: (data(k).get("price_basis") or {}).get("reason") for k in out if "qualite" not in k},
        **{k: (data(k).get("market_data") or {}).get("reason") for k in out if "qualite" in k},
    }
    excluded = {k: data(k).get("peers", {}).get("peers_not_comparable") for k in ROUTES if "pairs" in k}
    print(json.dumps({"http": {k: r["http_status"] for k, r in out.items()},
                      "raisons": seen, "pairs": excluded}, indent=1))
    expected = {"bandes": cut, "bandes_veille": cut, "rendement": cut, "qualite": cut, "pairs": cut,
                "pairs_un_ampute": None, "pairs_durables": None, **{k: down for k in PANNES}}
    if (any(r["http_status"] != 200 for r in out.values()) or seen != expected
            or set((excluded["pairs_un_ampute"] or {}).get("SITM", {}).values()) != {cut}
            or not excluded["pairs_durables"]):
        print("reponse inattendue : rien d'ecrit")
        sys.exit(3)
    read_at = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%MZ")
    out = {"_provenance": (
        "vraies routes du back (main apres #960, D136), vrais services (reseau), lu le "
        f"{read_at} ; SITM divise ce jour, RC le lendemain ; liste des pairs et secteur recopies "
        "du MCP (poste sans base), selection null ; panne_* DERIVES (SITM, source de prix coupee) ; "
        "voir gen_ratios_division_2026_12_07.py"), **out}
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=1)


if __name__ == "__main__":
    main(sys.argv[1])
