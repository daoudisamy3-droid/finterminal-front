"""Produit `scripts/fixtures/dividendes_pays_2026_12_01.json` (F53).

Copié ici pour la traçabilité ; il ne tourne PAS depuis le front. Lancé depuis
la racine de `finterminal-back` (`main` après `#791`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

La VRAIE route `GET /portfolio/dividends/by-country` est montée avec le vrai
routeur et appelée par HTTP, sur une base SQLite EN MÉMOIRE (jamais la
production) remplie de dividendes d'EXEMPLE ; le change vient du vrai
`EcbClient` (réseau réel). Le profil (« ADR », pays) et l'État SEC viennent du
gel mesuré au MCP `docs/phase0/dividendes-pays-profils.json` : le poste n'a pas
de clé FMP. La route lit l'horloge UTC.

Cas :
- `lines` : un ADR avec témoin SEC (RIO), un ADR sans témoin (NVO), un ISIN
  américain ordinaire (EOG), un pays sans taux transcrit (CH), une ligne sans ISIN ;
- `profile_mute` : le profil rendu muet ;
- `ecb_mute` : la BCE rendue muette ;
- `empty` : un carnet sans dividende ;
- `withholding` : la table n'a pas encore de colonne pour la retenue, la route
  ne peut donc pas la servir ; ce cas sort de la VRAIE fonction du service
  (`dividends_by_country`), pas de la route.
"""

import asyncio
import json
import os
import sys
from datetime import date, datetime, timezone
from pathlib import Path

sys.path.insert(0, os.getcwd())

import httpx
from fastapi import FastAPI
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.cache import Cache
from app.db.database import get_db
from app.db.models import Base, Transaction
from app.exceptions import SourceUnavailableError
from app.routes import portfolio as routes
from app.services.dividends_by_country import dividends_by_country
from app.services.ecb import EcbClient

URL = "/api/v1/portfolio/dividends/by-country"
PROFILES = {
    p["symbol"]: p
    for p in json.loads(
        Path("docs/phase0/dividendes-pays-profils.json").read_text(encoding="utf-8")
    )["profiles"]
}


class Fmp:
    def __init__(self, down=False):
        self.down = down

    async def get_profile(self, symbol):
        if self.down:
            raise SourceUnavailableError("fmp", "source rendue muette par le generateur")
        p = PROFILES[symbol]
        return [{"isAdr": p["is_adr"], "country": p["country"]}]


class Edgar:
    async def get_submissions(self, symbol):
        return {"cik": "1", "stateOfIncorporation": PROFILES[symbol]["sec_state_of_incorporation"]}


class MuteEcb:
    async def get_eurusd_reference_rates(self, *args, **kwargs):
        return None


def div(d, ticker, isin, net, currency="USD"):
    return Transaction(
        date=d, transaction_type="DIVIDEND", ticker=ticker, isin=isin,
        company=f"Société d'exemple {ticker}",
        currency=currency, fees=0.0, net_cash_flow=net, dividend_amount=net,
        fx_rate_to_eur=1.0 if currency == "EUR" else 0.86,
    )


def book():
    return [
        div(date(2026, 4, 16), "RIO", PROFILES["RIO"]["isin"], 12.5),
        div(date(2026, 5, 5), "NVO", PROFILES["NVO"]["isin"], 8.4),
        div(date(2026, 5, 20), "NESN", "CH0038863350", 6.0, "EUR"),
        div(date(2026, 6, 3), "XYZ", None, 3.0, "EUR"),
        div(date(2026, 8, 3), "EOG", PROFILES["EOG"]["isin"], 10.2),
    ]


async def call(rows, fmp, ecb):
    engine = create_async_engine("sqlite+aiosqlite:///:memory:")
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    factory = async_sessionmaker(engine, expire_on_commit=False, class_=AsyncSession)
    async with factory() as s:
        s.add_all(rows)
        await s.commit()
    app = FastAPI()
    app.include_router(routes.router)
    app.state.cache = Cache()
    app.state.fmp = fmp
    app.state.edgar = Edgar()
    app.state.ecb = ecb

    async def _db():
        async with factory() as db:
            yield db

    app.dependency_overrides[get_db] = _db
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://exemple") as c:
        r = await c.get(URL, timeout=300)
    await engine.dispose()
    return {"_http_status": r.status_code, "body": r.json()}


def withholding():
    """Retenue saisie : une au-delà de 15 % du brut (excédent), une à 15 % pile."""
    def tx(d, ticker, isin, net, gross, tax):
        return {
            "date": d, "ticker": ticker, "isin": isin, "transaction_type": "DIVIDEND",
            "dividend_amount": net, "currency": "EUR",
            "dividend_gross_amount": gross, "dividend_withholding_tax": tax,
        }

    return dividends_by_country(
        [
            tx("2026-05-19", "AIXA", PROFILES["AIXA.DE"]["isin"], 11.0, 15.0, 4.0),
            tx("2026-07-15", "VOXR", PROFILES["VOXR"]["isin"], 8.5, 10.0, 1.5),
        ],
        adr={}, sec_states={}, fx={}, as_of=datetime.now(timezone.utc).date(),
    )


async def main(out_path):
    ecb = EcbClient(cache=Cache())
    out = {
        "_provenance": (
            "route reelle GET /portfolio/dividends/by-country du back (main apres #791), le "
            f"{date.today().isoformat()} ; base SQLite en memoire, dividendes d'exemple, change "
            "du vrai EcbClient, profils du gel MCP ; `withholding` sort de la fonction du "
            "service ; voir gen_dividendes_pays_2026_12_01.py"
        ),
        "lines": await call(book(), Fmp(), ecb),
        "profile_mute": await call(book(), Fmp(down=True), ecb),
        "ecb_mute": await call(book(), Fmp(), MuteEcb()),
        "empty": await call([], Fmp(), ecb),
        "withholding": {"_http_status": None, "body": withholding()},
    }
    await ecb.close()
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=2)
        fh.write("\n")
    for key, case in out.items():
        if key.startswith("_"):
            continue
        lines = [
            (r["ticker"], r["country"], r["line_205_eur"], r["line_207_credit_eur"],
             r["excess_eur"], r["to_verify"])
            for r in case["body"]["lines"]
        ]
        sys.stdout.write(ascii(f"{key} {case['_http_status']} {lines}") + "\n")


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1]))
