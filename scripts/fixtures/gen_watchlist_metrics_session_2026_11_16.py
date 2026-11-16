"""Produit `scripts/fixtures/watchlist_metrics_session_2026_11_16.json` du front (R21-2).

Copie ici pour la tracabilite ; il ne tourne PAS depuis le front. Lance depuis
la racine de `finterminal-back` (`main` apres `#302`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

Les releves de cotation sont les blobs REELS de
`tests/fixtures/watchlist_metrics/` du back (extraits de yfinance, `marketState`
et `regularMarketTime` relus a la source le 2026-11-16 par `--session-only`).
Les lignes sont produites par le VRAI `app.services.watchlist_metrics.build_row`
et l'enveloppe par le vrai `build_payload` : rien n'est ecrit a la main.

Cas : `EOG` (POST), `AIXA.DE` (POSTPOST), `SBBP` (la source repond sans le
champ : `not_published`), `TTAN` (volatilite trop courte, etat servi) et
`EOG_MUET` (DERIVE : releve de cotation muet, `source_unavailable`).
"""

import json
import os
import sys
from pathlib import Path

sys.path.insert(0, os.getcwd())

from app.services import watchlist_metrics as M  # noqa: E402

FIXTURES = Path(os.getcwd()) / "tests" / "fixtures" / "watchlist_metrics"
SYMBOLS = ["EOG", "AIXA.DE", "SBBP", "TTAN"]


def raw(symbol):
    name = "metrics_" + symbol.replace(".", "_") + ".json"
    data = json.loads((FIXTURES / name).read_text(encoding="utf-8"))
    assert data["symbol"] == symbol
    return data


def row(symbol):
    data = raw(symbol)
    quote = ("yfinance", data["quote"]) if data["quote_error"] is None else ("none", None)
    if data["volatility_error"] == "OutOfCoverageError":
        vol = ("insufficient_history", None)
    elif data["volatility_error"] is not None:
        vol = ("none", None)
    else:
        vol = ("yfinance", data["volatility"])
    return M.build_row(symbol, quote, vol)


def main(out_path):
    rows = [row(s) for s in SYMBOLS]
    out = {"_provenance": (
        "releves de cotation reels de tests/fixtures/watchlist_metrics du back (main apres #302), lignes par le vrai "
        "build_row et enveloppe par le vrai build_payload ; EOG_MUET : EOG avec un releve de cotation muet (derive)")}
    out["NOMINAL"] = M.build_payload(rows)
    muet = M.build_row("EOG", ("none", None), ("none", None))
    out["EOG_MUET"] = M.build_payload([muet])
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=2)
    for r in rows + [muet]:
        print(r["symbol"], r["market_state"], r["market_state_at"], r["market_state_unavailable_reason"])


if __name__ == "__main__":
    main(sys.argv[1])
