"""Produit `scripts/fixtures/markets_sector_performance_2026_11_20.json` du front (F14).

Copie ici pour la tracabilite ; il ne tourne PAS depuis le front. Lance depuis
la racine de `finterminal-back` (`main` apres `#401`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

La VRAIE route `GET /api/v1/markets/sector-performance`
(`app/routes/discovery.py`) est montee avec le VRAI routeur, le VRAI
`YFinanceService` et le VRAI `YahooDiscoveryService` (reseau reel : Yahoo
repond au poste). `sector_performance.build` est celui de l'application : rien
n'est ecrit a la main.

Cas REEL : les onze ETF et les onze secteurs Yahoo lus en direct.
Cas SIMULES ou DERIVES, nommes comme tels dans `_provenance` (une seule
modification chacun, la route reste la vraie) :
  SECTEURS_MUETS  get_sector rend None sur sept secteurs, comme la production
                  lue au MCP le 2026-11-20 (poids `yahoo_sector_unreachable`) ;
  ETF_MUET        get_history leve SourceUnavailableError sur XLRE ;
  D_DIFFERE       la derniere seance de XLU est retiree (as_of `null`) ;
  HORIZON_COURT   la serie de XLC est coupee a ses 120 dernieres seances (un an
                  et un mois `null`, `window_starts_after_bound`) ;
  AUCUNE_SERIE    get_history leve sur les onze : `no_etf_series_served` ;
  SANS_YFINANCE   route sans service yfinance : `yfinance_not_configured`.
"""

import asyncio
import json
import os
import sys

sys.path.insert(0, os.getcwd())

import httpx  # noqa: E402
from fastapi import FastAPI  # noqa: E402

from app.cache import Cache  # noqa: E402
from app.exceptions import SourceUnavailableError  # noqa: E402
from app.routes import discovery as routes  # noqa: E402
from app.services.yahoo_discovery import YahooDiscoveryService  # noqa: E402
from app.services.yfinance_service import YFinanceService  # noqa: E402

MUTE_SECTORS = {
    "basic-materials", "communication-services", "consumer-defensive",
    "financial-services", "healthcare", "industrials", "real-estate",
}


class Yf(YFinanceService):
    """Le vrai service ; seuls les modes nommes plus haut sont derives."""

    mode = None

    async def get_history(self, symbol, period="max", interval="1d", **kw):
        if self.mode == "aucune" or (self.mode == "etf_muet" and symbol == "XLRE"):
            raise SourceUnavailableError("yfinance", "simule")
        bars = await super().get_history(symbol, period=period, interval=interval, **kw)
        if self.mode == "d_differe" and symbol == "XLU":
            return bars[:-2]
        if self.mode == "court" and symbol == "XLC":
            return bars[-120:]
        return bars


class Disc(YahooDiscoveryService):
    """Le vrai service. Le cas REEL lit Yahoo et garde ses onze reponses ; les
    cas derives REJOUENT ces reponses au lieu de relire (le cache memoire de
    l'application ne les a pas gardees d'un appel a l'autre sur le poste)."""

    mode = None
    seen = {}

    async def get_sector(self, key):
        if self.mode == "muets" and key in MUTE_SECTORS:
            return None
        if key in Disc.seen:
            return Disc.seen[key]
        got = await super().get_sector(key)
        if got is not None:
            Disc.seen[key] = got
        return got


def make_app(yf, disc):
    app = FastAPI()
    app.include_router(routes.router)
    app.state.yfinance = yf
    app.state.yahoo_discovery = disc
    return app


async def get(app):
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://exemple") as c:
        r = await c.get("/api/v1/markets/sector-performance", timeout=180)
    assert r.status_code == 200, r.status_code
    return r.json()


async def main(out_path):
    cache = Cache()
    yf, disc = Yf(cache=cache), Disc(cache=cache)
    app = make_app(yf, disc)
    out = {"_provenance": (
        "route reelle /api/v1/markets/sector-performance du back (main apres #401), vrais "
        "YFinanceService et YahooDiscoveryService (reseau reel, 2026-11-20) ; les onze secteurs "
        "Yahoo lus un par un avant l'appel puis rejoues (lus en meme temps, Yahoo en refuse une "
        "partie en 401) ; SECTEURS_MUETS, "
        "ETF_MUET, D_DIFFERE, HORIZON_COURT et AUCUNE_SERIE derives d'une modification chacun ; "
        "SANS_YFINANCE : route sans service ; voir gen_markets_sector_performance_2026_11_20.py")}
    # Lus en meme temps (comme la route le fait), Yahoo refuse une partie des
    # onze secteurs en 401 : mesure trois fois le 2026-11-20 sur le poste (0, 5
    # et 5 refus sur 11), et la production en perdait 7 le meme jour. Pour que
    # REEL porte des poids, les onze sont lus UN PAR UN avant l'appel, puis
    # rejoues a la route. C'est nomme dans `_provenance`.
    from app.services.yahoo_discovery import SECTOR_KEYS
    for key in SECTOR_KEYS:
        for _ in range(3):
            if await disc.get_sector(key) is not None:
                break
            await asyncio.sleep(2)
    print("secteurs lus un par un :", sorted(Disc.seen))
    out["REEL"] = await get(app)
    # Les cas derives partagent le cache du cas REEL : la coupe d'une serie se
    # fait APRES `super().get_history`, donc sur la serie reelle cachee, et les
    # secteurs Yahoo restent ceux de REEL. Sans ce partage, chaque cas relisait
    # les onze secteurs en meme temps et Yahoo en refusait une partie en 401
    # (mesure le 2026-11-20 : cinq a sept sur onze), melangeant deux effets.
    for name, ymode, dmode in [
        ("SECTEURS_MUETS", None, "muets"),
        ("ETF_MUET", "etf_muet", None),
        ("D_DIFFERE", "d_differe", None),
        ("HORIZON_COURT", "court", None),
        ("AUCUNE_SERIE", "aucune", None),
    ]:
        y, d = Yf(cache=cache), Disc(cache=cache)
        y.mode, d.mode = ymode, dmode
        out[name] = await get(make_app(y, d))
    out["SANS_YFINANCE"] = await get(make_app(None, disc))
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=2)
    for k, b in out.items():
        if k.startswith("_"):
            continue
        d = b.get("data")
        print(k, b["source"], b.get("unavailable_reason"),
              None if d is None else (d["as_of"], d["as_of_unavailable_reason"], d["served"],
                                      d["pairing"]["unreachable_sectors"][:2]))


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1]))
