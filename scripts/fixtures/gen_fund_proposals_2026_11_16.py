"""Produit `scripts/fixtures/fund_proposals_2026_11_16.json` du front.

Copié ici pour la traçabilité ; il ne tourne PAS depuis le front. Lancé depuis
la racine de `finterminal-back` (`main` au 2026-11-16, `ca402c2`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

Même base d'exemple que `gen_fund_book_scorecard_2026_11_16.py` (importé, pas
recopié) : cinq propositions insérées comme le fait `scripts.record_proposal`,
symboles FICTIFS `EXA`, `EXB`, `EXC.T`, `EXD`. Les payloads sortent de la VRAIE
route `get_fund_proposals` (`app/routes/fund.py`) :

- `journal`   : sans filtre, `limit` par défaut (100) ;
- `truncated` : `limit=2`, pour la coupe que `window.truncated` nomme ;
- `by_role`   : `role=analyste-energie`, le filtre servi dans `window` ;
- `unreachable` : `AsyncSessionLocal = None`.

La réponse de PRODUCTION (journal vide) est dans `fund_proposals_prod` du JSON,
lue par le MCP le 2026-11-16 et recopiée telle quelle.
"""

import asyncio
import json
import os
import sys

sys.path.insert(0, os.getcwd())
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from datetime import datetime, timezone

from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.db import database as db_module
from app.db.models import Base
from app.routes import fund as fund_routes

import gen_fund_book_scorecard_2026_11_16 as base_gen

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


async def main(out):
    engine = create_async_engine("sqlite+aiosqlite:///:memory:")
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    factory = async_sessionmaker(engine, expire_on_commit=False, class_=AsyncSession)
    add = base_gen.add

    await add(factory, recorded_at=datetime(2026, 11, 9, 14, 0, tzinfo=UTC), symbol="EXA",
              role="analyste-tech", conviction=4, horizon=180,
              thesis="Exemple : marge brute en hausse sur quatre trimestres.")
    await add(factory, recorded_at=datetime(2026, 11, 9, 14, 5, tzinfo=UTC), symbol="EXB",
              role="analyste-energie", conviction=2, horizon=90,
              thesis="Exemple : stocks en baisse, valorisation sous la médiane.")
    await add(factory, recorded_at=datetime(2026, 11, 10, 14, 0, tzinfo=UTC), symbol="EXC.T",
              role="analyste-tech", conviction=3, horizon=365,
              thesis="Exemple : ligne cotée en yen, hors des devises du livre.")
    await add(factory, recorded_at=datetime(2026, 11, 11, 21, 0, tzinfo=UTC),
              symbol="EXB", role="analyste-energie", conviction=2, horizon=90,
              thesis="Exemple : solde de la ligne.", action="EXIT", position=False)
    await add(factory, recorded_at=datetime(2026, 11, 13, 22, 0, tzinfo=UTC), symbol="EXD",
              role="analyste-sante", conviction=5, horizon=180,
              thesis="Exemple : proposée après la clôture du vendredi.")

    db_module.AsyncSessionLocal = factory
    journal = await fund_routes.get_fund_proposals(role=None, symbol=None, limit=100)
    truncated = await fund_routes.get_fund_proposals(role=None, symbol=None, limit=2)
    by_role = await fund_routes.get_fund_proposals(role="analyste-energie", symbol=None, limit=100)
    db_module.AsyncSessionLocal = None
    unreachable = await fund_routes.get_fund_proposals(role=None, symbol=None, limit=100)
    await engine.dispose()

    payload = {
        "_provenance": "route reelle get_fund_proposals du back sur base SQLite d'exemple (gen_fund_proposals_2026_11_16.py) ; fund_proposals_prod = reponse de production lue par le MCP le 2026-11-16",
        "journal": journal,
        "truncated": truncated,
        "by_role": by_role,
        "unreachable": unreachable,
        "fund_proposals_prod": PROD,
    }
    with open(out, "w", encoding="utf-8") as fh:
        json.dump(payload, fh, ensure_ascii=False, indent=2, default=str)
    print("ok", len(journal["data"]["proposals"]), "propositions")


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1]))
