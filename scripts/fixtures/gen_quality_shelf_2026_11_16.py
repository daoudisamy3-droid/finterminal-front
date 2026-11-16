"""Produit `scripts/fixtures/quality_shelf_2026_11_16.json` du front (R13-2).

Copié ici pour la traçabilité ; il ne tourne PAS depuis le front. Lancé depuis
la racine de `finterminal-back` (`main` après `#291`, bloc `shelf_registration`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

La VRAIE route `get_quality_scores` (`app/routes/ticker.py`) est montée avec le
VRAI routeur, le VRAI gestionnaire du 404 `out_of_coverage` et le VRAI
`YFinanceService` (réseau réel) ; `shelf_registration.read_shelf_registration`
et `build_shelf_registration` sont ceux de l'application.

Le poste n'a PAS de contact SEC déclaré et on ne le déguise pas. Deux choses
sont donc REJOUÉES, et nommées dans `_provenance` :

- l'index `submissions` : lignes figées par la Phase 0 du back
  (`docs/phase0/dilution-brut.json`, lues au MCP le 2026-11-16) pour ARDX, EOG,
  TMDX, RIO, MSTR ; index ENTIER de `tests/fixtures/cik_cinq_familles/` pour
  DMRC (seul cas d'étagère non automatique du dépôt) ;
- les scores de qualité : le chemin SEC n'existe pas sans contact, la route
  est servi par le chemin yfinance (`get_quality_without_sec`, vrai code) même
  pour un titre américain ; l'enveloppe porte alors `source: edgar`, étiquette
  de la voie de la route et non l'origine des chiffres. Le front ne lit des scores que ce que `qualityView`
  en lit : le bloc d'étagère est indépendant.

Trois cas sont SIMULÉS ou DÉRIVÉS d'un index réel : MPWR (panne SEC), KEX
(index vide), TMDX_INCOMPLET (TMDX avec une page `files` qui atteint la fenêtre :
`index_complete_for_window: false`, vrai sur aucun index réel lu).
"""

import asyncio
import json
import os
import sys
from pathlib import Path

sys.path.insert(0, os.getcwd())

import httpx
from fastapi import FastAPI

from app.cache import Cache
from app.exceptions import (
    DataIncompleteError,
    OutOfCoverageError,
    SourceUnavailableError,
)
from app.main import out_of_coverage_handler
from app.routes import ticker as routes
from app.services import quality
from app.services.yfinance_service import YFinanceService

GEL = json.loads(Path("docs/phase0/dilution-brut.json").read_text(encoding="utf-8"))
FIXTURES = Path("tests/fixtures/cik_cinq_familles")

# symbole de la route -> (symbole du fichier de fixtures yfinance si distinct)
SYMBOLS = [
    "EOG",     # une étagère automatique, plus aucune ancienne
    "ARDX",    # une S-3ASR
    "MSTR",    # deux étagères
    "RIO",     # F-3ASR
    "DMRC",    # S-3 non automatique : la limite part de l'avis EFFECT
    "DMRC_SANS_AVIS",  # DÉRIVÉ : DMRC sans ses avis EFFECT, limite `null`
    "TMDX",    # aucune étagère en vigueur : liste vide, index complet
    "TMDX_INCOMPLET",  # DÉRIVÉ : liste vide, index non complet
    "AIXA.DE",  # hors couverture
    "MPWR",    # panne SEC SIMULÉE
    "KEX",     # index vide SIMULÉ
]
SIMULATED = {
    "MPWR": SourceUnavailableError("edgar", "panne simulee par le rejoueur"),
    "KEX": DataIncompleteError("index vide simule par le rejoueur"),
}
# Le symbole envoyé à la route ; TMDX_INCOMPLET est TMDX avec une page en plus.
ROUTE_SYMBOL = {"TMDX_INCOMPLET": "TMDX", "DMRC_SANS_AVIS": "DMRC"}


def index_from_gel(symbol):
    rows = GEL["index"][symbol]["rows"]
    recent = {k: [r[k] for r in rows] for k in ("form", "filingDate", "accessionNumber", "fileNumber")}
    return {"cik": "0", "filings": {"recent": recent, "files": []}}


