"""Produit `scripts/fixtures/earnings_documents_2026_12_05.json` du front (F63).

Copie ici pour la tracabilite ; il ne tourne PAS depuis le front. Lance depuis
la racine de `finterminal-back` :

    .venv/Scripts/python <ce fichier> <chemin du json>

Les corps sortent de la VRAIE route `GET /api/v1/ticker/{s}/earnings-documents`
avec le vrai `EDGARService` (contact SEC du poste), sans aucune base. Rien n'est
ecrit a la main.

Cas : TTAN (liste, communique du 2.02 du 03/12 sans rapport, MD&A du dernier
10-Q et du 10-K, illisibles comme en production), TMDX (liste et MD&A lu), EOG (liste, parties 1 et 2 d'un communique lourd), RIO (deposant
etranger), AIXA.DE (404). SIMULE, une modification : TTAN_unreadable (la lecture
du document rend `document_unreadable`).

Seul ajustement : chaque `text` est coupe a 1 500 caracteres, la longueur servie
gardee dans `_text_trimmed_from`.
"""

import json
import os
import sys
from datetime import datetime, timezone

os.environ["DATABASE_URL"] = ""
sys.path.insert(0, os.getcwd())

from fastapi import FastAPI  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from app import config  # noqa: E402
from app.cache import Cache  # noqa: E402
from app.db import database as db_module  # noqa: E402
from app.exceptions import OutOfCoverageError  # noqa: E402
from app.main import out_of_coverage_handler  # noqa: E402
from app.routes import ticker as route  # noqa: E402
from app.services import edgar as edgar_module  # noqa: E402
from app.services.edgar import EDGARService  # noqa: E402

TRIM = 1500
PENDING = "0001638826-26-000122"


def build_app():
    app = FastAPI()
    app.include_router(route.router)
    app.add_exception_handler(OutOfCoverageError, out_of_coverage_handler)
    edgar = EDGARService(user_agent=config.SEC_EDGAR_USER_AGENT, cache=Cache())
    app.dependency_overrides[route.get_services] = lambda: (None, edgar, None)
    return app


def body_of(client, symbol, query=""):
    for attempt in range(3):
        r = client.get(f"/api/v1/ticker/{symbol}/earnings-documents{query}")
        if r.status_code != 503:
            break
    body = r.json()
    if r.status_code != 200:
        return {"_http_status": r.status_code, **body}
    data = body.get("data") or {}
    if isinstance(data.get("text"), str) and len(data["text"]) > TRIM:
        data["_text_trimmed_from"] = len(data["text"])
        data["text"] = data["text"][:TRIM]
    return body


def read(accession, document, part=None):
    suffix = f"&part={part}" if part else ""
    return f"?accession={accession}&document={document}{suffix}"


def main(out_path):
    db_module.AsyncSessionLocal = None
    out = {"_provenance": (
        "corps de la vraie route /api/v1/ticker/{s}/earnings-documents (vrai EDGARService, aucune "
        "base), lu le " + datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
        + " ; textes coupes a 1500 caracteres ; TTAN_unreadable est simule ; voir "
        "gen_earnings_documents_2026_12_05.py")}
    with TestClient(build_app()) as client:
        for symbol in ["TTAN", "EOG", "TMDX", "RIO", "AIXA.DE"]:
            out[symbol] = body_of(client, symbol)
        reports = out["TTAN"]["data"]["reports"]
        out["TTAN_pending"] = body_of(client, "TTAN", read(PENDING, "release"))
        out["TTAN_mdna"] = body_of(client, "TTAN", read(reports[0]["accession_number"], "mdna"))
        out["TTAN_mdna_10k"] = body_of(client, "TTAN", read(reports[2]["accession_number"], "mdna"))
        out["TMDX_mdna"] = body_of(
            client, "TMDX", read(out["TMDX"]["data"]["reports"][0]["accession_number"], "mdna"))
        heavy = out["EOG"]["data"]["reports"][0]["accession_number"]
        out["EOG_release_1"] = body_of(client, "EOG", read(heavy, "release"))
        out["EOG_release_2"] = body_of(client, "EOG", read(heavy, "release", 2))
        edgar_module._fetch_earnings_document_sync = lambda *a: {
            "source_document": None, "text": None,
            "unavailable_reason": "document_unreadable", "error_class": "AttributeError"}
        out["TTAN_unreadable"] = body_of(client, "TTAN", read(reports[1]["accession_number"], "release"))
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=1)
    for key, body in out.items():
        if key.startswith("_"):
            continue
        data = body.get("data") or {}
        print(key, body.get("_http_status", body.get("source")), data.get("profile"),
              len(data.get("reports") or []), len(data.get("item_202_after_last_report") or []),
              len(data.get("other_item_202") or []), data.get("unavailable_reason"),
              data.get("part"), data.get("parts"), data.get("chars"))


if __name__ == "__main__":
    main(sys.argv[1])
