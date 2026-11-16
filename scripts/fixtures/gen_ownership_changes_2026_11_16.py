"""Produit `scripts/fixtures/ownership_changes_2026_11_16.json` du front (R16-2).

Copié ici pour la traçabilité ; il ne tourne PAS depuis le front. Lancé depuis
la racine de `finterminal-back` (`main` apres `#298`) :

    .venv/Scripts/python <ce fichier> <chemin du json>

Les LIGNES de blocs sont celles que la PRODUCTION a servies au MCP le
2026-11-16 (`ticker_ownership_filings`, CVI et TTAN, apres le deploiement de
`#298`), recopiees dans `ROWS` (les seuls champs que la comparaison lit, plus
l'identite des lignes). `block_changes` est produit par le VRAI
`app.services.ownership.build_payload` ; pour TTAN le script verifie que la
comparaison recalculee est celle que la production a servie (statuts et deux
ecarts, ligne par ligne, en dur dans `PROD_TTAN`).

Cas DERIVES, nommes dans `_provenance` : CVI_NEUF (les neuf premieres lignes
de CVI, `window.full` faux), TTAN_SANS_CIK (TTAN dont l'identifiant de
Kayne Anderson est retire), TTAN_AMBIGU (TTAN avec un second depot le meme
jour que le precedent de Kayne Anderson), TTAN_AVANT_298 (TTAN sans la cle
`block_changes`, serveur d'avant #298).
"""

import copy
import json
import os
import sys

sys.path.insert(0, os.getcwd())

from app.services import ownership  # noqa: E402

K = ("filed_date", "form", "schedule", "is_amendment", "era", "holder", "holder_cik",
     "percent_of_class", "aggregate_shares", "accession_number", "degraded_reason")

# (date, form, schedule, amend, era, holder, cik, pct, shares, accession, degraded_reason)
S = "structured"
L = "legacy"
LEG = "legacy_unstructured"
PART = "partial_disclosure"
ICAHN = "ICAHN ENTERPRISES HOLDINGS L.P."
BR = "BlackRock, Inc."
CVI = [
    ("2026-11-06", "SCHEDULE 13D/A", "13D", True, S, ICAHN, "0001034563", 64.1, 71201875, "0001193125-26-451979", None),
    ("2026-11-03", "SCHEDULE 13D/A", "13D", True, S, ICAHN, "0001034563", 70.8, 71201875, "0001193125-26-445965", None),
    ("2026-02-24", "SCHEDULE 13D/A", "13D", True, S, ICAHN, "0001034563", 70.8, 71201875, "0001193125-26-067602", None),
    ("2025-07-16", "SCHEDULE 13G/A", "13G", True, S, BR, "0002012383", 4.9, 4885921, "0002052113-25-002490", None),
    ("2025-04-15", "SCHEDULE 13D/A", "13D", True, S, ICAHN, "0001034563", 69.8, 70125482, "0001104659-25-035216", None),
    ("2025-04-07", "SCHEDULE 13D/A", "13D", True, S, ICAHN, "0001034563", 68.7, 69107178, "0001104659-25-032748", None),
    ("2025-02-21", "SCHEDULE 13D/A", "13D", True, S, ICAHN, "0001034563", 67.2, 67570593, "0001104659-25-016227", None),
    ("2025-01-10", "SC 13D/A", "13D", True, L, ICAHN, "0001034563", None, None, "0001104659-25-002604", LEG),
    ("2025-01-07", "SC 13D/A", "13D", True, L, ICAHN, "0001034563", None, None, "0001104659-25-001464", LEG),
]
KAR = "Kayne Anderson Rudnick Investment Management, LLC"
VAN = "The Vanguard Group"
BAT = "Battery Ventures XI-A, L.P."
ICQ = "ICONIQ Strategic Partners II, L.P."
TPG = "TPG GP A, LLC"
ANG = "15 Angels II LLC"
MIL = "Millennium Management LLC"
TTAN = [
    ("2026-08-13", "SCHEDULE 13G/A", "13G", True, S, KAR, "0001021223", 4.5, 3751490, "0001398344-26-014366", None),
    ("2026-08-06", "SCHEDULE 13G", "13G", False, S, "FMR LLC", "0000315066", 6.1, 5082313, "0000315066-26-002152", None),
    ("2026-07-30", "SCHEDULE 13G", "13G", False, S, BR, "0002012383", 6.1, 5066220, "0002012383-26-003085", None),
    ("2026-07-21", "SCHEDULE 13G/A", "13G", True, S, MIL, "0001273087", 3.8, 3149920, "0001104659-26-085473", None),
    ("2026-05-26", "SCHEDULE 13G", "13G", False, S, MIL, "0001273087", 5.3, 4383747, "0001104659-26-066396", None),
    ("2026-05-14", "SCHEDULE 13G", "13G", False, S, KAR, "0001021223", 5.9, 4869169, "0001398344-26-009182", None),
    ("2026-03-27", "SCHEDULE 13G/A", "13G", True, S, VAN, "0000102909", None, None, "0000102909-26-002221", PART),
    ("2026-02-17", "SCHEDULE 13G/A", "13G", True, S, BAT, "0001665603", 1.5, 1193731, "0001665603-26-000004", None),
    ("2026-02-17", "SCHEDULE 13G/A", "13G", True, S, ANG, "0001713257", 0.2, 137974, "0001193125-26-054859", None),
    ("2025-11-14", "SCHEDULE 13G/A", "13G", True, S, BAT, "0001665603", 1.9, 1490355, "0001665603-25-000005", None),
    ("2025-11-14", "SCHEDULE 13G/A", "13G", True, S, ICQ, "0001619710", 4.5, 3603256, "0001193125-25-282841", None),
    ("2025-10-30", "SCHEDULE 13G", "13G", False, S, VAN, "0000102909", 5.55, 4429930, "0000102909-25-000201", None),
    ("2025-08-14", "SCHEDULE 13G/A", "13G", True, S, TPG, "0001903793", None, None, "0001999371-25-011368", PART),
    ("2025-08-14", "SCHEDULE 13G/A", "13G", True, S, ICQ, "0001619710", 5.9, 4529942, "0000950170-25-108437", None),
    ("2025-02-14", "SCHEDULE 13G", "13G", False, S, BAT, "0001665603", 2.3, 1786980, "0001415889-25-004188", None),
    ("2025-02-14", "SCHEDULE 13G", "13G", False, S, ANG, "0001713257", 0.3, 214268, "0000950170-25-021436", None),
    ("2025-02-14", "SCHEDULE 13G", "13G", False, S, ICQ, "0001619710", 6.7, 5097608, "0000950170-25-021023", None),
    ("2025-02-13", "SCHEDULE 13G", "13G", False, S, TPG, "0001903793", 6.7, 5107469, "0001839882-25-008992", None),
    ("2025-02-13", "SCHEDULE 13G", "13G", False, S, "Ara Mahdessian", "0001908788", 8.6, 7166048, "0000950170-25-020053", None),
    ("2025-02-13", "SCHEDULE 13G", "13G", False, S, "Vahe Kuzoyan", "0001908757", 9.8, 8282107, "0000950170-25-019921", None),
]

