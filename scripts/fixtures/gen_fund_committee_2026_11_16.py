"""Produit `scripts/fixtures/fund_committee_2026_11_16.json` du front.

Copié ici pour la traçabilité ; il ne tourne PAS depuis le front. Lancé depuis
la racine de `finterminal-back` (`main` au 2026-11-16, `d23aa4f`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

Les payloads sortent des VRAIES routes `get_fund_committee`,
`get_fund_committee_scores` et `get_fund_committee_ranking`
(`app/routes/fund.py`), sur deux bases SQLite en mémoire créées par les vraies
tables. Les affirmations passent par la vraie garde (`validate_claim`), les
tirages par `validate_draw` + `draw_row`, et les verdicts sont figés par le VRAI
passage du soir (`committee_pass.run_pass`). Seule la SOURCE de cours est un
double : une marche aléatoire à graine fixe, sur des symboles FICTIFS (`EXA`,
`EXB`, `EXZ`, `EXN`, `EXQ`), pour qu'aucune valeur d'exemple ne puisse être lue
comme le cours d'un vrai titre. La pièce des tirages est un `random.Random`
à graine fixe et non `secrets` : la base doit se rejouer à l'identique.

Base « pleine » : trois agents fictifs, 110 tirages par paire (chaque agent
joue 220 parties, au-dessus du seuil de 100), un agent seul sans tirage (8
verdicts, sous le seuil de 25), et une ligne par état de lecture :
`pending`, `awaiting_pass` (passage lancé le 2026-11-02, lecture après),
`unresolved` (série de `EXZ` coupée au 2026-06-30), `unknown` (devise absente
pour `EXN`, source muette pour `EXQ`), plus un tirage figé d'un seul côté.
Base « petite » : deux agents, 12 tirages — classement ajusté mais sous le
seuil, forces servies `null`.

La lecture de `/committee` prend l'heure RÉELLE (la route ne passe pas `now`) :
lancé le 2026-11-16, dernière séance close le 2026-11-13. Les réponses de
PRODUCTION (comité vide) sont dans `prod`, lues par le MCP le 2026-11-16.
"""

import asyncio
import json
import math
import os
import random
import sys

sys.path.insert(0, os.getcwd())

from datetime import date, datetime, timedelta, timezone
from types import SimpleNamespace

from sqlalchemy import insert
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.db import database as db_module
from app.db.models import Base, CommitteeClaim, CommitteeClaimDraw, CommitteeDraw
from app.routes import fund as fund_routes
from app.services.committee_claims import validate_claim
from app.services.committee_draws import draw_row, validate_draw
from app.services.committee_pass import run_pass

UTC = timezone.utc
FIRST = date(2025, 1, 2)
LAST = date(2026, 11, 13)


def business_days(start, end):
    d = start
    while d <= end:
        if d.weekday() < 5:
            yield d
        d += timedelta(days=1)


def walk(seed, start, end, first=100.0, vol=0.015):
    rng = random.Random(seed)
    out, price = [], first
    for d in business_days(start, end):
        out.append({"Date": d.isoformat(), "Close": round(price, 4)})
        price *= math.exp(rng.gauss(0.0, vol))
    return out


SERIES = {
    "EXA": walk(1, FIRST, LAST),
    "EXB": walk(2, FIRST, LAST, first=40.0),
    "EXZ": walk(3, FIRST, date(2026, 6, 30), first=12.0),
    "EXN": walk(4, FIRST, LAST),
}


class FakeYF:
    async def get_info(self, symbol):
        if symbol == "EXQ":
            raise RuntimeError("source muette (double d'exemple)")
        if symbol == "EXN":
            return {"exchangeTimezoneName": "America/New_York"}  # aucune devise
        return {"currency": "USD", "exchangeTimezoneName": "America/New_York"}

    async def get_history(self, symbol, period="max", interval="1d", *, auto_adjust=True):
        return SERIES[symbol]


async def add_claim(factory, *, at, symbol, agent, side, threshold, horizon, argument, draw_id=None):
    row = validate_claim({
        "symbol": symbol, "agent": agent, "side": side, "variable": "total_return",
        "comparator": ">=" if side == "BULL" else "<=", "threshold": threshold,
        "return_basis": "total", "horizon_days": horizon, "argument": argument,
    })
    async with factory() as session:
        res = await session.execute(insert(CommitteeClaim).values(recorded_at=at, **row))
        cid = res.inserted_primary_key[0]
        if draw_id is not None:
            await session.execute(insert(CommitteeClaimDraw).values(
                claim_id=cid, draw_id=draw_id, side=side))
        await session.commit()
    return cid


async def add_draw(factory, rng, *, at, symbol, agents, horizon):
    row = draw_row(validate_draw({"symbol": symbol, "agents": list(agents), "horizon_days": horizon}),
                   rng.randrange(2))
    async with factory() as session:
        res = await session.execute(insert(CommitteeDraw).values(drawn_at=at, **row))
        await session.commit()
    return res.inserted_primary_key[0], row["bull_agent"]


