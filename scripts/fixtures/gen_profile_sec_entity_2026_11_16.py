"""Produit `scripts/fixtures/profile_sec_entity_2026_11_16.json` du front (R7-2).

Copié ici pour la traçabilité ; il ne tourne PAS depuis le front. Lancé depuis
la racine de `finterminal-back` (`main` après `#264`, bloc `sec_entity`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

La VRAIE route `get_profile` (`app/routes/ticker.py`) est montée avec le VRAI
routeur et le VRAI `YFinanceService` (réseau réel) ; `sec_entity.read_sec_entity`
et `build_sec_entity` sont ceux de l'application. FMP n'a pas de clé (pas de
clé sur le poste) : le vrai `FMPService` est construit SANS clé, comme
`app.main` le fait sur ce poste, et la route retombe sur `.info`.

Le poste n'a PAS de contact SEC déclaré et on ne le déguise pas. L'index
`submissions` est donc REJOUÉ depuis les champs d'entité figés par la Phase 0
du back (`docs/phase0/profil-sec-brut.json`, lus au MCP le 2026-11-16 sur le
CIK de la table) — les seuls champs que `build_sec_entity` lit. Le rejoueur
lève `TickerNotFoundError` sur un symbole absent de ce gel : c'est ce que la
production sert pour TCEHY (`not_in_sec_ticker_table`, lu au MCP le même jour).

Deux pannes sont SIMULÉES par le rejoueur, et nommées comme telles dans
`_provenance` : `SourceUnavailableError` sur MPWR, `DataIncompleteError` sur
KEX — pour faire passer la vraie route par ses deux dernières raisons.
"""

import asyncio
import json
import os
import sys

sys.path.insert(0, os.getcwd())

import httpx
from fastapi import FastAPI

from app.cache import Cache
from app.exceptions import (
    DataIncompleteError,
    OutOfCoverageError,
    SourceUnavailableError,
    TickerNotFoundError,
)
from app.main import out_of_coverage_handler
from app.routes import ticker as routes
from app.services.fmp import FMPService
from app.services.yfinance_service import YFinanceService

FROZEN = "docs/phase0/profil-sec-brut.json"

SYMBOLS = [
    "TTAN",     # fin d'exercice au 31 janvier, une place
    "RIO",      # deux symboles, deux places ; code pays EDGAR « X0 »
    "DMRC",     # deux statuts de déposant (`<br>` coupé)
    "RS",       # coquille de la SEC dans la description, servie telle quelle
    "AIXA.DE",  # hors grille US : aucun appel
    "TCEHY",    # absent de la table des symboles de la SEC
    "MPWR",     # panne SEC SIMULÉE
    "KEX",      # index vide SIMULÉ
    "ZZZQEXEMPLE.DE",  # symbole inconnu : 404 de la route
]
SIMULATED = {
    "MPWR": SourceUnavailableError("edgar", "panne simulee par le rejoueur"),
    "KEX": DataIncompleteError("index vide simule par le rejoueur"),
}


class FrozenSubmissions:
    """Rejoue l'index `submissions` depuis le gel de la Phase 0 du back."""

    def __init__(self, rows):
        self.rows = rows

    async def get_submissions(self, symbol):
        if symbol in SIMULATED:
            raise SIMULATED[symbol]
        row = self.rows.get(symbol) or {}
        if row.get("http_status") != 200 or not row.get("entity"):
            raise TickerNotFoundError(404)
        return dict(row["entity"])


def make_app(rows):
    app = FastAPI()
    app.include_router(routes.router)
    app.add_exception_handler(OutOfCoverageError, out_of_coverage_handler)
    cache = Cache()
    app.state.cache = cache
    # Le VRAI FMPService, sans cle comme l'app le construit sur le poste :
    # il refuse, et la route retombe sur `.info`.
    app.state.fmp = FMPService(api_key=None, cache=cache)
    app.state.edgar = FrozenSubmissions(rows)
    app.state.yfinance = YFinanceService(cache=cache)
    return app


async def get(app, symbol):
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://exemple") as c:
        r = await c.get(f"/api/v1/ticker/{symbol}/profile", timeout=300)
    body = r.json()
    if r.status_code != 200:
        return {"_http_status": r.status_code, **body}
    # Seule l'enveloppe et l'identité utile au bloc sont gardées : `data` est
    # le `.info` brut (170 clés), sans rapport avec ce bloc.
    data = body.get("data") or {}
    if isinstance(data, list):
        data = data[0] if data else {}
    keep = ("symbol", "longName", "shortName", "currency", "financialCurrency", "exchange")
    body["data"] = {k: data.get(k) for k in keep if k in data}
    body["_data_trimmed_to"] = list(keep)
    return body


async def main(out_path):
    with open(FROZEN, encoding="utf-8") as fh:
        rows = json.load(fh)["rows"]
    app = make_app(rows)
    out = {
        "_provenance": (
            "route reelle get_profile du back (main apres #264), vrai YFinanceService (reseau reel), "
            "vrais read_sec_entity/build_sec_entity ; index submissions REJOUE depuis "
            "docs/phase0/profil-sec-brut.json (champs d'entite lus au MCP le 2026-11-16, CIK de la table) ; "
            "MPWR (source_unavailable) et KEX (empty_submissions) : pannes SIMULEES par le rejoueur ; "
            "data reduit a six cles ; voir gen_profile_sec_entity_2026_11_16.py"
        )
    }
    for s in SYMBOLS:
        out[s] = await get(app, s)
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=2, default=str)
    for s in SYMBOLS:
        b = out[s]
        if "_http_status" in b:
            print(s, b["_http_status"], b.get("detail"))
            continue
        print(s, b.get("source"), b.get("sec_entity_unavailable_reason"),
              json.dumps(b.get("sec_entity"), ensure_ascii=True)[:160])


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1]))
