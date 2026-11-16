"""Produit `scripts/fixtures/macro_regime_2026_11_16.json` du front.

Copié ici pour la traçabilité ; il ne tourne PAS depuis le front. Lancé depuis
la racine de `finterminal-back` (`main` au 2026-11-16, `d1f2ad5`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

AXE STRESS — `macro_regime_stress` (`app/routes/macro.py`). En production la
table est vide (`no_rows` : le service `cron-regime` n'a jamais tourné), donc
le corps « plein » est produit par le VRAI job `scripts.refresh_macro_regime.run`
écrivant dans une base SQLite en mémoire créée par les vraies tables, sur la
VRAIE série `NFCI` lue dans l'export public de FRED (`fredgraph.csv`, la même
base que l'API, recoupée au MCP `macro_us_series` — cf. doctrine du back). Puis
la vraie route relit la ligne. Trois autres corps : un ajustement qui renonce
(`insufficient_observations`, les 20 dernières semaines seules, écrit par le
même job), la table vide (`no_rows`) et la base absente (`store_unreachable`).

AXE INFLATION ET LIQUIDITÉ — `macro_regime_inflation_liquidity`. Le corps
plein est celui de PRODUCTION, lu par le MCP le 2026-11-16 (dans
`macro_regime_prod_2026_11_16.json`). Ici, la vraie route avec : un client
sans clé (`fred_key_missing`) ; un client dont la jambe « liquidité nette »
tombe en panne et dont les neuf autres lectures rendent les vraies séries
`fredgraph.csv` (une série à `null` nommée dans `series_not_read`) ; un client
dont toutes les lectures tombent (`source: none`).
"""

import asyncio
import json
import os
import sys
from datetime import date, datetime, timezone
from types import SimpleNamespace

sys.path.insert(0, os.getcwd())

from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.db import database as db_module
from app.db.models import Base
from app.exceptions import SourceUnavailableError
from app.routes import macro as routes
from app.services import macro_inflation_liquidity as mil
from scripts import refresh_macro_regime as job
from scripts.measure_regime_inflation_liquidite import fetch_fred_csv

TODAY = date(2026, 11, 16)
NOW = datetime(2026, 11, 16, 5, 0, tzinfo=timezone.utc)


async def empty_base():
    engine = create_async_engine("sqlite+aiosqlite:///:memory:")
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    return engine, async_sessionmaker(engine, expire_on_commit=False, class_=AsyncSession)


async def stress_bodies(nfci):
    async def fetch_full(_sid):
        return nfci

    async def fetch_short(_sid):
        return nfci[-20:]

    out = {}
    engine, factory = await empty_base()
    code = await job.run(session_factory=factory, fetch=fetch_full, today=TODAY, dry_run=False, now=NOW)
    db_module.AsyncSessionLocal = factory
    out["job_exit_full"] = code
    out["stress"] = await routes.macro_regime_stress(weeks=52)
    out["stress_weeks_8"] = await routes.macro_regime_stress(weeks=8)
    await engine.dispose()

    engine, factory = await empty_base()
    code = await job.run(session_factory=factory, fetch=fetch_short, today=TODAY, dry_run=False, now=NOW)
    db_module.AsyncSessionLocal = factory
    out["job_exit_short"] = code
    out["stress_no_probability"] = await routes.macro_regime_stress(weeks=52)
    await engine.dispose()

    engine, factory = await empty_base()
    db_module.AsyncSessionLocal = factory
    out["stress_no_rows"] = await routes.macro_regime_stress(weeks=52)
    await engine.dispose()

    db_module.AsyncSessionLocal = None
    out["stress_store_unreachable"] = await routes.macro_regime_stress(weeks=52)
    return out


class ReplayFred:
    """Rend les vraies séries lues dans `fredgraph.csv` ; `down` tombe en panne."""

    api_key = "present"

    def __init__(self, histories, down=()):
        self.histories = histories
        self.down = set(down)

    async def get_series_history(self, fred_id, last_n=None, ttl_key=None):
        if fred_id in self.down or fred_id not in self.histories:
            raise SourceUnavailableError("fred", f"{fred_id} injoignable (exemple)")
        return self.histories[fred_id]

    async def get_net_liquidity(self, start):
        raise SourceUnavailableError("fred", "liquidite nette injoignable (exemple)")


def request_with(fred):
    return SimpleNamespace(app=SimpleNamespace(state=SimpleNamespace(fred=fred)))


async def inflation_bodies(histories):
    out = {}
    no_key = ReplayFred({})
    no_key.api_key = None
    out["inflation_fred_key_missing"] = await routes.macro_regime_inflation_liquidity(request_with(no_key))
    out["inflation_partial"] = await routes.macro_regime_inflation_liquidity(request_with(ReplayFred(histories)))
    out["inflation_all_down"] = await routes.macro_regime_inflation_liquidity(request_with(ReplayFred({})))
    return out


async def main(out_path):
    nfci, _ = fetch_fred_csv("NFCI")
    histories = {}
    for key, spec in mil.SERIES.items():
        if key == "NET_LIQUIDITY":
            continue
        fred_id = spec[1]
        histories[fred_id], _ = fetch_fred_csv(fred_id)

    payload = {
        "_provenance": (
            "routes reelles du back (macro_regime_stress, macro_regime_inflation_liquidity) ; "
            "stress ecrit par le vrai job refresh_macro_regime.run sur NFCI reel (fredgraph.csv) "
            "dans une base SQLite d'exemple ; voir gen_macro_regime_2026_11_16.py. "
            "Production : macro_regime_prod_2026_11_16.json"
        ),
        "nfci_last_points": [[d.isoformat(), v] for d, v in nfci[-3:]],
        **(await stress_bodies(nfci)),
        **(await inflation_bodies(histories)),
    }
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(payload, fh, ensure_ascii=False, indent=2, default=str)
    s = payload["stress"]["data"]
    print("ok", payload["job_exit_full"], payload["job_exit_short"], s["stress_probability"], s["regime"],
          s["last_observation"], s["series_points_served"],
          payload["stress_no_probability"]["data"]["unavailable_reason"],
          payload["inflation_partial"]["data"]["series_not_read"])


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1]))
