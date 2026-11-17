"""Produit `scripts/fixtures/profile_listing_2026_11_17.json` du front (R33-2).

Copié ici pour la traçabilité ; il ne tourne PAS depuis le front. Lancé depuis
la racine de `finterminal-back` (`main` après `#337`, bloc `listing`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

La VRAIE route `get_profile` (`app/routes/ticker.py`) est montée avec le VRAI
routeur et le VRAI `YFinanceService` (réseau réel, Yahoo répond au poste) ;
`listing_metadata.read_listing` et `listing_block` sont ceux de l'application.
FMP n'a pas de clé sur le poste : le vrai `FMPService` est construit SANS clé,
comme `app.main` le fait ici, et la route retombe sur `.info`. La SEC n'est pas
interrogée (pas de contact déclaré sur le poste) : un rejoueur muet rend
`not_in_sec_ticker_table`, sans rapport avec ce bloc.

La voie FMP — celle de la production pour un titre US — passe par un
rejoueur : `EOGF` et `EOGM` reçoivent le corps FMP d'EOG lu
au MCP en production (`profile_listing_prod_2026_11_17.json`) ; le bloc vient
alors d'un `get_info` à part, comme en production.

Cas DÉRIVÉS d'un `.info` réel par un enrobage du vrai service, et nommés comme
tels dans `_provenance` — pour faire passer la vraie route par les raisons que
les titres réels ne servent pas :
  MPWR  `get_info` lève `SourceUnavailableError` et FMP n'a pas de clé : 503 ;
  EOGM  profil FMP servi, `get_info` en panne : bloc `null` ;
  EOG_INFO_VIDE  `.info` sans aucune des trois clés : bloc `null` ;
  EOG_SANS_FUSEAU  `.info` d'EOG sans `exchangeTimezoneName` ;
  EOG_FUSEAU_INCONNU  `.info` d'EOG avec un fuseau qui n'existe pas ;
  EOG_SANS_PREMIERE_SEANCE  `.info` d'EOG sans `firstTradeDateMilliseconds`.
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
    OutOfCoverageError,
    SourceUnavailableError,
    TickerNotFoundError,
)
from app.main import out_of_coverage_handler
from app.routes import ticker as routes
from app.services.fmp import FMPService
from app.services.yfinance_service import YFinanceService

SYMBOLS = [
    "EOG",       # NYSE, New York, 1989-10-04 (production : même date, lue au MCP)
    "BHP.AX",    # Sydney : la date recule d'un jour si on la lit en UTC
    "AIXA.DE",   # Xetra, Berlin
    "6525.T",    # Tokyo, cotée en 2023
    "SPY",       # un fonds coté
    "MPWR",      # panne Yahoo SIMULÉE
    "EOGF",
    "EOGM",
    "EOG_INFO_VIDE",
    "EOG_SANS_FUSEAU",
    "EOG_FUSEAU_INCONNU",
    "EOG_SANS_PREMIERE_SEANCE",
    "ZZZQEXEMPLE.DE",  # symbole inconnu : 404 de la route
]

PROD = os.path.join(os.path.dirname(os.path.abspath(__file__)), "profile_listing_prod_2026_11_17.json")
FMP_REPLAYED = {"EOGF", "EOGM"}

DERIVED = {
    "EOGF": ("EOG", lambda i: i),
    "EOG_INFO_VIDE": (
        "EOG",
        lambda i: {
            k: v
            for k, v in i.items()
            if k not in ("fullExchangeName", "exchangeTimezoneName", "firstTradeDateMilliseconds")
        },
    ),
    "EOG_SANS_FUSEAU": ("EOG", lambda i: {k: v for k, v in i.items() if k != "exchangeTimezoneName"}),
    "EOG_FUSEAU_INCONNU": ("EOG", lambda i: {**i, "exchangeTimezoneName": "Europe/Atlantide"}),
    "EOG_SANS_PREMIERE_SEANCE": (
        "EOG",
        lambda i: {k: v for k, v in i.items() if k != "firstTradeDateMilliseconds"},
    ),
}


class Derived(YFinanceService):
    """Le vrai service ; seuls les cas nommés plus haut sont dérivés."""

    async def get_info(self, symbol):
        if symbol in ("MPWR", "EOGM"):
            raise SourceUnavailableError("yfinance", "panne simulee par le generateur")
        if symbol in DERIVED:
            real, patch = DERIVED[symbol]
            return patch(dict(await super().get_info(real)))
        return await super().get_info(symbol)


class ReplayedFmp(FMPService):
    """Le vrai FMPService sans clé ; deux symboles rejouent le corps de production."""

    async def get_profile(self, symbol):
        if symbol in FMP_REPLAYED:
            with open(PROD, encoding="utf-8") as fh:
                return json.load(fh)["EOG"]["data"]
        return await super().get_profile(symbol)


class MuteSec:
    async def get_submissions(self, symbol):
        raise TickerNotFoundError(404)


def make_app():
    app = FastAPI()
    app.include_router(routes.router)
    app.add_exception_handler(OutOfCoverageError, out_of_coverage_handler)
    cache = Cache()
    app.state.cache = cache
    app.state.fmp = ReplayedFmp(api_key=None, cache=cache)
    app.state.edgar = MuteSec()
    app.state.yfinance = Derived(cache=cache)
    return app


async def get(app, symbol):
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://exemple") as c:
        r = await c.get(f"/api/v1/ticker/{symbol}/profile", timeout=300)
    body = r.json()
    if r.status_code != 200:
        return {"_http_status": r.status_code, **body}
    # Seule l'enveloppe et l'identité utile sont gardées : `data` est le
    # `.info` brut (170 clés), sans rapport avec ce bloc.
    data = body.get("data") or {}
    if isinstance(data, list):
        data = data[0] if data else {}
    # Clés `.info` puis clés FMP (voie rejouée) : `ipoDate` reste, pour
    # prouver qu'il n'est jamais lu comme première séance.
    keep = (
        "symbol", "longName", "shortName", "currency", "exchange", "fullExchangeName",
        "companyName", "exchangeFullName", "ipoDate",
    )
    body["data"] = {k: data.get(k) for k in keep if k in data}
    body["_data_trimmed_to"] = list(keep)
    body.pop("sec_entity", None)
    body.pop("sec_entity_unavailable_reason", None)
    return body


async def main(out_path):
    app = make_app()
    out = {
        "_provenance": (
            "route reelle get_profile du back (main apres #337), vrai YFinanceService (reseau reel, "
            "2026-11-17), vrais read_listing/listing_block ; FMP sans cle (repli sur .info) sauf "
            "EOGF et EOGM (corps FMP de production d'EOG lu au MCP, rejoue) ; "
            "MPWR (503) et EOGM (source_unavailable) : panne Yahoo SIMULEE ; "
            "EOG_INFO_VIDE, EOG_SANS_FUSEAU, EOG_FUSEAU_INCONNU, EOG_SANS_PREMIERE_SEANCE : "
            ".info reel d'EOG DERIVE (cles retirees ou fuseau invente) ; sec_entity retire "
            "(SEC non interrogee) ; data reduit a six cles ; voir gen_profile_listing_2026_11_17.py"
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
        print(s, b.get("source"), b.get("listing_unavailable_reason"),
              json.dumps(b.get("listing"), ensure_ascii=True))


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1]))
