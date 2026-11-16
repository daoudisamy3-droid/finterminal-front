"""Produit `scripts/fixtures/macro_eu_curve_2026_11_16.json` du front.

Copié ici pour la traçabilité ; il ne tourne PAS depuis le front. Lancé depuis
la racine de `finterminal-back` (`main` au 2026-11-16, `57efa2b`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

Tous les corps sortent de la VRAIE route `macro_eu_curve` (`app/routes/macro.py`)
avec les VRAIS clients `EcbClient` et `BundesbankClient` (réseau réel, flux `YC`
de la BCE et Bund de la Bundesbank). Rien n'est écrit à la main :

- `latest` : dernière séance, comme en production ;
- `shifted` : `date=2026-05-06` — le « il y a un mois » visé (2026-04-06, lundi
  de Pâques) est un jour férié TARGET, la route sert la séance d'avant ;
- `first_session` : `date=2004-09-06`, première séance du flux — les deux
  comparaisons n'ont aucune séance (`no_observation_before_target`) ;
- `tenor_missing` : un client BCE dont la seule série « toutes notations 30 ans »
  tombe ; les 21 autres sont les vraies (`missing_tenors` non vide) ;
- `bund_missing` : pas de client Bundesbank (`series_unavailable`) ;
- `ecb_unavailable` : pas de client BCE du tout ;
- `all_down` : un client BCE dont toutes les séries tombent (`source: none`) ;
- `refused_before_first_session` : `date=2004-09-03`, le 422 de la route.
"""

import asyncio
import json
import os
import sys
from datetime import date
from types import SimpleNamespace

sys.path.insert(0, os.getcwd())

from fastapi import HTTPException

from app.cache import Cache
from app.exceptions import SourceUnavailableError
from app.routes import macro as routes
from app.services.bundesbank import BundesbankClient
from app.services.ecb import EcbClient


class FailingEcb:
    """Délègue au vrai client, sauf pour les clés `down` (toutes si `None`)."""

    def __init__(self, real, down=None):
        self.real = real
        self.down = down

    async def get_curve_series_history(self, key, start, end):
        if self.down is None or any(key.endswith(d) for d in self.down):
            raise SourceUnavailableError("ecb", f"{key} injoignable (exemple)")
        return await self.real.get_curve_series_history(key, start, end)


async def call(ecb, bundesbank, curve_date=None):
    cache = Cache()
    await cache.connect()
    request = SimpleNamespace(
        app=SimpleNamespace(state=SimpleNamespace(cache=cache, ecb=ecb, bundesbank=bundesbank))
    )
    try:
        return await routes.macro_eu_curve(request, curve_date=curve_date)
    except HTTPException as exc:
        return {"status_code": exc.status_code, "detail": exc.detail}


async def main(out_path):
    cache = Cache()
    await cache.connect()
    ecb = EcbClient(cache=cache)
    bundesbank = BundesbankClient(cache=cache)
    try:
        payload = {
            "_provenance": (
                "route reelle du back (macro_eu_curve) avec les vrais clients EcbClient et "
                "BundesbankClient, reseau reel le 2026-11-16 ; voir gen_macro_eu_curve_2026_11_16.py"
            ),
            "latest": await call(ecb, bundesbank),
            "shifted": await call(ecb, bundesbank, date(2026, 5, 6)),
            "first_session": await call(ecb, bundesbank, date(2004, 9, 6)),
            "tenor_missing": await call(FailingEcb(ecb, down=["G_N_C.SV_C_YM.SR_30Y"]), bundesbank),
            "bund_missing": await call(ecb, None),
            "ecb_unavailable": await call(None, bundesbank),
            "all_down": await call(FailingEcb(ecb), bundesbank),
            "refused_before_first_session": await call(ecb, bundesbank, date(2004, 9, 3)),
        }
    finally:
        await ecb.close()
        await bundesbank.close()
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(payload, fh, ensure_ascii=False, indent=2, default=str)
    d = payload["latest"]["data"]
    print(
        "ok", d["as_of"], d["variants"]["aaa"]["curves"]["as_of"]["points"][7]["value"],
        d["bund_10y"]["value"],
        payload["shifted"]["data"]["variants"]["aaa"]["curves"]["1m_ago"]["date"],
        payload["first_session"]["data"]["variants"]["aaa"]["curves"]["1y_ago"].get("unavailable_reason"),
        payload["tenor_missing"]["data"]["variants"]["all_ratings"]["curves"]["as_of"]["missing_tenors"],
        payload["bund_missing"]["data"]["bund_10y"]["unavailable_reason"],
        payload["ecb_unavailable"].get("unavailable_reason"),
        payload["all_down"]["source"],
        payload["refused_before_first_session"].get("status_code"),
    )


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1]))
