"""Produit `scripts/fixtures/fundamentals_long_eur_2026_11_16.json` du front (R8-2).

Copié ici pour la traçabilité ; il ne tourne PAS depuis le front. Lancé depuis
la racine de `finterminal-back` (`main` après `#273`, bloc `eur_equivalent`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

La VRAIE route `get_fundamentals_long` (`app/routes/ticker.py`) est montée dans
une application FastAPI avec le VRAI routeur, le VRAI gestionnaire du 404
`out_of_coverage` d'`app.main`, le VRAI `YFinanceService`, le VRAI `FXService`
(spot Yahoo `EUR<C>=X`) et le VRAI `EcbClient` (fixing BCE), réseau réel.
Le service SEC n'est PAS câblé : le poste n'a pas de contact SEC déclaré et on
ne le déguise pas. Les cotations sont donc HORS US, servies par le chemin
yfinance que la production emprunte pour elles ; le chemin SEC (NVO, DKK) est
recoupé sur le corps de production lu par le MCP, pas figé ici.

Deux pannes sont SIMULÉES, et nommées dans `_provenance` :
- `spot_down` : la même route, `FXService` remplacé par un service qui ne rend
  rien (spot muet) — le VRAI `EcbClient` sert alors le repli ;
- `no_fx` : la même route sans aucun service de change — `fx_unavailable`.

Deux blocs sont produits par la VRAIE fonction pure `build_eur_equivalent`
(aucun chemin réseau ne les atteint sur commande) et greffés sur un corps réel :
- `spot_stale` : un spot daté de huit jours, repli sur le vrai fixing BCE ;
- `currency_unknown` : devise du montant absente.
"""

import asyncio
import json
import os
import sys
from datetime import datetime, timedelta, timezone

sys.path.insert(0, os.getcwd())

import httpx
from fastapi import FastAPI

from app.cache import Cache
from app.exceptions import OutOfCoverageError
from app.main import out_of_coverage_handler
from app.routes import ticker as routes
from app.services import eur_equivalent
from app.services.ecb import EcbClient
from app.services.fx import FXService
from app.services.yfinance_service import YFinanceService

SYMBOLS = [
    "NOVO-B.CO",  # DKK : spot du jour
    "6525.T",     # JPY : spot du jour, gros montants
    "RIO.L",      # cotation GBp, comptes USD : le taux est celui des COMPTES
    "AIXA.DE",    # comptes en euro : aucun taux, `amount_in_eur`
    "2330.TW",    # TWD : pas de fixing BCE ; spot SERVI le 2026-11-16 (sans
                  # spot au relevé de R8-1) — `fx_unavailable` vient de `no_fx`
    "ZZZQEXEMPLE.DE",  # symbole inconnu
]


class MuteFX:
    async def get_eur_cross_quote(self, currency):
        return None


def make_app(fx, ecb):
    app = FastAPI()
    app.include_router(routes.router)
    app.add_exception_handler(OutOfCoverageError, out_of_coverage_handler)
    cache = Cache()
    app.state.cache = cache
    app.state.fmp = None
    app.state.edgar = None
    app.state.yfinance = YFinanceService(cache=cache)
    app.state.fx = fx(cache) if fx else None
    app.state.ecb = ecb(cache) if ecb else None
    return app


async def get(app, symbol):
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://exemple") as c:
        r = await c.get(f"/api/v1/ticker/{symbol}/fundamentals/long", timeout=300)
    body = r.json()
    return body if r.status_code == 200 else {"_http_status": r.status_code, **body}


async def main(out_path):
    real = make_app(lambda c: FXService(cache=c), lambda c: EcbClient(cache=c))
    out = {
        "_provenance": (
            "route reelle get_fundamentals_long du back (main apres #273), vrais "
            "YFinanceService, FXService et EcbClient, reseau reel, service SEC non "
            "cable (cotations hors US). spot_down : FXService remplace par un "
            "service muet, vrai EcbClient. no_fx : aucun service de change. "
            "spot_stale et currency_unknown : bloc produit par la vraie fonction "
            "build_eur_equivalent, greffe sur le corps NOVO-B.CO. "
            "Voir gen_fundamentals_long_eur_2026_11_16.py"
        )
    }
    for s in SYMBOLS:
        out[s] = await get(real, s)

    spot_down = make_app(lambda c: MuteFX(), lambda c: EcbClient(cache=c))
    out["spot_down:NOVO-B.CO"] = await get(spot_down, "NOVO-B.CO")
    no_fx = make_app(None, None)
    out["no_fx:NOVO-B.CO"] = await get(no_fx, "NOVO-B.CO")

    now = datetime.now(timezone.utc)
    ecb = EcbClient(cache=Cache())
    rates = await ecb.get_reference_rates(
        "DKK", (now - timedelta(days=10)).date(), now.date()
    )
    stale_spot = {"price": 7.4751, "time": int((now - timedelta(days=8)).timestamp())}
    base = out["NOVO-B.CO"]
    block, reason = eur_equivalent.build_eur_equivalent(
        "DKK", stale_spot, eur_equivalent.latest_reference_rate(rates), now
    )
    out["spot_stale:NOVO-B.CO"] = {
        **base, "eur_equivalent": block, "eur_equivalent_unavailable_reason": reason,
    }
    block, reason = eur_equivalent.build_eur_equivalent(None, None, None, now)
    out["currency_unknown:NOVO-B.CO"] = {
        **base, "eur_equivalent": block, "eur_equivalent_unavailable_reason": reason,
    }

    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=2, default=str)
    for k, b in out.items():
        if k.startswith("_"):
            continue
        if "_http_status" in b:
            print(k, b["_http_status"], b.get("error"), b.get("detail"))
            continue
        e = b.get("eur_equivalent") or {}
        print(k, b.get("source"), (b.get("data") or {}).get("currency"),
              e.get("source"), e.get("rate"), e.get("as_of"),
              e.get("spot_unavailable_reason"), b.get("eur_equivalent_unavailable_reason"))


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1]))
