"""Produit `scripts/fixtures/exclusions_sources_2026_11_28.json` du front.

Lancé depuis la racine de `finterminal-back` (`main` au 2026-11-28, `5f5885e`,
la route sert `checked_on`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

La VRAIE route `exclusion_sources_state` sur la base SQLite d'exemple de
`gen_exclusions_2026_11_16.py` (voisin de ce fichier) : liste écrite le 08/11
ou le 14/11, fichier vérifié le 14/11, `un_sc` jamais ingérée.
"""

import asyncio
import importlib.util
import json
import os
import sys

sys.path.insert(0, os.getcwd())

_spec = importlib.util.spec_from_file_location(
    "gen_exclusions", os.path.join(os.path.dirname(os.path.abspath(__file__)), "gen_exclusions_2026_11_16.py"))
gen = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(gen)


async def main(out):
    engine, factory = await gen.base(True)
    gen.db_module.AsyncSessionLocal = factory
    sources = await gen.routes.exclusion_sources_state()
    await engine.dispose()
    payload = {
        "_provenance": "route reelle du back (exclusion_sources_state) sur base SQLite d'exemple ; voir gen_exclusions_sources_2026_11_28.py",
        "sources": sources,
    }
    with open(out, "w", encoding="utf-8") as fh:
        json.dump(payload, fh, ensure_ascii=False, indent=2, default=str)
    print("ok", [(s["source"], s["snapshot_date"], s["checked_on"]) for s in sources["data"]["sources"]])


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1]))
