"""Produit `scripts/fixtures/ohlcv_intraday_2026_11_22.json` du front (F2-h).

Copie ici pour la tracabilite ; il ne tourne PAS depuis le front. Lance depuis
la racine de `finterminal-back` (`main` apres `#467`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

Les corps sortent de la VRAIE route `GET /api/v1/ticker/{s}/ohlcv` en
`timeframe=1hour` et `timeframe=4hour`, `period=3mo` (ce que le hook demande),
application entiere montee dans le processus (`TestClient(app.main.app)`) avec
le vrai `YFinanceService` (reseau). Rien n'est ecrit a la main.

Cas : EOG (New York, ligne du portefeuille), AIXA.DE (Francfort : premiere
barre de seance a volume 0, mesure du back), RIO.L (cotation en pence),
INCONNU (symbole que la source ne connait pas).

Lu un DIMANCHE : aucune place n'est en seance, donc aucune barre n'est nommee
en cours par la route. Le cas `EOG_1hour_en_cours` est DERIVE et nomme : le
bloc `partial_candles` y est recalcule par la VRAIE fonction du back
(`app.services.ohlcv_intervals.partial_candles`) sur les VRAIES barres d'EOG,
avec l'horloge posee dix minutes apres le debut de la derniere barre servie.
Seul ce bloc change ; les barres sont celles de la route.
"""

import json
import os
import sys
from datetime import datetime, timedelta

sys.path.insert(0, os.getcwd())

from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402
from app.services.ohlcv_intervals import partial_candles  # noqa: E402

PANEL = ("EOG", "AIXA.DE", "RIO.L")
UNKNOWN = "ZZZZQX"
TIMEFRAMES = ("1hour", "4hour")
PERIOD = "3mo"


def main(out_path):
    out = {"_provenance": (
        "vraie route /api/v1/ticker/{s}/ohlcv?timeframe=1hour|4hour&period=3mo du back "
        "(main apres #467), application montee dans le processus, vrai YFinanceService ; "
        "lu le 2026-11-22 (dimanche, aucune seance ouverte). EOG_1hour_en_cours : "
        "DERIVE, bloc partial_candles recalcule par la vraie fonction du back sur les "
        "vraies barres d'EOG, horloge = debut de la derniere barre + 10 min")}
    with TestClient(app) as client:
        for symbol in PANEL + (UNKNOWN,):
            for tf in TIMEFRAMES:
                r = client.get(f"/api/v1/ticker/{symbol}/ohlcv",
                               params={"timeframe": tf, "period": PERIOD})
                key = f"{'INCONNU' if symbol == UNKNOWN else symbol}_{tf}"
                out[key] = {"http_status": r.status_code, "body": r.json()}

    base = out["EOG_1hour"]["body"]
    rows = base["data"]
    stamp = rows[-1].get("Datetime") or rows[-1].get("Date") or rows[-1].get("date")
    now = datetime.fromisoformat(str(stamp)) + timedelta(minutes=10)
    derived = dict(base)
    derived["partial_candles"] = partial_candles(rows, "1h", window_start=None, now=now)
    out["EOG_1hour_en_cours"] = {"http_status": 200, "body": derived}

    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, separators=(",", ":"))
    for k, v in out.items():
        if k == "_provenance":
            continue
        b = v["body"]
        d = b.get("data") if isinstance(b, dict) else None
        if not d:
            print(k, v["http_status"], json.dumps(b)[:200])
            continue
        print(k, v["http_status"], b.get("source"), len(d), list(d[0].keys()),
              d[0].get("Datetime") or d[0].get("Date"), d[-1].get("Datetime") or d[-1].get("Date"),
              (b.get("partial_candles") or {}).get("last"),
              (b.get("adjustment_rule") or {}).get("applied"),
              sum(1 for x in d if x.get("Volume") == 0))


if __name__ == "__main__":
    main(sys.argv[1])
