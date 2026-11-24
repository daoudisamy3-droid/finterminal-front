"""Produit `scripts/fixtures/halal_etf_costs_2026_11_24.json` du front (R52-2).

Copie ici pour la tracabilite ; il ne tourne PAS depuis le front. Lance depuis
la racine de `finterminal-back` (main apres `#545`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

Les corps sortent de la VRAIE route `GET /api/v1/portfolio/halal-etf-costs`,
application entiere montee dans le processus (`TestClient(app.main.app)`),
vrai `EDGARService` (contact SEC pose sur le poste depuis le 2026-11-22), sans
Redis : l'appel relit la SEC. Rien n'est ecrit a la main.

Cas : `served` (les onze classes), et la SEC muette SIMULEE en remplacant
`edgar.get_raw` par une levee de `SourceUnavailableError` et la lecture du
cache par un echec : la route sort en 503, rien n'est servi.
"""

import json
import os
import sys

sys.path.insert(0, os.getcwd())

from fastapi.testclient import TestClient  # noqa: E402

from app.exceptions import SourceUnavailableError  # noqa: E402
from app.main import app  # noqa: E402

URL = "/api/v1/portfolio/halal-etf-costs"


def main(out_path):
    out = {"_provenance": (
        "vraie route /api/v1/portfolio/halal-etf-costs du back (main apres #545), application "
        "montee dans le processus, vrai EDGARService (contact SEC du poste), sans Redis ; "
        "sec_unavailable SIMULE (get_raw leve SourceUnavailableError, lecture du cache ratee) ; "
        "lu le 2026-11-24 ; voir gen_halal_etf_costs_2026_11_24.py")}
    with TestClient(app) as client:
        r = client.get(URL)
        out["served"] = r.json() if r.status_code == 200 else {"_http_status": r.status_code, **r.json()}

        edgar = app.state.edgar

        async def mute(url):
            raise SourceUnavailableError("edgar", "simulated outage")

        async def miss(key):
            return None

        real_raw, real_get = edgar.get_raw, edgar.cache.get
        edgar.get_raw, edgar.cache.get = mute, miss
        try:
            r = client.get(URL)
            out["sec_unavailable"] = {"_http_status": r.status_code, **r.json()}
        finally:
            edgar.get_raw, edgar.cache.get = real_raw, real_get
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=2)
    served = out["served"]
    if "_http_status" in served:
        print("served", served["_http_status"], served.get("error"))
    else:
        d = served["data"]
        print("served", served["source"], d["funds_read"], d["unresolved_symbols"])
        for f in d["funds"]:
            print(" ", f["symbol"], f["expense_ratio_pct"], f["period_end"], f["unavailable_reason"],
                  [(x["horizon"], x["return_pct"]) for x in f["returns"]])
    print("sec_unavailable", out["sec_unavailable"]["_http_status"], out["sec_unavailable"].get("error"))


if __name__ == "__main__":
    main(sys.argv[1])