class Replayer:
    """Rejoue l'index résolu ; `incomplete` marque la variante dérivée."""

    def __init__(self):
        self.incomplete = False
        self.no_effect = False

    async def get_submissions_resolved(self, symbol):
        if symbol in SIMULATED:
            raise SIMULATED[symbol]
        if symbol == "DMRC":
            index = json.loads((FIXTURES / "submissions_DMRC_table.json").read_text(encoding="utf-8"))
            if self.no_effect:
                recent = index["filings"]["recent"]
                keep = [i for i, f in enumerate(recent["form"]) if f != "EFFECT"]
                index["filings"]["recent"] = {
                    k: [v[i] for i in keep] if isinstance(v, list) else v for k, v in recent.items()
                }
            return index, None
        index = index_from_gel(symbol)
        if self.incomplete:
            index["filings"]["files"] = [{"name": "CIK-derive.json", "filingFrom": "2020-01-01", "filingTo": "2026-11-01"}]
        return index, None


def make_app(replayer):
    app = FastAPI()
    app.include_router(routes.router)
    app.add_exception_handler(OutOfCoverageError, out_of_coverage_handler)
    cache = Cache()
    app.state.cache = cache
    app.state.fmp = None
    app.state.edgar = replayer
    app.state.yfinance = YFinanceService(cache=cache)
    return app


async def get(app, symbol):
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://exemple") as c:
        r = await c.get(f"/api/v1/ticker/{symbol}/quality", params={"years": 1}, timeout=300)
    body = r.json()
    if r.status_code != 200:
        return {"_http_status": r.status_code, **body}
    # Les scores ne sont pas le sujet : on garde l'enveloppe et la forme de `data`
    # (clés et un exercice), pas les 169 Ko de séries.
    data = body.get("data") or {}
    body["_data_keys"] = sorted(data) if isinstance(data, dict) else None
    return body


async def main(out_path):
    replayer = Replayer()
    app = make_app(replayer)

    # Le chemin SEC des scores est injoignable sans contact : la route retombe
    # sur le vrai chemin yfinance.
    async def no_sec(symbol, edgar, yfsvc, years):
        return await quality.get_quality_without_sec(symbol, yfsvc, years)

    quality.get_quality = no_sec

    out = {
        "_provenance": (
            "route reelle get_quality_scores du back (main apres #291), vrai YFinanceService (reseau reel), "
            "vrais read_shelf_registration/build_shelf_registration ; index submissions REJOUE depuis "
            "docs/phase0/dilution-brut.json (ARDX, EOG, TMDX, RIO, MSTR, lus au MCP le 2026-11-16) et "
            "tests/fixtures/cik_cinq_familles/submissions_DMRC_table.json (index entier) ; scores par le chemin "
            "yfinance meme pour un titre americain, etiquete `source: edgar` par la route (le chemin SEC exige un contact absent du poste) ; MPWR (source_unavailable) et KEX "
            "(empty_submissions) : pannes SIMULEES ; DMRC_SANS_AVIS : DMRC sans ses lignes EFFECT ; TMDX_INCOMPLET : TMDX avec une page `files` DERIVEE "
            "(filingTo 2026-11-01) ; years=1 ; voir gen_quality_shelf_2026_11_16.py"
        )
    }
    for s in SYMBOLS:
        replayer.incomplete = s == "TMDX_INCOMPLET"
        replayer.no_effect = s == "DMRC_SANS_AVIS"
        body = await get(app, ROUTE_SYMBOL.get(s, s))
        # Les séries de scores pèsent des dizaines de Ko et ne servent pas ici.
        if isinstance(body.get("data"), dict):
            body["data"] = {k: body["data"][k] for k in ("currency", "entity_name", "years") if k in body["data"]}
            body["data"]["years"] = (body["data"].get("years") or [])[:1]
            body["_data_trimmed_to"] = ["currency", "entity_name", "years[:1]"]
        out[s] = body
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=2, default=str)
    for s in SYMBOLS:
        b = out[s]
        if "_http_status" in b:
            print(s, b["_http_status"], b.get("error"), b.get("detail"))
            continue
        blk = b.get("shelf_registration")
        print(s, b.get("source"), b.get("shelf_registration_unavailable_reason"),
              None if blk is None else (blk["index_complete_for_window"],
                                        [(r["form"], r["filing_date"], r["three_year_limit"]) for r in blk["registrations"]]))


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1]))
