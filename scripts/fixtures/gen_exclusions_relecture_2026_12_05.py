"""Produit `scripts/fixtures/exclusions_relecture_2026_12_05.json` (F74, back D101).

Copié ici pour la traçabilité ; il ne tourne PAS depuis le front. Lancé depuis
la racine de `finterminal-back` (`main` au 2026-12-05, `8270548`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

Les payloads sortent de la VRAIE route `check_exclusions` sur la base SQLite
d'EXEMPLE de `gen_exclusions_2026_11_16.py` (sociétés et symboles fictifs). Seul
le jour de dernière vérification (`last_checked_on`) change d'un cas à l'autre.
La route date sa réponse du jour : les âges sont comptés depuis le jour du
lancement. `not_said` sort du vrai `build_check_payload` appelé sans les dates.
"""

import asyncio
import importlib.util
import json
import os
import sys
from datetime import datetime, timedelta, timezone

sys.path.insert(0, os.getcwd())

from sqlalchemy import update

from app.db import database as db_module
from app.db.models import ExclusionSourceState
from app.routes import exclusions as routes
from app.services.exclusions import build_check_payload

spec = importlib.util.spec_from_file_location(
    "gen_base", os.path.join(os.path.dirname(os.path.abspath(__file__)), "gen_exclusions_2026_11_16.py")
)
gen_base = importlib.util.module_from_spec(spec)
spec.loader.exec_module(gen_base)

TODAY = datetime.now(timezone.utc).date()


async def case(ages):
    """`ages` : source -> jours depuis la dernière vérification (`None` = jamais datée) ; les autres : 0."""
    engine, factory = await gen_base.base(True)
    db_module.AsyncSessionLocal = factory
    async with factory() as session:
        await session.execute(update(ExclusionSourceState).values(last_checked_on=TODAY))
        for source, age in ages.items():
            await session.execute(
                update(ExclusionSourceState)
                .where(ExclusionSourceState.source == source)
                .values(last_checked_on=None if age is None else TODAY - timedelta(days=age))
            )
        await session.commit()
    body = await routes.check_exclusions(symbols="EXA,EXD")
    await engine.dispose()
    return body


async def main(out):
    payload = {
        "_provenance": "route reelle check_exclusions sur la base SQLite d'exemple (societes et symboles fictifs), seul last_checked_on varie ; not_said = vrai build_check_payload sans les dates. Voir gen_exclusions_relecture_2026_12_05.py",
        "one_late": await case({"ohchr": 27}),
        "all_fresh": await case({}),
        "two_late": await case({"ohchr": 27, "klp": 11}),
        "at_limit": await case({"ohchr": 10}),
        "undated": await case({"afsc": None}),
        "not_said": {
            "source": "database",
            "data": build_check_payload(["EXD"], {}, as_of=TODAY, sources_ready=["afsc", "ohchr"]),
            "family": "exclusions",
        },
    }
    with open(out, "w", encoding="utf-8") as fh:
        json.dump(payload, fh, ensure_ascii=False, indent=2, default=str)
        fh.write("\n")
    for key, body in payload.items():
        if key != "_provenance":
            print(key, body["data"]["coverage"]["sources_not_reverified"])


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1]))
