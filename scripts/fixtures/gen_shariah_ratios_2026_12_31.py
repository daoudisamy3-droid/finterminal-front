"""Produit `scripts/fixtures/shariah_ratios_2026_12_31.json` du front (F191).

Copie ici pour la tracabilite ; il ne tourne PAS depuis le front. Lance depuis
la racine de `finterminal-back` (`main` apres `#1576`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

La VRAIE route `/api/v1/ticker/{s}/shariah-ratios` (lot 3-1b), application
entiere montee dans le processus, vrai `YFinanceService` (reseau). Cas :
EOG (ligne detenue, toutes les valeurs), TMDX (ligne detenue, dette au-dela de
la zone de sortie MSCI), NVO (ADR : cours en USD, comptes en DKK), CRWV (cotee
depuis mars 2025 : moins de 36 mois), ZZZZQ (symbole inconnu). Seul cas
SIMULE : Yahoo muet, le double du test back `test_a_silent_yahoo_is_503`
(`SourceUnavailableError` sur le bilan) pour obtenir le 503 servi.
Rien n'est ecrit a la main.
"""

import json
import os
import sys

sys.path.insert(0, os.getcwd())

from fastapi.testclient import TestClient  # noqa: E402

from app.exceptions import SourceUnavailableError  # noqa: E402
from app.main import app  # noqa: E402

PANEL = ("EOG", "TMDX", "NVO", "CRWV", "ZZZZQ")


class _Silent:
    """Yahoo muet : le bilan leve, comme dans le test de la route."""

    def __init__(self, real):
        self.real = real

    async def get_balance_sheet(self, symbol, period="annual"):
        raise SourceUnavailableError("yfinance", "HTTP 503")

    def __getattr__(self, name):
        return getattr(self.real, name)


def main(out_path):
    out = {"_provenance": (
        "vraie route /api/v1/ticker/{s}/shariah-ratios du back (main apres #1576), application "
        "montee dans le processus, vrai YFinanceService ; lu le 2026-12-31 vers 23:30 UTC. "
        "YAHOO_MUET est simule (SourceUnavailableError sur le bilan, double du test back)")}
    with TestClient(app) as client:
        for symbol in PANEL:
            r = client.get(f"/api/v1/ticker/{symbol}/shariah-ratios")
            out[symbol] = {"http_status": r.status_code, "body": r.json()}
        real = app.state.yfinance
        app.state.yfinance = _Silent(real)
        try:
            r = client.get("/api/v1/ticker/EOG/shariah-ratios")
            out["YAHOO_MUET"] = {"http_status": r.status_code, "body": r.json()}
        finally:
            app.state.yfinance = real
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=2)
    for k, v in out.items():
        if k == "_provenance":
            continue
        d = v["body"].get("data") if isinstance(v["body"], dict) else None
        if not d:
            print(k, v["http_status"], str(v["body"])[:120])
            continue
        m = d["msci"]["ratios"]["total_debt"]
        s = d["sp"]["ratios"]["leverage"]
        print(k, v["http_status"], d["fiscal_period"], d["financial_currency"],
              m["value_pct"], m["reason"], m["reading"], s["value_pct"], s["reason"], s["reading"],
              d["msci"]["missing_inputs"], d["sp"]["denominator"]["reason"])


if __name__ == "__main__":
    main(sys.argv[1])
