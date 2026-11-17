"""Produit `scripts/fixtures/ticker_news_2026_11_17.json` du front (R46-2).

Copie ici pour la tracabilite ; il ne tourne PAS depuis le front. Lance depuis
la racine de `finterminal-back` (`main` apres `#358`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

Le corps sort de la VRAIE route `GET /api/v1/ticker/{s}/news` (sans
parametre : ce que le hook du front demande, 20 articles), application entiere
montee dans le processus (`TestClient(app.main.app)`) avec le vrai
`YFinanceService` (recherche Yahoo, reseau reel). Le poste n'a ni Finnhub ni
FMP : un titre US y sort donc en `source: "none"` et `not_attempted`, cas reel
et non simule. Le corps Finnhub d'un titre US (forme plate) est celui de la
production, lu au MCP : `ticker_news_prod_2026_11_17.json`. Rien n'est ecrit a
la main.

Cas : AIXA.DE (etiquetes, dont certains aussi titres au nom), RIO.L et
NOVO-B.CO (rattaches par le nom, Yahoo etiquetant la cotation US), 7203.T
(articles ecartes), MC.PA (nom long trop long : `empty_read` ou zero rattache,
ce que Yahoo rend ce jour-la), EOG (US, `not_attempted`), un symbole hors US
inconnu (`ZZQXW.DE`).

Cas SIMULES, nommes dans `_provenance` :
- AIXA_YAHOO_MUET : `YFinanceService.search_news` leve `SourceUnavailableError`
  -> `source_unavailable` ;
- AIXA_SANS_NOM : `YFinanceService.get_info` rend `{}` -> `name_unavailable` ;
- AIXA_LECTURE_VIDE : `YFinanceService.search_news` rend `[]` -> `empty_read`
  (la meme forme que le 200 vide mesure sur 7203.T a R46-0b §5.2).
"""

import json
import os
import sys

sys.path.insert(0, os.getcwd())

from fastapi.testclient import TestClient  # noqa: E402

from app.exceptions import SourceUnavailableError  # noqa: E402
from app.main import app  # noqa: E402
from app.services.yfinance_service import YFinanceService  # noqa: E402

PANEL = ("AIXA.DE", "RIO.L", "NOVO-B.CO", "7203.T", "MC.PA", "EOG", "ZZQXW.DE")


async def _mute(self, query):
    raise SourceUnavailableError("yfinance", "recherche muette (simule)")


async def _empty(self, query):
    return []


async def _no_name(self, symbol):
    return {}


SIMULATED = (
    ("AIXA_YAHOO_MUET", "search_news", _mute),
    ("AIXA_SANS_NOM", "get_info", _no_name),
    ("AIXA_LECTURE_VIDE", "search_news", _empty),
)


def main(out_path):
    out = {"_provenance": (
        "vraie route /api/v1/ticker/{s}/news du back (main apres #358), application montee "
        "dans le processus, vrai YFinanceService (recherche Yahoo, reseau reel), ni Finnhub "
        "ni FMP sur le poste, lu le 2026-11-17 ; AIXA_YAHOO_MUET, AIXA_SANS_NOM et "
        "AIXA_LECTURE_VIDE : une methode de YFinanceService remplacee (SIMULE) ; voir "
        "gen_ticker_news_2026_11_17.py")}
    with TestClient(app) as client:
        for symbol in PANEL:
            r = client.get(f"/api/v1/ticker/{symbol}/news")
            out[symbol] = {"http_status": r.status_code, "body": r.json()}
        for key, method, fake in SIMULATED:
            original = getattr(YFinanceService, method)
            setattr(YFinanceService, method, fake)
            try:
                # cache de la vraie lecture contourne : un symbole que le panel n'a pas lu
                r = client.get("/api/v1/ticker/AIXA.DE/news", params={"limit": 19})
                out[key] = {"http_status": r.status_code, "body": r.json()}
            finally:
                setattr(YFinanceService, method, original)
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=1)
    for k, v in out.items():
        if k == "_provenance":
            continue
        b = v["body"]
        tags = sorted({
            (a.get("attached_by") or {}).get("listing_tag", "-").__str__()
            + "/" + (a.get("attached_by") or {}).get("name_in_title", "-").__str__()
            for a in (b.get("data") or [])
        }) if isinstance(b, dict) else None
        print(k, v["http_status"], b.get("source") if isinstance(b, dict) else b,
              len(b.get("data") or []) if isinstance(b, dict) else None,
              b.get("name_search") if isinstance(b, dict) else None,
              b.get("name_search_unavailable_reason") if isinstance(b, dict) else None, tags)


if __name__ == "__main__":
    main(sys.argv[1])
