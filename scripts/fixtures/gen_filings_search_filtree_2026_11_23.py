"""Produit `scripts/fixtures/filings_search_filtree_2026_11_23.json` du front (R19-2).

Copie ici pour la tracabilite ; il ne tourne PAS depuis le front. Lance depuis
la racine de `finterminal-back` (`main` apres `#512`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

Les corps sortent de la VRAIE route `GET /api/v1/ticker/{s}/filings/search`,
application entiere montee dans le processus (`TestClient(app.main.app)`), vrai
`EDGARService` (contact SEC pose sur le poste, plein texte `efts.sec.gov`).
Rien n'est ecrit a la main. Seule la liste `hits.hits` des cas volumineux est
coupee aux premiers resultats (cle `_hits_trimmed_to`) : `total`, `filter` et
tous les autres champs restent ceux de la route.

Cas : fenetre de trois ans 2023-11-23 -> 2026-11-23 (comme R19-0).
"""

import json
import os
import sys

sys.path.insert(0, os.getcwd())

from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402

W = {"start": "2023-11-23", "end": "2026-11-23"}
KEEP = 8  # resultats gardes quand la page entiere serait trop lourde

CASES = {
    # item filtre ici, fenetre lue en entier : 5 sur 41 lus
    "EOG_8K_item_502": ("EOG", {"forms": "8-K", "items": "5.02", **W}),
    # deux pages lues, 7 sur 191
    "MSTR_8K_item_502": ("MSTR", {"forms": "8-K", "items": "5.02", **W}),
    # plusieurs items : « au moins un des deux »
    "MSTR_8K_items_502_202": ("MSTR", {"forms": "8-K", "items": "5.02,2.02", **W}),
    # borne par formulaire et dates, sans item : une page brute + bloc filter
    "MSTR_8K_sans_item": ("MSTR", {"forms": "8-K", **W}),
    "CRWD_10K_10Q": ("CRWD", {"forms": "10-K,10-Q", **W}),
    # fenetre complete, aucun resultat (jamais un « rien a signaler »)
    "CRWD_8K_item_999": ("CRWD", {"forms": "8-K", "items": "9.99", **W}),
    # plafond de pages atteint : la lecture est incomplete et le dit
    "JPM_424B2_item_502": ("JPM", {"forms": "424B2", "items": "5.02", **W}),
    # l'ancienne recherche : phrase seule, aucune cle `filter`
    "EOG_phrase_seule": ("EOG", {"q": "dividend"}),
    # refus avant tout appel a la SEC
    "EOG_item_sans_fenetre": ("EOG", {"items": "5.02"}),
    "EOG_sans_borne_ni_phrase": ("EOG", {}),
    # hors couverture
    "AIXA.DE_8K": ("AIXA.DE", {"forms": "8-K", **W}),
}


def main(out_path):
    out = {"_provenance": (
        "vraie route /api/v1/ticker/{s}/filings/search du back (main apres #512), "
        "application montee dans le processus, vrai EDGARService (contact SEC du poste, "
        "plein texte efts.sec.gov) ; hits.hits coupe aux 8 premiers quand la page est "
        "lourde ; lu le 2026-11-23 ; voir gen_filings_search_filtree_2026_11_23.py")}
    with TestClient(app) as client:
        for name, (symbol, params) in CASES.items():
            r = client.get(f"/api/v1/ticker/{symbol}/filings/search", params=params)
            body = r.json()
            entry = {"_http_status": r.status_code, "_params": params}
            if r.status_code == 200:
                data = body.get("data") or {}
                hits = (data.get("hits") or {}).get("hits")
                if isinstance(hits, list) and len(hits) > KEEP:
                    data["hits"]["hits"] = hits[:KEEP]
                    entry["_hits_trimmed_to"] = KEEP
                    entry["_hits_returned_by_route"] = len(hits)
                entry.update(body)
            else:
                entry.update(body)
            out[name] = entry
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=2)
    for k, b in out.items():
        if k.startswith("_"):
            continue
        d = b.get("data") or {}
        h = d.get("hits") or {}
        f = d.get("filter") or {}
        print(k, b["_http_status"], b.get("error"), h.get("total"),
              f.get("scanned"), f.get("pages_read"), f.get("complete"), f.get("incomplete_reason"))


if __name__ == "__main__":
    main(sys.argv[1])
