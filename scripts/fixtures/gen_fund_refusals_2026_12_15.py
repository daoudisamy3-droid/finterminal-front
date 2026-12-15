"""Produit `scripts/fixtures/fund_refusals_2026_12_15.json` du front.

Copié ici pour la traçabilité ; il ne tourne PAS depuis le front. Lancé depuis
la racine de `finterminal-back` (`main` au 2026-12-15, `fe5b807`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

Base SQLite d'EXEMPLE, symboles FICTIFS `EXA`, `EXB`, `EXC.T`, `EXD`. Les motifs
et les preuves sortent de la VRAIE porte `refusal_reasons`
(`app/services/fund_compliance.py`) sur des listes et des statuts d'exemple, et
sont inscrits comme le fait `scripts.record_proposal`. Les payloads sortent de la
VRAIE route `get_fund_proposals` :

- `refus`       : quatre refus, journal des propositions vide ;
- `truncated`   : `limit=2` ;
- `aucun`       : base vide ;
- `unreachable` : `AsyncSessionLocal = None`.

`prod_sans_bloc` : la réponse de production lue par le MCP le 2026-12-15, avant
le déploiement de R90 (aucune clé `refusals`), recopiée telle quelle.
"""

import asyncio
import json
import os
import sys

sys.path.insert(0, os.getcwd())

from datetime import datetime, timezone

from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.db import database as db_module
from app.db.models import Base, FundRefusal
from app.routes import fund as fund_routes
from app.services.fund_compliance import refusal_reasons

UTC = timezone.utc

PROD = {
    "source": "fund_journal",
    "data": {
        "proposals": [],
        "window": {"rows_available": 0, "rows_served": 0, "truncated": False, "role": None, "symbol": None},
        "write_path": {
            "script": "python -m scripts.record_proposal",
            "mcp_write_tool": None,
            "http_write_route": None,
            "timestamp_source": "database_server_clock",
            "append_only": True,
        },
    },
    "family": "fund",
}


def _exclusions(memberships=(), missing=()):
    return {
        "symbols": [{"memberships": list(memberships)}],
        "coverage": {"sources_missing": list(missing)},
    }


def _status(symbol, state, verdict=None, day=None, expired=None):
    return {
        "symbol": symbol,
        "state": state,
        "verdict": verdict,
        "verified_at": day,
        "expired_since_days": expired,
        "unavailable_reason": "store_unreachable" if state is None else None,
    }


LISTED = {
    "source": "afsc",
    "company_name": "Exemple Armement SA",
    "reason": "Exemple : motif publié par la liste",
    "list_date": "2025-07-31",
}

# (jour, symbole, rôle, montant, exclusions, statut, dans l'univers)
CASES = [
    (datetime(2026, 12, 9, 14, 0, tzinfo=UTC), "EXA", "analyste-tech", 1000.0,
     _exclusions([LISTED]), _status("EXA", "verified", "COMPLIANT", "2026-12-01"), True),
    (datetime(2026, 12, 10, 14, 0, tzinfo=UTC), "EXB", "analyste-energie", 1000.0,
     _exclusions(), _status("EXB", "never_verified"), True),
    (datetime(2026, 12, 11, 14, 0, tzinfo=UTC), "EXD", "analyste-sante", 500.0,
     _exclusions(), _status("EXD", "expired", "QUESTIONABLE", "2026-08-01", 46), True),
    (datetime(2026, 12, 14, 21, 0, tzinfo=UTC), "EXC.T", "analyste-tech", 1000.0,
     _exclusions(), _status("EXC.T", None), False),
]


async def main(out):
    engine = create_async_engine("sqlite+aiosqlite:///:memory:")
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    factory = async_sessionmaker(engine, expire_on_commit=False, class_=AsyncSession)
    db_module.AsyncSessionLocal = factory

    aucun = await fund_routes.get_fund_proposals(role=None, symbol=None, limit=100)
    async with factory() as session:
        for day, symbol, role, notional, exclusions, status, in_universe in CASES:
            reasons = refusal_reasons(symbol, exclusions, status, in_universe)
            session.add(FundRefusal(
                refused_at=day, symbol=symbol, role=role, notional_eur=notional,
                motifs=",".join(r["motif"] for r in reasons),
                detail=" | ".join(r["detail"] for r in reasons),
            ))
        await session.commit()

    refus = await fund_routes.get_fund_proposals(role=None, symbol=None, limit=100)
    truncated = await fund_routes.get_fund_proposals(role=None, symbol=None, limit=2)
    db_module.AsyncSessionLocal = None
    unreachable = await fund_routes.get_fund_proposals(role=None, symbol=None, limit=100)
    await engine.dispose()

    payload = {
        "_provenance": "route reelle get_fund_proposals et porte reelle refusal_reasons du back sur base SQLite d'exemple (gen_fund_refusals_2026_12_15.py) ; prod_sans_bloc = reponse de production lue par le MCP le 2026-12-15, avant le deploiement de R90",
        "refus": refus,
        "truncated": truncated,
        "aucun": aucun,
        "unreachable": unreachable,
        "prod_sans_bloc": PROD,
    }
    with open(out, "w", encoding="utf-8") as fh:
        json.dump(payload, fh, ensure_ascii=False, indent=2, default=str)
    print("ok", len(refus["data"]["refusals"]["rows"]), "refus")


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1]))
