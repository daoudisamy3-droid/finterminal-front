"""Produit `docs/phase0/routes-back-2026-11-20.json` du front (F0).

Copie ici pour la tracabilite ; il ne tourne PAS depuis le front. Lance depuis
la racine de `finterminal-back` :

    .venv/Scripts/python <ce fichier> <chemin du json>

La liste des routes est LUE SUR L'APPLICATION du back (`app.main.app.routes`,
celle que sert uvicorn), pas sur la documentation ni sur `/openapi.json` : une
route cachee du schema (`include_in_schema=False`) y figure, avec ce drapeau.
Le nombre d'outils MCP est lu par `list_tools()`, comme la doctrine du back
l'exige. Rien n'est ecrit a la main.

Limite nommee : l'application est montee SANS variables d'environnement (ni
base, ni cles). Une route montee seulement quand une variable est posee (le
connecteur OAuth, par exemple) n'apparait donc pas ; le json porte la liste
des routes non-API (`other_routes`) pour que l'ecart se voie.
"""

import asyncio
import json
import os
import subprocess
import sys

sys.path.insert(0, os.getcwd())

from fastapi.routing import APIRoute  # noqa: E402

from app.main import app  # noqa: E402
from app.mcp_server import build_server  # noqa: E402


def _git(*args):
    return subprocess.run(
        ["git", *args], capture_output=True, text=True, check=True
    ).stdout.strip()


def main(out_path):
    routes = []
    other = []
    for r in app.routes:
        if isinstance(r, APIRoute):
            for method in sorted(r.methods):
                routes.append(
                    {
                        "method": method,
                        "path": r.path,
                        "name": r.name,
                        "module": r.endpoint.__module__,
                        "include_in_schema": r.include_in_schema,
                    }
                )
        else:
            other.append({"type": type(r).__name__, "path": getattr(r, "path", None)})
    routes.sort(key=lambda x: (x["path"], x["method"]))
    tools = asyncio.run(build_server().list_tools())
    payload = {
        "_provenance": {
            "generator": "scripts/phase0/gen_routes_back_2026_11_20.py",
            "back_commit": _git("rev-parse", "HEAD"),
            "back_commit_date": _git("show", "-s", "--format=%cI", "HEAD"),
            "read_from": "app.main.app.routes (APIRoute), sans variables d'environnement",
        },
        "api_route_count": len({(x["path"], x["method"]) for x in routes}),
        "api_path_count": len({x["path"] for x in routes}),
        "mcp_tool_count": len(tools),
        "routes": routes,
        "other_routes": other,
    }
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(payload, fh, ensure_ascii=False, indent=2)
        fh.write("\n")
    sys.stdout.write(
        "routes API %d (chemins %d), outils MCP %d\n"
        % (payload["api_route_count"], payload["api_path_count"], len(tools))
    )


if __name__ == "__main__":
    main(sys.argv[1])
