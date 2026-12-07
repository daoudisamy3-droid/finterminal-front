"""Produit `scripts/fixtures/historique_division_2026_12_07.json` du front (F101).

Copie ici pour la tracabilite ; il ne tourne PAS depuis le front. Lance depuis
la racine de `finterminal-back` (`main` apres `#957`, D134), UN JOUR DE DIVISION
ou la veille (le 2026-12-07 : SITM le jour meme, RC la veille) :

    .venv/Scripts/python <ce fichier> <chemin du json>

Les VRAIES routes, application entiere montee dans le processus, vrais services
(reseau). Cas DERIVES, nommes ainsi :
  technicals_sans_calendrier  vraie route, calendrier des divisions retire ;
  technicals_panne            vraie route, la source de prix leve une panne.

Sort en 3 sans rien ecrire si une reponse n'est pas celle attendue.
"""

import json
import os
import sys
from datetime import datetime, timezone

sys.path.insert(0, os.getcwd())

from fastapi.testclient import TestClient

from app.exceptions import SourceUnavailableError
from app.main import app

T = "/api/v1/ticker"
ROUTES = {
    "ohlcv": f"{T}/SITM/ohlcv",
    "ohlcv_semaine": f"{T}/SITM/ohlcv?timeframe=1week&period=10y",
    "technicals": f"{T}/SITM/technicals?series=true&sessions=504",
    "volatility": f"{T}/SITM/volatility",
    "volatility_cones": f"{T}/SITM/volatility-cones",
    "risk_metrics": f"{T}/SITM/risk-metrics",
    "technicals_veille": f"{T}/RC/technicals?series=true&sessions=504",
    "tear_sheet": f"{T}/SITM/tear-sheet",
    "inconnu": f"{T}/ZZZZNOPE/technicals",
}
TRUNCATED = {k for k in ROUTES if k not in ("tear_sheet", "inconnu")} | {"technicals_sans_calendrier"}


class EnPanne:
    async def get_history(self, symbol, **kwargs):
        raise SourceUnavailableError(symbol, "panne derivee")


def main(out_path):
    out = {}
    with TestClient(app) as client:
        def get(path):
            r = client.get(path)
            return {"http_status": r.status_code, "body": r.json()}

        for key, path in ROUTES.items():
            out[key] = get(path)
        splits, app.state.yahoo_splits = app.state.yahoo_splits, None
        try:
            out["technicals_sans_calendrier"] = get(ROUTES["technicals"])
        finally:
            app.state.yahoo_splits = splits
        prices, app.state.yfinance = app.state.yfinance, EnPanne()
        try:
            out["technicals_panne"] = get(ROUTES["technicals"])
        finally:
            app.state.yfinance = prices

    bad = False
    for key, r in out.items():
        error = r["body"].get("error")
        print(key, r["http_status"], error, ascii(r["body"].get("detail")))
        if key in TRUNCATED:
            bad = bad or (r["http_status"], error) != (503, "history_truncated")
    bad = bad or out["inconnu"]["http_status"] != 404
    bad = bad or out["technicals_panne"]["http_status"] != 503 or "error" in out["technicals_panne"]["body"]
    sheet = out["tear_sheet"]["body"].get("data") or {}
    for tool in ("ticker_volatility", "ticker_risk_metrics"):
        served = (sheet.get("tools") or {}).get(tool) or {}
        print(tool, served.get("http_status"), served.get("error"))
        bad = bad or served.get("error") != "history_truncated"
    if bad:
        print("reponse inattendue : rien d'ecrit")
        sys.exit(3)
    read_at = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%MZ")
    out = {"_provenance": (
        "vraies routes du back (main apres #957, D134), vrais services (reseau), lu le "
        f"{read_at} ; SITM divise ce jour, RC le lendemain ; technicals_sans_calendrier et "
        "technicals_panne DERIVES ; voir gen_historique_division_2026_12_07.py"), **out}
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=1)


if __name__ == "__main__":
    main(sys.argv[1])