# Seuils par agent : un agent « prudent » pose des seuils faciles à tenir, un
# agent « hardi » des seuils difficiles. C'est la seule chose qui distingue les
# agents de l'exemple ; le marché (la marche) fait le reste.
THRESHOLDS = {
    "agent-exemple-prudent": {"BULL": -4.0, "BEAR": 4.0},
    "agent-exemple-median": {"BULL": 0.0, "BEAR": 0.0},
    "agent-exemple-hardi": {"BULL": 5.0, "BEAR": -5.0},
}


async def play(factory, rng, *, at, symbol, a, b, horizon, thresholds, bear_at=None):
    draw_id, bull = await add_draw(factory, rng, at=at, symbol=symbol, agents=(a, b), horizon=horizon)
    bear = b if bull == a else a
    await add_claim(factory, at=at, symbol=symbol, agent=bull, side="BULL",
                    threshold=thresholds[bull]["BULL"], horizon=horizon,
                    argument="Exemple : argument haussier tiré au sort.", draw_id=draw_id)
    await add_claim(factory, at=bear_at or at, symbol=symbol, agent=bear, side="BEAR",
                    threshold=thresholds[bear]["BEAR"], horizon=horizon,
                    argument="Exemple : argument baissier tiré au sort.", draw_id=draw_id)


async def full_base():
    engine = create_async_engine("sqlite+aiosqlite:///:memory:")
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    factory = async_sessionmaker(engine, expire_on_commit=False, class_=AsyncSession)
    rng = random.Random(11)
    agents = sorted(THRESHOLDS)
    pairs = [(agents[i], agents[j]) for i in range(3) for j in range(i + 1, 3)]
    start = datetime(2025, 2, 3, 15, 0, tzinfo=UTC)
    for k in range(110):
        for n, (a, b) in enumerate(pairs):
            at = start + timedelta(days=k * 5 + n)  # jusqu'au 2026-08 environ
            await play(factory, rng, at=at, symbol="EXA" if (k + n) % 2 else "EXB",
                       a=a, b=b, horizon=30, thresholds=THRESHOLDS)
    # Un agent seul, sans tirage : compté au taux de réussite, absent du classement.
    for k in range(8):
        await add_claim(factory, at=datetime(2026, 3, 2, 15, 0, tzinfo=UTC) + timedelta(days=7 * k),
                        symbol="EXA", agent="agent-exemple-seul", side="BULL", threshold=0.0,
                        horizon=30, argument="Exemple : affirmation hors tirage.")
    # Un tirage dont le baissier est inscrit trop tard pour être figé.
    await play(factory, rng, at=datetime(2026, 8, 3, 15, 0, tzinfo=UTC), symbol="EXA",
               a=agents[0], b=agents[1], horizon=30, thresholds=THRESHOLDS,
               bear_at=datetime(2026, 10, 20, 15, 0, tzinfo=UTC))
    # Le passage du soir, lancé le 2026-11-02 : tout ce qui est échu avant est figé.
    report = await run_pass(factory, FakeYF(), now=datetime(2026, 11, 2, 23, 30, tzinfo=UTC))

    # Après le passage : une ligne par état non figé.
    await add_claim(factory, at=datetime(2026, 9, 1, 15, 0, tzinfo=UTC), symbol="EXB",
                    agent="agent-exemple-median", side="BULL", threshold=0.0, horizon=60,
                    argument="Exemple : échue après le passage du 2 novembre.")
    await add_claim(factory, at=datetime(2026, 6, 1, 15, 0, tzinfo=UTC), symbol="EXZ",
                    agent="agent-exemple-hardi", side="BEAR", threshold=-10.0, horizon=90,
                    argument="Exemple : la série s'arrête avant l'échéance.")
    await add_claim(factory, at=datetime(2026, 10, 1, 15, 0, tzinfo=UTC), symbol="EXN",
                    agent="agent-exemple-prudent", side="BULL", threshold=-4.0, horizon=30,
                    argument="Exemple : la source ne sert pas la devise.")
    await add_claim(factory, at=datetime(2026, 10, 2, 15, 0, tzinfo=UTC), symbol="EXQ",
                    agent="agent-exemple-prudent", side="BEAR", threshold=4.0, horizon=30,
                    argument="Exemple : la source ne répond pas.")
    await add_claim(factory, at=datetime(2026, 11, 10, 15, 0, tzinfo=UTC), symbol="EXA",
                    agent="agent-exemple-hardi", side="BULL", threshold=5.0, horizon=90,
                    argument="Exemple : échéance en février 2027.")
    return engine, factory, report


async def small_base():
    engine = create_async_engine("sqlite+aiosqlite:///:memory:")
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    factory = async_sessionmaker(engine, expire_on_commit=False, class_=AsyncSession)
    rng = random.Random(7)
    a, b = "agent-exemple-hardi", "agent-exemple-prudent"
    for k in range(12):
        await play(factory, rng, at=datetime(2025, 3, 3, 15, 0, tzinfo=UTC) + timedelta(days=20 * k),
                   symbol="EXA", a=a, b=b, horizon=30, thresholds=THRESHOLDS)
    await run_pass(factory, FakeYF(), now=datetime(2026, 11, 2, 23, 30, tzinfo=UTC))
    return engine, factory