# Ce que la production a servi pour TTAN : (statut, delta_shares, delta_percent_points).
PROD_TTAN = {
    "0001398344-26-014366": ("compared", -1117679, -1.4),
    "0000315066-26-002152": ("no_previous_in_window", None, None),
    "0002012383-26-003085": ("no_previous_in_window", None, None),
    "0001104659-26-085473": ("compared", -1233827, -1.5),
    "0001104659-26-066396": ("no_previous_in_window", None, None),
    "0001398344-26-009182": ("no_previous_in_window", None, None),
    "0000102909-26-002221": ("row_unreadable", None, None),
    "0001665603-26-000004": ("compared", -296624, -0.4),
    "0001193125-26-054859": ("compared", -76294, -0.1),
    "0001665603-25-000005": ("compared", -296625, -0.4),
    "0001193125-25-282841": ("compared", -926686, -1.4),
    "0000102909-25-000201": ("no_previous_in_window", None, None),
    "0001999371-25-011368": ("row_unreadable", None, None),
    "0000950170-25-108437": ("compared", -567666, -0.8),
    "0001415889-25-004188": ("no_previous_in_window", None, None),
    "0000950170-25-021436": ("no_previous_in_window", None, None),
    "0000950170-25-021023": ("no_previous_in_window", None, None),
    "0001839882-25-008992": ("no_previous_in_window", None, None),
    "0000950170-25-020053": ("no_previous_in_window", None, None),
    "0000950170-25-019921": ("no_previous_in_window", None, None),
}


def rows(table):
    out = []
    for t in table:
        r = dict(zip(K, t))
        r["intent"] = "active" if r["schedule"] == "13D" else "passive"
        r["degraded"] = r["degraded_reason"] is not None
        r["edgar_url"] = None
        out.append(r)
    return out


def payload(blocks):
    counts = {"blocks_returned": len(blocks), "blocks_available": len(blocks), "planned_sales_returned": 0,
              "planned_sales_available": 0, "parse_failed": 0, "parse_skipped_budget": 0}
    body = ownership.build_payload(blocks, [], counts)
    return {"source": "edgar", "data": body}


def main(out_path):
    out = {"_provenance": (
        "lignes de blocs servies par la PRODUCTION au MCP le 2026-11-16 (CVI, TTAN, apres #298), recopiees "
        "dans gen_ownership_changes_2026_11_16.py ; `block_changes` produit par le vrai build_payload du back "
        "(main apres #298) ; planned_sales vide (hors sujet) ; CVI_NEUF : les 9 premieres lignes de CVI "
        "(window.full faux) ; TTAN_SANS_CIK, TTAN_AMBIGU : TTAN DERIVE par une modification nommee ; "
        "TTAN_AVANT_298 : TTAN sans la cle block_changes (serveur d'avant #298)")}
    out["CVI_NEUF"] = payload(rows(CVI))
    ttan = payload(rows(TTAN))
    got = {r["accession_number"]: (r["status"], r["delta_shares"], r["delta_percent_points"])
           for r in ttan["data"]["block_changes"]["rows"]}
    assert got == PROD_TTAN, "le vrai module ne rend pas ce que la production a servi"
    assert ttan["data"]["block_changes"]["window"] == {"rows": 20, "full": True}
    out["TTAN"] = ttan

    sans_cik = rows(TTAN)
    sans_cik[0]["holder_cik"] = None
    out["TTAN_SANS_CIK"] = payload(sans_cik)

    ambigu = rows(TTAN)
    double = copy.deepcopy(ambigu[5])  # le precedent de Kayne Anderson, le 2026-05-14
    double["accession_number"] = "0000000000-26-000001"
    double["percent_of_class"], double["aggregate_shares"] = 5.8, 4800000
    ambigu.insert(6, double)
    out["TTAN_AMBIGU"] = payload(ambigu)

    avant = copy.deepcopy(ttan)
    del avant["data"]["block_changes"]
    out["TTAN_AVANT_298"] = avant

    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=2)
    for k, v in out.items():
        if k.startswith("_"):
            continue
        bc = v["data"].get("block_changes")
        print(k, None if bc is None else (bc["window"], [r["status"] for r in bc["rows"]].count("compared")))


if __name__ == "__main__":
    main(sys.argv[1])
