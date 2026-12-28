"""Reconstruit les réponses de `/api/v1/macro/bis/*` (back #1450) depuis les
fixtures RÉELLES de la PR back (`tests/fixtures/bis/*_reduit.csv`, extraits des
archives data.bis.org du 2026-12-22), sans réseau : le job `refresh_bis` écrit
dans une base SQLite en mémoire, puis la VRAIE route est appelée.

La route n'était pas en production le 2026-12-28 : ce n'est pas une copie de
la production, c'est la sortie du code du back sur des octets de la BRI.

À lancer depuis la racine du back (copie de la PR) :
    PYTHONPATH=. <back>/.venv/Scripts/python <front>/scripts/fixtures/gen_macro_bis_2026_12_28.py \
        <front>/scripts/fixtures/macro_bis_2026_12_28.json
"""

import json
import sys
from datetime import date

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.db import database as db_module
from app.routes import macro_bis
from tests import test_bis as t

OUT = sys.argv[1]
mp = pytest.MonkeyPatch()
mp.setattr(macro_bis, "today_utc", lambda: date(2026, 12, 28))

loaded = t._factory()
t._run(loaded, t._fetch(), mp)
empty = t._factory()

app = FastAPI()
app.include_router(macro_bis.router)


def get(factory, path, **params):
    mp.setattr(db_module, "AsyncSessionLocal", factory)
    with TestClient(app) as client:
        r = client.get(path, params=params)
        assert r.status_code == 200, (path, r.status_code)
        return r.json()


P, C = "/api/v1/macro/bis/policy-rates", "/api/v1/macro/bis/credit"
out = {
    "_provenance": "scripts/fixtures/gen_macro_bis_2026_12_28.py sur la PR back #1450 (commit 4940c01)",
    "policy_latest": get(loaded, P),
    "policy_BR": get(loaded, P, area="BR"),
    "policy_US": get(loaded, P, area="US"),
    "policy_XM": get(loaded, P, area="XM"),
    "policy_AR": get(loaded, P, area="AR"),
    "policy_ZZ": get(loaded, P, area="ZZ"),
    "credit_latest": get(loaded, C),
    "credit_FR": get(loaded, C, area="FR"),
    "credit_XM": get(loaded, C, area="XM"),
    "credit_5R": get(loaded, C, area="5R"),
    "no_rows": get(empty, P),
    "store_unreachable": get(None, C),
}
mp.undo()
with open(OUT, "w", encoding="utf-8") as f:
    json.dump(out, f, ensure_ascii=False, indent=1)
print("ok", {k: (v.get("unavailable_reason") if isinstance(v, dict) else None) for k, v in out.items()})
