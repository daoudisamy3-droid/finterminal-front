"""Produit `scripts/fixtures/macro_fed_holdings_2026_11_18.json` du front.

Copié ici pour la traçabilité ; il ne tourne PAS depuis le front. Lancé depuis
la racine de `finterminal-back` (`main` au 2026-11-18, `2d4c5a7`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

Tous les corps sortent de la VRAIE route `soma_holdings` (`app/routes/macro.py`,
back `#386`) avec le VRAI `NyFedClient` (réseau réel :
`markets.newyorkfed.org/api/soma/`, sans clé). Le résumé et le détail Trésor
sont lus UNE fois, puis rejoués à la route par `soma.build_payload` pour les
variantes, chacune obtenue par UNE modification nommée ici et dans
`_provenance` :

- `latest` : comme en production (date du 2026-11-10) ;
- `identity_broken` : les bills de la dernière date majorés de 1 Md$
  → l'identité casse (`broken`, écart −1 Md$) ; le profil d'échéances tombe
  aussi (`detail_does_not_reconcile`), puisque le résumé ne se rapproche plus
  du détail ;
- `component_missing` : les MBS de la dernière date vidés → ligne
  `non_numeric_value`, identité `not_checkable` ;
- `no_previous_week` : la date d'avant retirée → `change_1w_usd: null` ;
- `detail_unreachable` : détail Trésor muet → profil `unavailable` ;
- `detail_does_not_reconcile` : une ligne du détail majorée de 1 Md$ ;
- `nyfed_unreachable` : résumé muet (`source: none`) ;
- `client_missing` : pas de client NY Fed.
"""

import asyncio
import copy
import json
import os
import sys
from datetime import date
from types import SimpleNamespace

sys.path.insert(0, os.getcwd())

from app.cache import Cache
from app.routes import macro as routes
from app.services import soma
from app.services.nyfed import NyFedClient


class Replay:
    """Rend à la route le résumé et le détail réellement lus, éventuellement modifiés."""

    def __init__(self, rows, detail, today):
        self._rows, self._detail, self._today = rows, detail, today

    async def get_soma(self, today=None):
        if not self._rows:
            return None
        as_of = list(self._rows)[-1]
        return soma.build_payload(self._rows, self._detail, as_of if self._detail is not None else None, self._today)


async def call(client):
    request = SimpleNamespace(app=SimpleNamespace(state=SimpleNamespace(nyfed=client)))
    return await routes.soma_holdings(request)


async def main(out_path):
    cache = Cache()
    await cache.connect()
    real = NyFedClient(cache=cache)
    try:
        latest = await call(real)
        rows = await real._soma_summary()
        last = list(rows)[-1]
        detail = await real._soma_detail(last)
    finally:
        await real.close()
    # Même jour que la route : son âge servi doit être celui des variantes.
    today = date.fromordinal(date.fromisoformat(last).toordinal() + latest["data"]["data_age_days"])

    broken = copy.deepcopy(rows)
    broken[last]["bills"] += 1e9

    missing = copy.deepcopy(rows)
    missing[last]["mbs"] = None

    no_prev = copy.deepcopy(rows)
    del no_prev[list(no_prev)[-2]]

    off = copy.deepcopy(detail)
    off[0]["par"] += 1e9

    payload = {
        "_provenance": (
            "route reelle du back (soma_holdings, #386) avec le vrai NyFedClient, reseau reel "
            "le 2026-11-18 ; variantes rejouees par soma.build_payload sur le resume et le "
            "detail lus, une modification chacune : bills +1 Md$ sur la derniere date, MBS "
            "vides sur la derniere date, date d'avant retiree, detail muet, une ligne du "
            "detail +1 Md$, resume muet, client absent ; voir gen_macro_fed_holdings_2026_11_18.py"
        ),
        "latest": latest,
        "identity_broken": await call(Replay(broken, detail, today)),
        "component_missing": await call(Replay(missing, detail, today)),
        "no_previous_week": await call(Replay(no_prev, detail, today)),
        "detail_unreachable": await call(Replay(rows, None, today)),
        "detail_does_not_reconcile": await call(Replay(rows, off, today)),
        "nyfed_unreachable": await call(Replay({}, detail, today)),
        "client_missing": await call(None),
    }
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(payload, fh, ensure_ascii=False, indent=2, default=str)
    d = latest["data"]
    print(
        "ok", latest["source"], d["as_of"], d["data_age_days"], d["window"]["weeks"],
        d["total"]["value_usd"], d["identity"]["status"], d["maturity_profile"]["status"],
        payload["identity_broken"]["data"]["identity"]["gap_usd"],
        payload["detail_does_not_reconcile"]["data"]["maturity_profile"]["unavailable_reason"],
        payload["nyfed_unreachable"]["source"], payload["client_missing"]["data"],
    )


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1]))
