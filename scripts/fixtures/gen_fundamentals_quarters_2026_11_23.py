"""Produit `scripts/fixtures/fundamentals_quarters_2026_11_23.json` du front (R2-3).

Copie ici pour la tracabilite ; il ne tourne PAS depuis le front. Lance depuis
la racine de `finterminal-back` (`main` apres `#495`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

Les corps sortent des VRAIES routes, application entiere montee dans le
processus (`TestClient(app.main.app)`), vrai `EDGARService` (contact SEC pose
sur le poste depuis le 2026-11-22) et vrai `YFinanceService` (reseau) :

- `GET /api/v1/ticker/{s}/fundamentals/quarters?quarters=N` (le temoin 10-Q) ;
- `GET /api/v1/ticker/{s}/fundamentals?period=quarter` (les trimestres Yahoo,
  la colonne d'a cote).

Rien n'est ecrit a la main. Le symbole du CIK 2186 (le triplet saisi en
milliers de R2-0 §6.1) est lu dans l'index `submissions` de la SEC, jamais
tape de memoire.

Cas : EOG (T2 2026 absent chez Yahoo, flux d'exploitation par cumuls), XOM
(deux entites fusionnees), MSFT (exercice clos en juin), JPM (banque : le
chiffre d'affaires 10-Q n'est pas la ligne Yahoo), le CIK 2186 a 16 fins
(trimestre refuse pour echelle), RIO (20-F, hors us-gaap : `available: false`),
RIO.L (cotation non US : 404 `out_of_coverage`).
"""

import json
import os
import sys

sys.path.insert(0, os.getcwd())

from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402

PANEL = (("EOG", 12), ("XOM", 12), ("MSFT", 12), ("JPM", 12), ("RIO", 12), ("RIO.L", 12))
SCALE_CIK = "2186"
SCALE_DEPTH = 16


def _scale_symbol(client):
    """Symboles du CIK 2186 dans son index `submissions`, par le service de l'app."""
    sub = client.portal.call(app.state.edgar.get_submissions_by_cik, SCALE_CIK)
    return list((sub or {}).get("tickers") or [])


def main(out_path):
    out = {"_provenance": (
        "vraies routes /api/v1/ticker/{s}/fundamentals/quarters et "
        "/api/v1/ticker/{s}/fundamentals?period=quarter du back (main apres #495), "
        "application montee dans le processus, vrais EDGARService (contact SEC du poste) "
        "et YFinanceService ; lu le 2026-11-23")}
    with TestClient(app) as client:
        panel = list(PANEL)
        tickers = _scale_symbol(client)
        out["_scale_cik"] = {"cik": SCALE_CIK, "tickers": tickers}
        if tickers:
            panel.append((tickers[0], SCALE_DEPTH))
        for symbol, depth in panel:
            r = client.get(f"/api/v1/ticker/{symbol}/fundamentals/quarters",
                           params={"quarters": depth})
            y = client.get(f"/api/v1/ticker/{symbol}/fundamentals",
                           params={"period": "quarter"})
            out[symbol] = {
                "quarters": {"http_status": r.status_code, "body": r.json()},
                "yahoo": {"http_status": y.status_code, "body": y.json()},
            }
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=2)
    for k, v in out.items():
        if k.startswith("_"):
            print(k, v if k == "_scale_cik" else "")
            continue
        b = v["quarters"]["body"]
        d = b.get("data") if isinstance(b, dict) else None
        counts = None
        if isinstance(d, dict) and d.get("concepts"):
            counts = {c: blk["counts"] for c, blk in d["concepts"].items()}
        print(k, v["quarters"]["http_status"], v["yahoo"]["http_status"],
              None if not isinstance(d, dict) else (d.get("available"), d.get("reason"),
                                                   (d.get("cik_source") or {}).get("merged")),
              counts)


if __name__ == "__main__":
    main(sys.argv[1])
