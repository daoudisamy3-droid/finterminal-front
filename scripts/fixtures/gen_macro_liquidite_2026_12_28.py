"""Régénère `macro_liquidite_2026_12_28.json` : les réponses des deux routes du
sous-onglet « Liquidité et stress » ajoutées le 28/12/2026, RECONSTRUITES par
le code même des PR back (#1449 Trésor, #1452 OFR) sur leurs fixtures réelles.

Rien n'est écrit à la main : chaque réponse sort de la route FastAPI, servie
par un vrai moteur SQLite rempli par le job de la PR, exactement comme dans
`tests/test_treasury.py` et `tests/test_ofr.py` côté back.

Usage (depuis la racine de chaque copie back, l'environnement du back) :

    cd <copie back #1449> && <back>/.venv/Scripts/python <front>/scripts/fixtures/gen_macro_liquidite_2026_12_28.py treasury <sortie>
    cd <copie back #1452> && <back>/.venv/Scripts/python <front>/scripts/fixtures/gen_macro_liquidite_2026_12_28.py ofr <sortie>

Chaque appel met à jour SA partie du fichier de sortie et garde l'autre.
"""

import asyncio
import json
import os
import sys
from pathlib import Path

sys.path.insert(0, os.getcwd())

from fastapi import FastAPI  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from app.db import database as db_module  # noqa: E402


def _call(router, factory, path, params=None):
    db_module.AsyncSessionLocal = factory
    app = FastAPI()
    app.include_router(router)
    with TestClient(app) as client:
        r = client.get(path, params=params or {})
    assert r.status_code == 200, (path, r.status_code, r.text[:200])
    return r.json()


def treasury() -> dict:
    from tests import test_treasury as t

    t.route.today_utc = lambda: t.TODAY
    loaded = t._loaded_factory()
    base = "/api/v1/macro/us/treasury"
    return {
        "_today": t.TODAY.isoformat(),
        "debt": _call(t.route.router, loaded, f"{base}/debt"),
        "debt_since_1997": _call(t.route.router, loaded, f"{base}/debt", {"start": "1997-01-01"}),
        "interest": _call(t.route.router, loaded, f"{base}/interest"),
        "debt_no_rows": _call(t.route.router, t._factory(), f"{base}/debt"),
        "interest_store_unreachable": _call(t.route.router, None, f"{base}/interest"),
    }


def ofr() -> dict:
    from tests import test_ofr as t

    loaded = t._loaded_factory()
    # Le cas de la PR back : le financement du 23/12 servi `null`, avec sa raison.
    holed = t._engine_factory()
    obs = t._all_observations()
    t._by(obs, "OFR_FSI_FUNDING", "2026-12-23").update(value=None, missing_reason=t.ofr.MISSING_NOT_PUBLISHED)
    asyncio.run(t.refresh_ofr.run(session_factory=holed, fetch=t._fetch_ok(obs), today=t.TODAY, dry_run=False, now=t.NOW))
    return {
        "_today": t.TODAY.isoformat(),
        "series": _call(t.router, loaded, t.PATH),
        "series_funding_null": _call(t.router, holed, t.PATH),
        "no_rows": _call(t.router, t._engine_factory(), t.PATH),
        "store_unreachable": _call(t.router, None, t.PATH),
    }


if __name__ == "__main__":
    part, out = sys.argv[1], Path(sys.argv[2])
    current = json.loads(out.read_text(encoding="utf-8")) if out.exists() else {}
    current[part] = treasury() if part == "treasury" else ofr()
    current["_provenance"] = (
        "Réponses des routes reconstruites par scripts/fixtures/gen_macro_liquidite_2026_12_28.py "
        "sur les fixtures réelles des PR back #1449 (Trésor) et #1452 (OFR), le 28/12/2026."
    )
    out.write_text(json.dumps(current, ensure_ascii=False, sort_keys=True) + "\n", encoding="utf-8")
    print(part, "écrit dans", out)
