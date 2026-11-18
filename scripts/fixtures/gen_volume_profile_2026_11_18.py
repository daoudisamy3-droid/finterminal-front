"""Produit `scripts/fixtures/volume_profile_2026_11_18.json` du front (F15).

Copie ici pour la tracabilite ; il ne tourne PAS depuis le front. Lance depuis
la racine de `finterminal-back` (`main` apres `#396`) :

    .venv/Scripts/python <ce fichier> <chemin du json> [SYMBOLE ...]

Le corps sort de la VRAIE route `GET /api/v1/ticker/{s}/ohlcv` (`timeframe`
par defaut `1day`, la branche que le front lit), application entiere montee dans
le processus (`TestClient(app.main.app)`) avec le vrai `YFinanceService`
(reseau). Rien n'est ecrit a la main.

`period=2y` et non `max` (ce que le hook demande) : la meme branche, la meme
forme, mais un fichier de quelques centaines de Ko au lieu de plusieurs Mo
(RIO.L remonte a 1988). Le profil ne lit que la fenetre affichee, 5 ans au plus
hors MAX.

Cas : EOG (New York, ligne du portefeuille), AIXA.DE (Francfort, en seance a
l'heure de lecture : `partial_candles.last` servi), RIO.L (cotation en pence,
regle d'ajustement `rebuilt_from_close_and_dividends`), INCONNU (404 nu).
"""

import json
import os
import sys

sys.path.insert(0, os.getcwd())

from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402

DEFAULT_PANEL = ("EOG", "AIXA.DE", "RIO.L")
UNKNOWN = "ZZZZQX"
PARAMS = {"period": "2y"}


def main(out_path, panel):
    out = {"_provenance": (
        "vraie route /api/v1/ticker/{s}/ohlcv?period=2y (timeframe 1day par defaut) du back "
        "(main apres #396), application montee dans le processus, vrai YFinanceService ; "
        "lu le 2026-11-18")}
    with TestClient(app) as client:
        for symbol in panel:
            r = client.get(f"/api/v1/ticker/{symbol}/ohlcv", params=PARAMS)
            out[symbol] = {"http_status": r.status_code, "body": r.json()}
        r = client.get(f"/api/v1/ticker/{UNKNOWN}/ohlcv", params=PARAMS)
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
        print(k, v["http_status"], b.get("source"), len(d), d[0].get("Date"), d[-1].get("Date"),
              (b.get("partial_candles") or {}).get("last"),
              (b.get("adjustment_rule") or {}).get("default"),
              sum(1 for x in d if x.get("Volume") in (None, 0)))


if __name__ == "__main__":
    main(sys.argv[1], tuple(sys.argv[2:]) or DEFAULT_PANEL)
