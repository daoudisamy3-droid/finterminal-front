"""Produit `scripts/fixtures/benchmark_seance_2026_12_11.json` du front (F111).

Copié ici pour la traçabilité ; il ne tourne PAS depuis le front. Lancé depuis
la racine de `finterminal-back` (`main` après `#1008`, forme v6), pendant la
séance de Londres :

    .venv/Scripts/python <ce fichier> <chemin du json>

La VRAIE route `GET /portfolio/benchmark` et les vrais services (réseau réel),
sur un SQLite en mémoire rempli de transactions d'EXEMPLE sur des titres
publics : même montage que `gen_benchmark_date_2026_12_05.py`, dont `call` est
repris tel quel. La cotation d'`ISDW.L`, son heure et le calendrier de Londres
sont ceux de la source à l'instant du lancement.

- `serie_ecrite` : rien de modifié. Depuis le poste, la série porte déjà une
  ligne du jour en pleine séance, servie `daily_series` ;
- `en_seance` : la ligne du jour d'`ISDW.L` sans clôture (SIMULÉ), le cas lu en
  production à D150, où la série s'arrêtait à la veille : `session_quote`.
"""

import asyncio
import json
import os
import sys
from datetime import datetime, timezone

sys.path.insert(0, os.getcwd())
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from gen_benchmark_date_2026_12_05 import call


async def main(out_path):
    raw = await call()
    day = raw["body"]["valuation_date"]
    now = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
    out = {
        "_provenance": (
            "route reelle get_benchmark du back (main apres #1008, forme v6), appelee par HTTP "
            f"sur une base SQLite d'exemple, sources reelles, le {now}, Londres ouverte ; "
            "seule la ligne du jour d'ISDW.L est retiree dans en_seance ; "
            "voir gen_benchmark_seance_2026_12_11.py"
        ),
        "serie_ecrite": raw,
        "en_seance": await call(day=day, close="none"),
    }
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=2, default=str)
    for name in ("serie_ecrite", "en_seance"):
        body = out[name]["body"]
        bench = body.get("benchmark") or {}
        sys.stdout.write(
            f"{name} {out[name]['_http_status']} {body.get('shape_version')} {body.get('valuation_date')} "
            f"{bench.get('last_price_date')} {bench.get('last_price_source')} "
            f"{bench.get('last_price_priced_at')} {body.get('session_check')}\n"
        )


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1]))
