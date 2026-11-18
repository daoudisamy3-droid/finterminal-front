"""Produit `scripts/fixtures/macro_chokepoints_2026_11_18.json` du front.

Copié ici pour la traçabilité ; il ne tourne PAS depuis le front. Lancé depuis
la racine de `finterminal-back` (`main` au 2026-11-18, `f79d543`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

Tous les corps sortent de la VRAIE route `portwatch_chokepoints`
(`app/routes/macro.py`, back `#378`). `latest` passe par le VRAI
`PortWatchClient` (réseau réel : ArcGIS public du FMI, sans clé). Les lignes
brutes sont lues UNE fois par le même client, puis rejouées à la route par
`build_chokepoints` pour les variantes, une modification nommée chacune :

- `missing_day` : le jour J-3 retiré du détroit d'Ormuz (`chokepoint6`)
  → ses sommes sur 7 jours passent `null`, les 27 autres restent ;
- `zero_base` : les 7 jours d'il y a un an du détroit de Béring
  (`chokepoint26`) mis à 0 passage → `same_7d_year_ago` 0, `change_pct` null ;
- `portwatch_unreachable` : le client rend `(None, "portwatch_unreachable")` ;
- `empty_response` : le client rend `(None, "portwatch_empty_response")` ;
- `client_missing` : pas de client PortWatch.
"""

import asyncio
import copy
import json
import os
import sys
from datetime import date, timedelta
from types import SimpleNamespace

sys.path.insert(0, os.getcwd())

from app.cache import Cache
from app.routes import macro as routes
from app.services import portwatch as pw


class Replay:
    def __init__(self, rows=None, reason=None):
        self._rows, self._reason = rows, reason

    async def get_chokepoints(self, today):
        if self._rows is None:
            return None, self._reason
        since = (today - timedelta(days=pw.WINDOW_DAYS)).isoformat()
        built = pw.build_chokepoints(self._rows, since)
        if built is None:
            return None, "portwatch_empty_response"
        return pw.with_age(built, today), None


async def call(client):
    request = SimpleNamespace(app=SimpleNamespace(state=SimpleNamespace(portwatch=client)))
    return await routes.portwatch_chokepoints(request)


async def main(out_path):
    cache = Cache()
    await cache.connect()
    real = pw.PortWatchClient(cache=cache)
    today = routes.today_local()
    since = (today - timedelta(days=pw.WINDOW_DAYS)).isoformat()
    try:
        latest = await call(real)
        rows, reason = await real._read_all(pw.CHOKE_URL, f"date >= DATE '{since}'", pw.CHOKE_FIELDS, pw.CHOKE_PAGE)
    finally:
        await real.close()
    assert rows is not None, reason

    last = date.fromisoformat(latest["data"]["as_of"])
    gone = (last - timedelta(days=3)).isoformat()
    missing = [r for r in copy.deepcopy(rows) if not (r.get("portid") == "chokepoint6" and pw._day(r.get("date")) == gone)]

    ya_end = last - timedelta(days=pw.YEAR_AGO_DAYS)
    ya_days = {(ya_end - timedelta(days=i)).isoformat() for i in range(pw.SUM_DAYS)}
    zero = copy.deepcopy(rows)
    for r in zero:
        if r.get("portid") == "chokepoint26" and pw._day(r.get("date")) in ya_days:
            r["n_total"] = r["n_cargo"] = r["n_tanker"] = 0

    payload = {
        "_provenance": (
            "route reelle du back (portwatch_chokepoints, #378) avec le vrai PortWatchClient, "
            "reseau reel le 2026-11-18 ; variantes rejouees sur les lignes lues par build_chokepoints, "
            "une modification chacune : jour J-3 retire d'Ormuz, 7 jours d'il y a un an de Bering a 0, "
            "client muet, reponse vide, client absent ; voir gen_macro_chokepoints_2026_11_18.py"
        ),
        "latest": latest,
        "missing_day": await call(Replay(missing)),
        "zero_base": await call(Replay(zero)),
        "portwatch_unreachable": await call(Replay(None, "portwatch_unreachable")),
        "empty_response": await call(Replay(None, "portwatch_empty_response")),
        "client_missing": await call(None),
    }
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(payload, fh, ensure_ascii=False, separators=(",", ":"), default=str)
        fh.write("\n")
    d = latest["data"]
    hz = next(c for c in d["chokepoints"] if c["id"] == "chokepoint6")
    print("ok", latest["source"], d["as_of"], d["data_age_days"], d["count"], hz["passages"]["total"])


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1]))
