"""Produit `scripts/fixtures/exclusions_2026_11_16.json` du front.

Copié ici pour la traçabilité ; il ne tourne PAS depuis le front. Lancé depuis
la racine de `finterminal-back` (`main` au 2026-11-16, `2355af1`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

Les payloads sortent des VRAIES routes `check_exclusions`,
`exclusion_sources_state` et `list_exclusions` (`app/routes/exclusions.py`), sur
des bases SQLite en mémoire créées par les vraies tables. Seules les LIGNES sont
d'exemple : des sociétés FICTIVES (« Exemple … ») rapprochées de symboles
FICTIFS (`EXA`, `EXB`, `EXC`), pour qu'aucune ligne d'exemple ne puisse être lue
comme l'exclusion d'une vraie société. Les libellés, URL et notes des sources
sont ceux du registre du back (`app/services/exclusion_sources.py`), tels quels.

Base « pleine » : six sources sur sept ont un instantané (`un_sc` n'en a
aucun, donc le « non » de `/check` y est INCOMPLET) ; une ligne par issue
(`written`, `unchanged`, `unreachable`, `refused`) ; trois méthodes de
rapprochement, dont un nom nettoyé à éventail 4 ; un rapprochement dont la
société a QUITTÉ l'instantané courant (réintégrée : la route ne la sert plus).
Base « vide » : les tables existent, aucune ligne — `/exclusions` rend
`no_rows`. Base absente : `store_unreachable`. Les réponses de PRODUCTION sont
dans `exclusions_prod_2026_11_16.json`, lues par le MCP le 2026-11-16.
"""

import asyncio
import json
import os
import sys

sys.path.insert(0, os.getcwd())

from datetime import date, datetime, timezone

from sqlalchemy import insert
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.db import database as db_module
from app.db.models import Base, ExclusionEntry, ExclusionMatch, ExclusionSourceState
from app.routes import exclusions as routes
from app.services.exclusion_sources import BY_KEY, clean_name

UTC = timezone.utc
NOW = datetime(2026, 11, 14, 4, 4, tzinfo=UTC)

# (source, instantané, date de liste, issue, erreur)
STATES = [
    ("afsc", date(2026, 11, 8), date(2025, 7, 31), "unchanged", None),
    ("ohchr", date(2026, 11, 8), date(2026, 9, 25), "unreachable",
     "HTTPStatusError: Client error '403 Forbidden' (exemple)"),
    ("klp", date(2026, 11, 8), None, "unchanged", None),
    ("ofac_ns_cmic", date(2026, 11, 8), date(2026, 11, 6), "refused",
     "colonnes inattendues : le fichier a changé de forme (exemple)"),
    ("eu_fsf", date(2026, 11, 14), date(2026, 10, 23), "written", None),
    ("uk_fcdo", date(2026, 11, 14), date(2026, 11, 12), "written", None),
    # un_sc : aucun état, aucune entrée — la source n'a jamais été ingérée.
]

# (source, nom publié, motif publié, isin, ticker)
ENTRIES = [
    ("afsc", "Exemple Défense Inc", "Divestment Shortlist; Occupations", "US0000000002", "EXA"),
    ("afsc", "Exemple Prisons Corp", "Prisons", None, None),
    ("ohchr", "Exemple Carrières Ltd", "Contribution", None, None),
    ("klp", "Exemple Défense Inc", "Controversial weapons", None, None),
    ("klp", "Exemple Jeux Holding ASA", "Gambling", None, None),
    ("klp", "Exemple Tabac PLC", "Tobacco", None, None),
    ("ofac_ns_cmic", "Exemple Aéronautique Co Ltd", "CMIC-EO13959", None, None),
    ("eu_fsf", "Exemple Usine 140", "BLR", None, None),
    ("uk_fcdo", "Exemple Usine 140", "The Republic of Belarus (Sanctions) (EU Exit) Regulations 2019", None, None),
]

# (source, nom publié, symbole, méthode, notes)
MATCHES = [
    ("afsc", "Exemple Défense Inc", "EXA", "isin_exact", None),
    ("klp", "Exemple Défense Inc", "EXA", "name_clean", "éventail 4"),
    ("klp", "Exemple Jeux Holding ASA", "EXB", "ticker_exact", None),
    # La société a quitté l'instantané courant de l'OHCHR (réintégrée) : le
    # rapprochement reste en base, la route ne le sert plus.
    ("ohchr", "Exemple Ancienne Colonie SA", "EXC", "name_exact", None),
]


