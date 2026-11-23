"""Produit `scripts/fixtures/islamic_funds_2026_11_23.json` du front (R14-2).

Copie ici pour la tracabilite ; il ne tourne PAS depuis le front. Lance depuis
la racine de `finterminal-back` (branche `fix/d26-fonds-islamiques-503` : la
route de `#507` sortait en 503 une fois sur deux, dette D26) :

    .venv/Scripts/python <ce fichier> <chemin du json>

Les corps sortent de la VRAIE route `GET /api/v1/ticker/{s}/islamic-funds`,
application entiere montee dans le processus (`TestClient(app.main.app)`),
vrai `EDGARService` (contact SEC pose sur le poste depuis le 2026-11-22), sans
Redis : chaque appel relit la SEC. Rien n'est ecrit a la main.

Le poste n'a pas de cle FMP : l'ISIN vient de la table `transactions`, ici une
base SQLite EN MEMOIRE d'EXEMPLE, jamais la base du poste ni celle de la
production (`isin_source: portfolio_entry` partout ; en production EOG, CRWD,
RIO, NVO sortent `fmp_profile`, meme ISIN). VOXR y porte deux ISIN (le sien et
celui d'Apple) : `isin_conflict`, aucun fonds ne repond.

Cas : EOG, CRWD, RIO, NVO, AIXA.DE, VOXR (conflit), ZZZZQ (aucun ISIN :
`isin_unknown`), ZZZZQ base injoignable
(`AsyncSessionLocal = None` : `portfolio_store_unreachable`), et la SEC muette
SIMULEE en remplacant `edgar.get_raw` par une levee de `SourceUnavailableError`
et la lecture du cache par un echec (le cache n'est pas vide) : la route sort
en 503, rien n'est servi.
"""

import json
import os
import sys
from datetime import date

sys.path.insert(0, os.getcwd())

from fastapi.testclient import TestClient  # noqa: E402
from sqlalchemy import insert  # noqa: E402
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine  # noqa: E402
from sqlalchemy.pool import StaticPool  # noqa: E402

from app.db import database as db_module  # noqa: E402
from app.db.models import Base, Transaction  # noqa: E402
from app.exceptions import SourceUnavailableError  # noqa: E402
from app.main import app  # noqa: E402

PANEL = ("EOG", "CRWD", "RIO", "NVO", "AIXA.DE", "VOXR", "ZZZZQ")
#: ISIN publics, ceux que le profil FMP sert en production (relevé au MCP le
#: 2026-11-23 par R14-1, 7 sur 7 concordants). Le poste n'a pas de clé FMP :
#: ici ils viennent de la saisie, et la fixture dit `portfolio_entry`.
ENTRIES = [
    ("EOG", "Exemple saisie", "US26875P1012", "USD"),
    ("CRWD", "Exemple saisie", "US22788C1053", "USD"),
    ("RIO", "Exemple saisie", "US7672041008", "USD"),
    ("NVO", "Exemple saisie", "US6701002056", "USD"),
    ("AIXA.DE", "Exemple saisie", "DE000A0WMPJ6", "EUR"),
    ("VOXR", "Exemple saisie", "CA92919F1036", "USD"),
    ("VOXR", "Exemple saisie en conflit", "US0378331005", "USD"),
]


async def sample_base():
    # Une seule connexion : en memoire, chaque connexion neuve serait une base vide.
    engine = create_async_engine("sqlite+aiosqlite:///:memory:", poolclass=StaticPool)
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    factory = async_sessionmaker(engine, expire_on_commit=False, class_=AsyncSession)
    async with factory() as session:
        for ticker, company, isin, currency in ENTRIES:
            await session.execute(insert(Transaction).values(
                date=date(2026, 1, 5), transaction_type="BUY", ticker=ticker, company=company,
                isin=isin, quantity=1.0, unit_price=10.0, currency=currency, fees=0.0,
                net_cash_flow=-10.0, fx_rate_to_eur=1.0))
        await session.commit()
    return engine, factory


def main(out_path):
    out = {"_provenance": (
        "vraie route /api/v1/ticker/{s}/islamic-funds du back (main apres #507), application "
        "montee dans le processus, vrais EDGARService (contact SEC du poste) et FMPService ; "
        "transactions = base SQLite d'EXEMPLE en memoire (AIXA.DE DE000A0WMPJ6, VOXR saisi avec "
        "l'ISIN d'Apple) ; ZZZZQ_store_unreachable avec AsyncSessionLocal = None ; "
        "sec_unavailable SIMULE (get_raw leve SourceUnavailableError, lecture du cache ratee) ; "
        "lu le 2026-11-23 ; voir gen_islamic_funds_2026_11_23.py")}
    with TestClient(app) as client:
        # La base se cree dans la boucle de l'application, celle qui la lira.
        engine, factory = client.portal.call(sample_base)
        db_module.AsyncSessionLocal = factory
        for symbol in PANEL:
            r = client.get(f"/api/v1/ticker/{symbol}/islamic-funds")
            out[symbol] = r.json() if r.status_code == 200 else {"_http_status": r.status_code, **r.json()}

        db_module.AsyncSessionLocal = None
        r = client.get("/api/v1/ticker/ZZZZQ/islamic-funds")
        out["ZZZZQ_store_unreachable"] = r.json()

        edgar = app.state.edgar

        async def mute(url):
            raise SourceUnavailableError("edgar", "simulated outage")

        async def miss(key):
            return None

        # Le cache n'est ni vide ni touche : sa lecture rate, le temps d'un appel.
        real_raw, real_get = edgar.get_raw, edgar.cache.get
        edgar.get_raw, edgar.cache.get = mute, miss
        try:
            r = client.get("/api/v1/ticker/EOG/islamic-funds")
            out["sec_unavailable"] = {"_http_status": r.status_code, **r.json()}
        finally:
            edgar.get_raw, edgar.cache.get = real_raw, real_get
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=2)
    for k, b in out.items():
        if k.startswith("_"):
            continue
        if "_http_status" in b:
            print(k, b["_http_status"], b.get("error"))
            continue
        d = b["data"]
        print(k, d["isin"], d["isin_source"], d["isin_unavailable_reason"],
              d["funds_answered"], d["funds_holding"],
              [(f["fund_symbols"], f["held"], f["held_unavailable_reason"], f["percent_of_net_assets"])
               for f in d["funds"]])


if __name__ == "__main__":
    main(sys.argv[1])
