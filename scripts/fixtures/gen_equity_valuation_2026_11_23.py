"""Produit `scripts/fixtures/equity_valuation_2026_11_23.json` du front (R36-2).

Copie ici pour la tracabilite ; il ne tourne PAS depuis le front. Lance depuis
la racine de `finterminal-back` (`main` apres `#342` et `#496`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

Les corps sortent de la VRAIE route `GET /api/v1/ticker/{s}/equity-valuation`,
application entiere montee dans le processus (`TestClient(app.main.app)`),
vrais `EDGARService` (contact SEC pose sur le poste depuis le 2026-11-22),
`YFinanceService` et taux sans risque du poste. Rien n'est ecrit a la main.

Le poste n'a pas `FRED_API_KEY` (doctrine du back, lot 6b-2) : sans elle la
route sert le taux sans risque USD a `null` (`rate_source_unavailable`) et
TOUT le corps sort `missing_inputs`. Le lecteur FRED de l'app est donc
REMPLACE par `PublicFredExport`, qui lit la MEME serie (`DGS10`, et les deux
Moody's du WACC) dans l'export public `fredgraph.csv`, sans cle, par
`curl_cffi` — le chemin que la doctrine du back documente, recoupe au MCP. Le
reste de la route (bloc, regles, arrondis) est celui de l'app. Nomme dans
`_provenance`.

Cas : KO (aussi en base `regular` : 2,12 $ contre 2,10 $ en TTM), JPM
(banque, bilan non classe), EOG (titre du portefeuille ; aussi en etape 1 de
10 ans), MPWR, ARDX (non distributeur),
RIO (20-F), AIXA.DE (cotation non US : 404 `out_of_coverage`).
"""

import json
import os
import sys

sys.path.insert(0, os.getcwd())

from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402

PANEL = (
    ("KO", "KO", {}),
    ("JPM", "JPM", {}),
    ("EOG", "EOG", {}),
    ("KO_REGULAR", "KO", {"d0_basis": "regular"}),
    ("EOG_DIX_ANS", "EOG", {"stage_one_years": 10}),
    ("MPWR", "MPWR", {}),
    ("ARDX", "ARDX", {}),
    ("RIO", "RIO", {}),
    ("AIXA.DE", "AIXA.DE", {}),
)


class PublicFredExport:
    """`get_series_latest` de `FredClient`, lu dans l'export public sans cle."""

    # Marqueur non vide : `load_rates` teste la presence d'une cle, pas sa valeur.
    api_key = "export-public-sans-cle"

    async def get_series_latest(self, series_id):
        from curl_cffi import requests as creq

        url = f"https://fred.stlouisfed.org/graph/fredgraph.csv?id={series_id}"
        r = creq.get(url, impersonate="chrome124", timeout=60)
        r.raise_for_status()
        last = None
        for line in r.text.splitlines()[1:]:
            day, _, raw = line.partition(",")
            try:
                last = {"value": float(raw), "date": day}
            except ValueError:
                continue
        return last

    async def close(self):
        """Appele par l'arret de l'app ; aucune session a fermer."""


def main(out_path):
    out = {"_provenance": (
        "vraie route /api/v1/ticker/{s}/equity-valuation du back (main apres #342), "
        "application montee dans le processus, vrais EDGARService (contact SEC du poste) "
        "et YFinanceService ; lecteur FRED REMPLACE par l'export public fredgraph.csv "
        "de la meme serie (le poste n'a pas FRED_API_KEY) ; lu le 2026-11-23")}
    with TestClient(app) as client:
        app.state.fred = PublicFredExport()
        for key, symbol, params in PANEL:
            r = client.get(f"/api/v1/ticker/{symbol}/equity-valuation", params=params)
            out[key] = {"_http_status": r.status_code, "_params": params, **r.json()}
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=2)
    for k, v in out.items():
        if k.startswith("_"):
            continue
        d = v.get("data") if isinstance(v, dict) else None
        if not isinstance(d, dict):
            print(k, v["_http_status"], v.get("error"))
            continue
        ke = d["cost_of_equity"]
        print(k, v["_http_status"], "ke", ke["status"], ke["value"],
              "ddm", d["ddm"]["status"], d["ddm"].get("reason"),
              "ri", d["residual_income"]["status"], d["residual_income"].get("reason"))


if __name__ == "__main__":
    main(sys.argv[1])