async def base(filled):
    engine = create_async_engine("sqlite+aiosqlite:///:memory:")
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    factory = async_sessionmaker(engine, expire_on_commit=False, class_=AsyncSession)
    if not filled:
        return engine, factory
    snap = {s: d for s, d, _, _, _ in STATES}
    listd = {s: l for s, _, l, _, _ in STATES}
    async with factory() as session:
        for source, snapshot, list_date, outcome, error in STATES:
            rows = sum(1 for e in ENTRIES if e[0] == source)
            await session.execute(insert(ExclusionSourceState).values(
                source=source, last_fetch_at=NOW, last_http_status=200, last_bytes=1000,
                content_sha256="0" * 64, url_used=BY_KEY[source].url or BY_KEY[source].page,
                last_checked_on=date(2026, 11, 14), last_list_date=list_date,
                last_written_snapshot_date=snapshot, last_rows=rows,
                last_outcome=outcome, last_error=error))
        for source, name, reason, isin, ticker in ENTRIES:
            await session.execute(insert(ExclusionEntry).values(
                source=source, snapshot_date=snap[source], list_date=listd[source],
                company_name=name, name_clean=clean_name(name), isin=isin, ticker=ticker,
                reason=reason, evidence_url=BY_KEY[source].url or BY_KEY[source].page,
                fetched_at=NOW))
        for source, name, symbol, method, notes in MATCHES:
            await session.execute(insert(ExclusionMatch).values(
                source=source, name_clean=clean_name(name), company_name=name,
                symbol=symbol, method=method, notes=notes))
        await session.commit()
    return engine, factory


async def main(out):
    engine, factory = await base(True)
    db_module.AsyncSessionLocal = factory
    check = await routes.check_exclusions(symbols="EXA,exb, EXC,EXD")
    check_empty = await routes.check_exclusions(symbols=" , ")
    sources = await routes.exclusion_sources_state()
    entries = await routes.list_exclusions(source=None, q=None, limit=100)
    entries_cut = await routes.list_exclusions(source=None, q=None, limit=3)
    entries_klp = await routes.list_exclusions(source="klp", q=None, limit=100)
    entries_q = await routes.list_exclusions(source=None, q="usine", limit=100)
    entries_q_none = await routes.list_exclusions(source=None, q="introuvable", limit=100)
    entries_unknown = await routes.list_exclusions(source="un_sc", q=None, limit=100)
    await engine.dispose()

    engine, factory = await base(False)
    db_module.AsyncSessionLocal = factory
    entries_empty = await routes.list_exclusions(source=None, q=None, limit=100)
    sources_empty = await routes.exclusion_sources_state()
    check_no_base_rows = await routes.check_exclusions(symbols="EXA")
    await engine.dispose()

    db_module.AsyncSessionLocal = None
    unreachable = {
        "check": await routes.check_exclusions(symbols="EXA"),
        "sources": await routes.exclusion_sources_state(),
        "entries": await routes.list_exclusions(source=None, q=None, limit=100),
    }

    payload = {
        "_provenance": "routes reelles du back (check_exclusions, exclusion_sources_state, list_exclusions) sur bases SQLite d'exemple a societes et symboles fictifs ; voir gen_exclusions_2026_11_16.py. Production : exclusions_prod_2026_11_16.json",
        "check": check,
        "check_empty": check_empty,
        "check_no_base_rows": check_no_base_rows,
        "sources": sources,
        "sources_empty": sources_empty,
        "entries": entries,
        "entries_cut": entries_cut,
        "entries_klp": entries_klp,
        "entries_q": entries_q,
        "entries_q_none": entries_q_none,
        "entries_unknown": entries_unknown,
        "entries_empty": entries_empty,
        "unreachable": unreachable,
    }
    with open(out, "w", encoding="utf-8") as fh:
        json.dump(payload, fh, ensure_ascii=False, indent=2, default=str)
    print("ok", check["data"]["coverage"]["sources_missing"],
          [s["excluded"] for s in check["data"]["symbols"]], entries["data"]["window"])


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1]))
