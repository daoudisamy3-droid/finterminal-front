"""Produit `scripts/fixtures/ohlcv_semaine_mois_2026_12_07.json` du front (F95).

Copie ici pour la tracabilite ; il ne tourne PAS depuis le front. Lance depuis
la racine de `finterminal-back` (`main` apres `#939`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

Les corps sortent de la VRAIE route `GET /api/v1/ticker/{s}/ohlcv`, en
`timeframe=1week&period=10y` et `timeframe=1month&period=20y` (ce que le hook
demande), application entiere montee dans le processus
(`TestClient(app.main.app)`) avec le vrai `YFinanceService` (reseau). Rien n'est
ecrit a la main.

Cas : 6525.T (Tokyo, semaine du jour reprise des seances), EOG (New York, lu
avant l'ouverture : pas encore de semaine en cours ; premiere semaine coupee par
la fenetre), AIXA.DE (feries), EURUSD=X (paire de change, volume 0), 7203.T en
mois (janvier 2007 sans ouverture : seul trou reel sur 20 titres lus le
2026-12-07), INCONNU (404).

Aucun titre lu ne sert une bougie SANS AUCUN prix depuis D127. Le cas
`6525.T_1week_sans_prix` est DERIVE et nomme : la derniere bougie y perd ses
quatre prix (ce que la production servait encore le 2026-12-07 a 07:10 UTC), puis
la VRAIE `correct_missing_prices` du back la juge sans aucune seance.
"""

import json
import os
import sys
from datetime import datetime, timezone

sys.path.insert(0, os.getcwd())

from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402
from app.services.ohlcv_intervals import correct_missing_prices  # noqa: E402

WEEK, MONTH = ("1week", "10y"), ("1month", "20y")
CASES = (
    ("6525.T", WEEK), ("6525.T", MONTH),
    ("EOG", WEEK), ("EOG", MONTH),
    ("AIXA.DE", WEEK), ("AIXA.DE", MONTH),
    ("EURUSD=X", WEEK), ("EURUSD=X", MONTH),
    ("7203.T", MONTH),
    ("ZZZZQX", WEEK),
)


def main(out_path):
    read_at = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
    out = {"_provenance": (
        "vraie route /api/v1/ticker/{s}/ohlcv?timeframe=1week&period=10y et "
        "?timeframe=1month&period=20y du back (main apres #939), application montee "
        f"dans le processus, vrai YFinanceService ; lu le {read_at}. "
        "6525.T_1week_sans_prix : DERIVE, derniere bougie videe de ses quatre prix puis "
        "jugee sans seance par la vraie correct_missing_prices du back")}
    with TestClient(app) as client:
        for symbol, (tf, period) in CASES:
            r = client.get(f"/api/v1/ticker/{symbol}/ohlcv",
                           params={"timeframe": tf, "period": period})
            key = f"{'INCONNU' if symbol == 'ZZZZQX' else symbol}_{tf}"
            out[key] = {"http_status": r.status_code, "body": r.json()}

    base = out["6525.T_1week"]["body"]
    bare = {k: v for k, v in base["data"][-1].items() if k != "corrected_fields"}
    bare.update(dict.fromkeys(("Open", "High", "Low", "Close")))
    out["6525.T_1week_sans_prix"] = {"http_status": 200, "body": {
        **base, "data": base["data"][-5:-1] + correct_missing_prices([bare], [], "1wk")}}

    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, separators=(",", ":"))
    for k, v in out.items():
        if k == "_provenance":
            continue
        b = v["body"]
        d = b.get("data")
        if not d:
            print(k, v["http_status"], ascii(b))
            continue
        pc = b["partial_candles"]
        fixed = sum("daily_sessions" in (r.get("corrected_fields") or {}).values() for r in d)
        holes = sum(any(r[f] is None for f in ("Open", "High", "Low", "Close")) for r in d)
        print(k, v["http_status"], len(d), d[0]["Date"][:10], d[-1]["Date"][:10],
              "first", bool(pc["first"]), "last", bool(pc["last"]), "repris", fixed,
              "trous", holes, "vol0", sum(r["Volume"] == 0 for r in d))


if __name__ == "__main__":
    main(sys.argv[1])
