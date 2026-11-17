"""Produit `scripts/fixtures/technicals_2026_11_17.json` du front (R32-2).

Copie ici pour la tracabilite ; il ne tourne PAS depuis le front. Lance depuis
la racine de `finterminal-back` (`main` apres `#334`) :

    .venv/Scripts/python <ce fichier> <chemin du json> [SYMBOLE ...]

Le corps sort de la VRAIE route `GET /api/v1/ticker/{s}/technicals`
(`series=true&sessions=504`, ce que le hook du front demande), application
entiere montee dans le processus (`TestClient(app.main.app)`) avec le vrai
`YFinanceService` (reseau). Rien n'est ecrit a la main.

Cas : RIO (longue histoire, US), TTAN (483 seances : la serie couvre presque
tout), AIXA.DE (EUR), RIO.L (cotation en pence, GBp), une introduction recente
(moins de 200 seances : SMA 200 `insufficient_history`), INCONNU (404 nu).
"""

import json
import os
import sys

sys.path.insert(0, os.getcwd())

from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402

DEFAULT_PANEL = ("RIO", "TTAN", "AIXA.DE", "RIO.L")
UNKNOWN = "ZZZZQX"
PARAMS = {"series": "true", "sessions": "504"}


def main(out_path, panel):
    out = {"_provenance": (
        "vraie route /api/v1/ticker/{s}/technicals?series=true&sessions=504 du back (main "
        "apres #334), application montee dans le processus, vrai YFinanceService ; lu le "
        "2026-11-17")}
    with TestClient(app) as client:
        for symbol in panel:
            r = client.get(f"/api/v1/ticker/{symbol}/technicals", params=PARAMS)
            out[symbol] = {"http_status": r.status_code, "body": r.json()}
        r = client.get(f"/api/v1/ticker/{UNKNOWN}/technicals", params=PARAMS)
        out["INCONNU"] = {"http_status": r.status_code, "body": r.json()}
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, separators=(",", ":"))
    for k, v in out.items():
        if k == "_provenance":
            continue
        b = v["body"]
        d = b.get("data") if isinstance(b, dict) else None
        if not d:
            print(k, v["http_status"], b)
            continue
        nulls = [n for n, x in d["latest"].items() if x["value"] is None]
        print(k, v["http_status"], d["as_of"], d["sessions"], len(d["series"]["rows"]),
              d["dropped_null_close"], d["excluded_partial"], nulls)


if __name__ == "__main__":
    main(sys.argv[1], tuple(sys.argv[2:]) or DEFAULT_PANEL)
