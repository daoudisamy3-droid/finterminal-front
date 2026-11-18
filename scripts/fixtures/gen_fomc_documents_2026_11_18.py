"""Produit `scripts/fixtures/fomc_documents_2026_11_18.json` du front.

Copié ici pour la traçabilité ; il ne tourne PAS depuis le front. Lancé depuis
la racine de `finterminal-back` (`main` au 2026-11-18, `c388049`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

Tous les corps sortent des VRAIES routes `fomc_meetings` et
`fomc_meeting_documents` (`app/routes/macro.py`, back `#391`) avec le VRAI
`FomcClient` (réseau réel : `www.federalreserve.gov`, sans clé). La page du
calendrier et le flux sont lus UNE fois, puis rejoués au client pour les
variantes, chacune obtenue par UNE modification nommée ici et dans
`_provenance` :

- `meetings` : comme en production ;
- `documents_held` (2026-09-16), `documents_minutes_pending` (2026-10-28),
  `documents_upcoming` (2026-12-09), `documents_notation_vote` (2025-08-22),
  `documents_no_meeting` (2026-11-18, le 404) : réels ;
- `meetings_statement_from_feed` : le lien du communiqué du 2026-10-28 retiré
  de la page lue → le client le reprend du flux (`statement_source: "feed"`) ;
- `meetings_feed_only` : la réunion du 2026-10-28 retirée de la page lue → le
  communiqué du flux ne se rattache à rien (`feed_only_statements`) ;
- `meetings_feed_down` : flux muet (`fed_unreachable`), page lue ;
- `documents_article_missing` : texte du 2026-09-16 sans bloc d'article ;
- `fed_unreachable` : page du calendrier muette ;
- `client_missing` : pas de client Fed.
"""

import asyncio
import copy
import json
import os
import sys
from types import SimpleNamespace

sys.path.insert(0, os.getcwd())

from app.cache import Cache
from app.routes import macro as routes
from app.services.fomc import FomcClient


class Replay(FomcClient):
    """Rejoue la page et le flux réellement lus, éventuellement modifiés."""

    def __init__(self, cache, calendar, feed, doc_reason=None):
        super().__init__(cache=cache)
        self._cal, self._fd, self._doc_reason = calendar, feed, doc_reason

    async def _calendar(self):
        if self._cal is None:
            return None, "fed_unreachable"
        return self._cal, None

    async def _feed(self):
        return self._fd

    async def _document(self, url):
        if self._doc_reason:
            return None, self._doc_reason
        return await super()._document(url)


def req(client):
    return SimpleNamespace(app=SimpleNamespace(state=SimpleNamespace(fomc=client)))


async def docs(client, meeting_date):
    out = await routes.fomc_meeting_documents(req(client), meeting_date)
    if hasattr(out, "status_code"):
        return {"_status": out.status_code, "body": json.loads(out.body)}
    return {"_status": 200, "body": out}


async def main(out_path):
    cache = Cache()
    await cache.connect()
    real = FomcClient(cache=cache)
    try:
        meetings = await routes.fomc_meetings(req(real))
        calendar, _ = await real._calendar()
        feed = await real._feed()
        held = await docs(real, "2026-09-16")
        pending = await docs(real, "2026-10-28")
        upcoming = await docs(real, "2026-12-09")
        notation = await docs(real, "2025-08-22")
        no_meeting = await docs(real, "2026-11-18")
    finally:
        await real.close()

    no_link = copy.deepcopy(calendar)
    for m in no_link["meetings"]:
        if m["meeting_date"] == "2026-10-28":
            m["statement_path"] = None
    without = copy.deepcopy(calendar)
    without["meetings"] = [m for m in without["meetings"] if m["meeting_date"] != "2026-10-28"]
    down = {"status": "unavailable", "read_at": None, "statements": None, "unavailable_reason": "fed_unreachable"}

    async def with_replay(fn, *args, **kw):
        client = Replay(cache, *args, **kw)
        try:
            return await fn(client)
        finally:
            await client.close()

    payload = {
        "_provenance": (
            "routes reelles du back (fomc_meetings, fomc_meeting_documents, #391) avec le vrai "
            "FomcClient, reseau reel le 2026-11-18 ; variantes rejouees sur la page et le flux "
            "lus, une modification chacune : lien du communique du 2026-10-28 retire de la page, "
            "reunion du 2026-10-28 retiree de la page, flux muet, texte sans bloc d'article, page "
            "muette, client absent ; voir gen_fomc_documents_2026_11_18.py"
        ),
        "meetings": meetings,
        "documents_held": held,
        "documents_minutes_pending": pending,
        "documents_upcoming": upcoming,
        "documents_notation_vote": notation,
        "documents_no_meeting": no_meeting,
        "meetings_statement_from_feed": await with_replay(lambda c: routes.fomc_meetings(req(c)), no_link, feed),
        "meetings_feed_only": await with_replay(lambda c: routes.fomc_meetings(req(c)), without, feed),
        "meetings_feed_down": await with_replay(lambda c: routes.fomc_meetings(req(c)), calendar, down),
        "documents_article_missing": await with_replay(
            lambda c: docs(c, "2026-09-16"), calendar, feed, doc_reason="article_block_missing"),
        "fed_unreachable": await with_replay(lambda c: routes.fomc_meetings(req(c)), None, feed),
        "client_missing": await routes.fomc_meetings(req(None)),
    }
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(payload, fh, ensure_ascii=False, indent=2, default=str)
    d = meetings["data"]
    print(
        "ok", meetings["source"], d["count"], d["latest_held"], d["next_meeting"], d["upcoming_count"],
        d["feed"]["status"], len(feed["statements"] or []),
        held["body"]["data"]["statement"]["chars"], held["body"]["data"]["minutes"]["chars"],
        pending["body"]["data"]["minutes"]["unavailable_reason"],
        upcoming["body"]["data"]["statement"]["unavailable_reason"],
        no_meeting["_status"],
        [m["statement_source"] for m in payload["meetings_statement_from_feed"]["data"]["meetings"]
         if m["meeting_date"] == "2026-10-28"],
        len(payload["meetings_feed_only"]["data"]["feed_only_statements"]),
    )


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1]))
