"""Produit `scripts/fixtures/macro_revisions_2026_11_18.json` du front.

Copié ici pour la traçabilité ; il ne tourne PAS depuis le front. Lancé depuis
la racine de `finterminal-back` (`main` au 2026-11-18, `a9fa12e`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

Tous les corps sortent de la VRAIE route `macro_us_revisions`
(`app/routes/macro.py`, back `#382`) avec le VRAI `FredClient`. Le poste n'a
pas de clé FRED : seul le transport HTTP du client est remplacé, et il rejoue
le gel RÉEL de R61-0 (`docs/phase0/alfred-revisions-brut.json`, millésimes lus
le 2026-11-18 à 02:37 UTC par l'export public d'ALFRED), retraduit en lignes
`series/observations` temps réel — exactement ce que fait
`tests/test_alfred_revisions.py`. La date du jour est figée au 2026-11-18, jour
du gel. Le corps des emplois est recoupé au MCP de production le même matin
(`macro_us_revisions('NONFARM_PAYROLLS')`, épinglé par le check).

Variantes, par la même route, une cause chacune :

- `fred_key_missing` : client sans clé → aucun appel ;
- `fred_unavailable` : FRED répond 500 ;
- `truncated` : `count` dépasse les lignes rendues (refus, jamais une partie) ;
- `no_rows` : réponse vide ;
- `unknown_key` : clé hors du panel → 422 de la route, corps tel que servi.
"""

import json
import os
import sys
from datetime import date, timedelta
from pathlib import Path
from urllib.parse import parse_qs, urlparse

sys.path.insert(0, os.getcwd())

import httpx
from fastapi import FastAPI
from fastapi.testclient import TestClient

import app.routes.macro as macro
from app.services import alfred_revisions as ar
from app.services.fred import FredClient
from app.services.rate_limiter import RateLimiter
from tests.conftest import FakeCache, attach_mock

TODAY = date(2026, 11, 18)
BRUT = json.loads((Path("docs") / "phase0" / "alfred-revisions-brut.json").read_text(encoding="utf-8"))


def api_rows(history):
    rows = []
    for d, h in history.items():
        for i, (v, x) in enumerate(h):
            end = (date.fromisoformat(h[i + 1][0]) - timedelta(days=1)).isoformat() if i + 1 < len(h) else "9999-12-31"
            rows.append({"realtime_start": v, "realtime_end": end, "date": d, "value": repr(x)})
    return rows


def replay(status=200, count_extra=0, empty=False):
    def handler(request):
        if status != 200:
            return httpx.Response(status)
        q = {k: v[0] for k, v in parse_qs(urlparse(str(request.url)).query).items()}
        key = next(k for k, s in ar.PANEL.items() if s.series_id == q["series_id"])
        rows = [] if empty else api_rows(BRUT["series"][key]["history"])
        return httpx.Response(200, json={"count": len(rows) + count_extra, "observations": rows})

    return handler


def client_for(handler, key="test"):
    c = FredClient(api_key=key, cache=FakeCache(), limiter=RateLimiter(10_000, capacity=10_000))
    attach_mock(c, handler)
    return c


def get(client, key):
    macro.today_local = lambda: TODAY
    app = FastAPI()
    app.include_router(macro.router)
    app.state.cache = FakeCache()
    app.state.fred = client
    r = TestClient(app).get(f"/api/v1/macro/us/revisions/{key}")
    return {"http_status": r.status_code, "body": r.json()}


def main(out_path):
    latest = {}
    for key in ar.PANEL:
        res = get(client_for(replay()), key)
        assert res["http_status"] == 200 and res["body"]["source"] == "fred", (key, res)
        latest[key] = res["body"]
    payload = {
        "_provenance": (
            "route reelle du back (macro_us_revisions, #382) avec le vrai FredClient, transport HTTP "
            "rejouant le gel reel de R61-0 (millesimes ALFRED lus le 2026-11-18 a 02:37 UTC), date du "
            "jour figee au 2026-11-18 ; NONFARM_PAYROLLS recoupe au MCP de production le meme matin ; "
            "variantes par la meme route : sans cle, FRED en 500, reponse tronquee, reponse vide, "
            "cle hors panel (422) ; voir gen_macro_revisions_2026_11_18.py"
        ),
        "latest": latest,
        "fred_key_missing": get(client_for(replay(), key=None), "GDP")["body"],
        "fred_unavailable": get(client_for(replay(status=500)), "GDP")["body"],
        "truncated": get(client_for(replay(count_extra=1)), "GDP")["body"],
        "no_rows": get(client_for(replay(empty=True)), "GDP")["body"],
        "unknown_key": get(client_for(replay()), "M2"),
    }
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(payload, fh, ensure_ascii=False, separators=(",", ":"))
        fh.write("\n")
    for key, body in latest.items():
        d = body["data"]
        print(key, d["latest_vintage"], d["window"]["complete"], d["stats"]["mean_abs"], len(json.dumps(body)))
    for k in ("fred_key_missing", "fred_unavailable", "truncated", "no_rows"):
        print(k, payload[k].get("unavailable_reason"))
    print("unknown_key", payload["unknown_key"]["http_status"])


if __name__ == "__main__":
    main(sys.argv[1])