PROD = {
    "committee": {"source": "committee_claim", "data": {"entries": [], "counts": {"frozen": 0, "pending": 0, "unresolved": 0, "awaiting_pass": 0, "unknown": 0}, "window": {"limit": 50, "rows_returned": 0, "rows_available": 0, "truncated": False}, "filters": {"symbol": None, "agent": None, "side": None}, "write_path": {"claims": "python -m scripts.record_claim", "verdicts": "python -m scripts.resolve_claims (job fund_valuation, 23:30 UTC)", "api_or_mcp_write": None}}, "family": "fund"},
    "scores": {"source": "committee_verdict", "data": {"overall": {"value": None, "unavailable_reason": "insufficient_history", "observations": 0, "observations_required": 25}, "by_side": {"BULL": {"value": None, "unavailable_reason": "insufficient_history", "observations": 0, "observations_required": 25}, "BEAR": {"value": None, "unavailable_reason": "insufficient_history", "observations": 0, "observations_required": 25}}, "by_agent": [], "convention": {"counted_state": "frozen", "success": "claim_holds", "min_settled": 25, "agent_key": "as_recorded"}, "independence": {"assumed": False, "note": "Les soldes ne sont pas indépendants : plusieurs affirmations du même agent sur le même titre et la même échéance se tranchent sur une seule série. Le seuil de 25 soldes est un plancher, pas une garantie."}, "filters": {"agent": None}, "window": {"limit": 100, "agents_returned": 0, "agents_available": 0, "truncated": False}}, "family": "fund"},
    "ranking": {"source": "committee_verdict", "data": {"fit": {"unavailable_reason": "too_few_agents", "agents_fitted": 0, "components": 0, "side_advantage": None, "side_advantage_se": None}, "games": {"played": 0, "decisive": 0, "draws": 0, "not_played": {"one_side_frozen": 0, "window_mismatch": 0}}, "by_agent": [], "convention": {"model": "bradley_terry_decisive_only", "side_term": True, "reference": "sum_zero", "draws": "counted_apart", "min_games_per_agent": 100, "game": "draw_both_sides_frozen_same_window", "agent_key": "as_recorded"}, "independence": {"assumed": True, "note": "L'ajustement et ses erreurs-types supposent les parties indépendantes. Elles ne le sont pas toutes : plusieurs tirages sur le même titre et la même fenêtre sont départagés par une seule série, donc l'erreur-type servie est optimiste."}, "filters": {"agent": None}, "window": {"limit": 100, "agents_returned": 0, "agents_available": 0, "truncated": False}}, "family": "fund"},
}


async def main(out):
    request = SimpleNamespace(app=SimpleNamespace(state=SimpleNamespace(yfinance=FakeYF())))
    engine, factory, report = await full_base()
    db_module.AsyncSessionLocal = factory
    committee = await fund_routes.get_fund_committee(request, symbol=None, agent=None, side=None, limit=50)
    committee_agent = await fund_routes.get_fund_committee(
        request, symbol=None, agent="agent-exemple-seul", side=None, limit=50)
    scores = await fund_routes.get_fund_committee_scores(agent=None, limit=100)
    scores_cut = await fund_routes.get_fund_committee_scores(agent=None, limit=2)
    ranking = await fund_routes.get_fund_committee_ranking(agent=None, limit=100)
    await engine.dispose()

    engine, factory = await small_base()
    db_module.AsyncSessionLocal = factory
    ranking_small = await fund_routes.get_fund_committee_ranking(agent=None, limit=100)
    scores_small = await fund_routes.get_fund_committee_scores(agent=None, limit=100)
    await engine.dispose()

    db_module.AsyncSessionLocal = None
    unreachable = await fund_routes.get_fund_committee(request, symbol=None, agent=None, side=None, limit=50)

    payload = {
        "_provenance": "routes reelles du back (get_fund_committee, get_fund_committee_scores, get_fund_committee_ranking) sur bases SQLite d'exemple, verdicts figes par run_pass ; voir gen_fund_committee_2026_11_16.py. prod = reponses de production lues par le MCP le 2026-11-16",
        "_pass_report": report,
        "committee": committee,
        "committee_agent": committee_agent,
        "scores": scores,
        "scores_cut": scores_cut,
        "ranking": ranking,
        "ranking_small": ranking_small,
        "scores_small": scores_small,
        "unreachable": unreachable,
        "prod": PROD,
    }
    with open(out, "w", encoding="utf-8") as fh:
        json.dump(payload, fh, ensure_ascii=False, indent=2, default=str)
    print("ok", committee["data"]["counts"], ranking["data"]["fit"]["unavailable_reason"])


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1]))
