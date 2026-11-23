"""Produit `scripts/fixtures/quality_auditor_2026_11_23.json` du front (R12-2).

Copie ici pour la tracabilite ; il ne tourne PAS depuis le front. Lance depuis
la racine de `finterminal-back` (`main` apres `#500`, bloc `auditor`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

Les corps sortent de la VRAIE route `GET /api/v1/ticker/{s}/quality?years=1`,
application entiere montee dans le processus (`TestClient(app.main.app)`),
vrai `EDGARService` (contact SEC pose sur le poste depuis le 2026-11-22) et
vrai `YFinanceService`. Rien n'est ecrit a la main.

Cas : RIO (deux auditeurs, KPMG Londres et Perth), EOG (un auditeur,
attestation `true`), DMRC (attestation `false` deposee, CIK declarant), XOM
(CIK declarant), CRWD (exercice clos en janvier), AIXA.DE (cotation non US :
bloc `null` + `out_of_coverage`), ZZZZQ (symbole absent de la table SEC).

Les series de scores ne sont pas le sujet : `data` est reduit a
`currency`, `entity_name` et un exercice, comme pour les etageres (R13-2).
"""

import json
import os
import sys

sys.path.insert(0, os.getcwd())

from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402

PANEL = ("RIO", "EOG", "DMRC", "XOM", "CRWD", "AIXA.DE", "ZZZZQ")


def main(out_path):
    out = {"_provenance": (
        "vraie route /api/v1/ticker/{s}/quality?years=1 du back (main apres #500), "
        "application montee dans le processus, vrais EDGARService (contact SEC du poste) "
        "et YFinanceService ; data reduit a currency, entity_name, years[:1] ; "
        "lu le 2026-11-23 ; voir gen_quality_auditor_2026_11_23.py")}
    with TestClient(app) as client:
        for symbol in PANEL:
            r = client.get(f"/api/v1/ticker/{symbol}/quality", params={"years": 1})
            body = r.json()
            if r.status_code != 200:
                out[symbol] = {"_http_status": r.status_code, **body}
                continue
            data = body.get("data")
            if isinstance(data, dict):
                body["data"] = {k: data[k] for k in ("currency", "entity_name", "years") if k in data}
                body["data"]["years"] = (body["data"].get("years") or [])[:1]
                body["_data_trimmed_to"] = ["currency", "entity_name", "years[:1]"]
            out[symbol] = body
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=2)
    for k, b in out.items():
        if k.startswith("_"):
            continue
        if "_http_status" in b:
            print(k, b["_http_status"], b.get("error"))
            continue
        a = b.get("auditor")
        print(k, b.get("auditor_unavailable_reason"),
              None if a is None else (a["report"]["form"], a["cik_basis"],
                                      [(x["name"], x["firm_id"]) for x in a["auditors"]],
                                      a["icfr_auditor_attestation"],
                                      a["icfr_auditor_attestation_unavailable_reason"]))


if __name__ == "__main__":
    main(sys.argv[1])
