"""Produit `scripts/fixtures/watchlist_filings_2026_11_16.json` du front (R22-2).

Copie ici pour la tracabilite ; il ne tourne PAS depuis le front. Lance depuis
la racine de `finterminal-back` (`main` apres `#305`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

Les index `submissions` sont REBATIS depuis les lignes figees de
`docs/phase0/depots-watchlist-brut.json` (lues par le MCP `ticker_filings` le
2026-11-16 : le poste ne lit pas la SEC). Les lignes sortent du VRAI
`app.services.watchlist_filings.load_filings` et l'enveloppe du vrai
`build_payload` : rien n'est ecrit a la main.

Cas : NOMINAL (cinq titres US lus + 6525.T hors couverture, 30 jours),
SOURCE_MUETTE (DERIVE : l'index de MPWR leve une erreur), NON_SEC (DERIVE :
RS absent de la table SEC), COUPE (limite 5), FENETRE_VIDE (1 jour : titres lus
sans ligne, ce qui n'est PAS un titre muet), VIDE (watchlist vide).
"""

import asyncio
import json
import os
import sys
from datetime import datetime, timezone
from pathlib import Path

sys.path.insert(0, os.getcwd())

from app.exceptions import SourceUnavailableError, TickerNotFoundError  # noqa: E402
from app.services import watchlist_filings as F  # noqa: E402

BRUT = json.loads(
    (Path(os.getcwd()) / "docs" / "phase0" / "depots-watchlist-brut.json").read_text(encoding="utf-8")
)
NOW = datetime(2026, 11, 16, 22, 0, 0, tzinfo=timezone.utc)
SYMBOLS = ["RS", "MPWR", "KEX", "ARDX", "TTAN", "6525.T"]


def index_of(symbol):
    t = BRUT["tickers"][symbol]
    cols = ("accessionNumber", "filingDate", "acceptanceDateTime", "form", "items")
    return {
        "cik": t["cik"].lstrip("0"),
        "name": t["cik_source"]["entity_name"],
        "filings": {"recent": {c: [r[c] for r in t["rows_90d"]] for c in cols}},
    }


class FakeEdgar:
    def __init__(self, errors=None):
        self.errors = errors or {}

    async def get_submissions_fresh(self, symbol):
        if symbol in self.errors:
            raise self.errors[symbol]
        return index_of(symbol)


def panel(symbols, *, edgar=None, days=30, limit=200):
    edgar = edgar or FakeEdgar()
    rows, entries = asyncio.run(F.load_filings(edgar, symbols, now=NOW, days=days))
    return F.build_payload(
        rows, entries, now=NOW, days=days, limit=limit, total_symbols=len(symbols)
    )


def main(out_path):
    out = {"_provenance": (
        "index submissions rebatis depuis docs/phase0/depots-watchlist-brut.json du back (MCP ticker_filings, "
        "2026-11-16), lignes par le vrai load_filings et enveloppe par le vrai build_payload (main apres #305) ; "
        "SOURCE_MUETTE et NON_SEC sont DERIVES (erreur injectee sur un symbole)")}
    out["NOMINAL"] = panel(SYMBOLS)
    out["SOURCE_MUETTE"] = panel(
        SYMBOLS, edgar=FakeEdgar({"MPWR": SourceUnavailableError("sec", "muet")})
    )
    out["NON_SEC"] = panel(SYMBOLS, edgar=FakeEdgar({"RS": TickerNotFoundError("RS")}))
    out["COUPE"] = panel(SYMBOLS, limit=5)
    out["FENETRE_VIDE"] = panel(SYMBOLS, days=1)
    out["VIDE"] = panel([])
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=2)
    for k, v in out.items():
        if k != "_provenance":
            print(k, v["total"], v["count"], v["truncated"], [(s["symbol"], s["status"], s["in_window"]) for s in v["symbols"]])


if __name__ == "__main__":
    main(sys.argv[1])
