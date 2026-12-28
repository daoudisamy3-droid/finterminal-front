"""Produit `scripts/fixtures/macro_eurostat_2026_12_28.json` du front.

Copié ici pour la traçabilité ; il ne tourne PAS depuis le front. Lancé depuis
la racine de `finterminal-back`, branche de la PR #1448 (`1456bfa`), avec le
`.venv` du back :

    .venv/Scripts/python <ce fichier> <chemin du json>

Tous les corps sortent de la VRAIE route `macro_eurostat` (`app/routes/macro.py`)
sur une base SQLite remplie par le VRAI job (`scripts/refresh_eurostat.py`) à
partir des cinq réponses RÉELLES d'Eurostat capturées le 2026-12-28
(`tests/fixtures/eurostat/`, voir leur README) — le même montage que
`tests/test_eurostat.py`. Rien n'est écrit à la main :

- `empty` : table vide (`no_rows`), avant le premier chargement ;
- `latest.<indicateur>` : sans paramètre, la dernière valeur de chaque zone ;
- `euro.<indicateur>` : ce que la section demande, `geo=EA21&start=2023-12` ;
- `detail_fr_inflation` : `geo=FR` (tout l'historique d'une zone) ;
- `unknown_zone` : `unemployment?geo=EA20` (zone absente du jeu, nommée) ;
- `unreachable` : base injoignable (`store_unreachable`).
"""

import json
import sys

sys.path.insert(0, ".")

from fastapi import FastAPI  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from app.db import database as db_module  # noqa: E402
from app.routes import macro  # noqa: E402
from app.services import eurostat_read  # noqa: E402
from tests import test_eurostat as t  # noqa: E402

KEYS = ["inflation", "unemployment", "gdp", "industrial_production"]

_, factory = t._engine_and_factory()
db_module.AsyncSessionLocal = factory
eurostat_read.today_utc = lambda: t.TODAY
app = FastAPI()
app.include_router(macro.router)
with TestClient(app) as c:
    get = lambda k, **p: c.get(f"/api/v1/macro/eurostat/{k}", params=p).json()  # noqa: E731
    out = {"empty": get("inflation")}
    t._run(factory, t._Fetch())
    out["latest"] = {k: get(k) for k in KEYS}
    out["euro"] = {k: get(k, geo="EA21", start="2023-12") for k in KEYS}
    out["detail_fr_inflation"] = get("inflation", geo="FR")
    out["unknown_zone"] = get("unemployment", geo="EA20")
    db_module.AsyncSessionLocal = None
    out["unreachable"] = get("gdp")

out["_provenance"] = {
    "back_pr": 1448,
    "back_commit": "1456bfa",
    "today": t.TODAY.isoformat(),
    "eurostat_fixtures": "tests/fixtures/eurostat/ (réponses réelles du 2026-12-28)",
}
with open(sys.argv[1], "w", encoding="utf-8") as f:
    json.dump(out, f, ensure_ascii=False, indent=1)
    f.write("\n")
