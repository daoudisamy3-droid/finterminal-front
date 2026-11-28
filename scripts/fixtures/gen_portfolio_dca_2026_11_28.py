"""Produit `scripts/fixtures/portfolio_dca_2026_11_28.json` du front (F32).

Copié ici pour la traçabilité ; il ne tourne PAS depuis le front. Lancé depuis
la racine de `finterminal-back` (`main` après `#658`, forme v2) :

    .venv/Scripts/python <ce fichier> <chemin du json>

Les VRAIES routes `GET /portfolio/dca` et `PUT /portfolio/dca/target`, montées
et appelées comme par `gen_portfolio_dca_2026_11_21.py` (dont ce fichier
reprend le registre d'EXEMPLE et le montage), avec en plus des retraits :

- avril, AVANT le premier versement : compté, sans ligne
  (`withdrawals_before_first_month`) ;
- juin : une paire de change (`FX_CONVERSION_*`), qui n'entre d'aucun côté ;
- juillet, mois sans versement : apport net négatif ;
- août : un retrait en dollars, converti au taux de son jour ;
- septembre : plus retiré que versé ;
- `dca_withdrawal_fx_unknown` : un retrait en dollar SANS taux (retiré et net
  `null`, versé et statut inchangés).
"""

import asyncio
import importlib.util
import json
import os
import sys
from datetime import date

sys.path.insert(0, os.getcwd())

_spec = importlib.util.spec_from_file_location(
    "gen_dca_base", os.path.join(os.path.dirname(os.path.abspath(__file__)), "gen_portfolio_dca_2026_11_21.py")
)
base = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(base)

# (date, type, montant natif, devise, taux vers EUR)
MOVES = [
    (date(2026, 4, 15), "WITHDRAWAL", 25.0, "EUR", 1.0),
    (date(2026, 6, 10), "FX_CONVERSION_OUT", 90.0, "EUR", 1.0),
    (date(2026, 6, 10), "FX_CONVERSION_IN", 104.0, "USD", 0.8650),
    (date(2026, 7, 10), "WITHDRAWAL", 40.0, "EUR", 1.0),
    (date(2026, 8, 20), "WITHDRAWAL", 20.0, "USD", 0.8660),
    (date(2026, 9, 5), "WITHDRAWAL", 200.0, "EUR", 1.0),
]
FX_UNKNOWN_OUT = [(date(2026, 10, 12), "WITHDRAWAL", 15.0, "USD", None)]


def rows(extra_deposits=(), extra_moves=()):
    out = base.dca_rows(extra_deposits)
    out += [base._tx(d, kind, "CASH", cur=cur, fx=fx, ncf=amount)
            for d, kind, amount, cur, fx in (*MOVES, *extra_moves)]
    return out


async def main(out_path):
    today = date.today().isoformat()
    out = {
        "_provenance": (
            "routes reelles get_dca et put_dca_target du back (forme v2, back #658), appelees par "
            f"HTTP sur une base SQLite d'exemple, le {today} ; voir gen_portfolio_dca_2026_11_28.py"
        ),
        "_today": today,
    }
    D = "/api/v1/portfolio/dca"
    T = f"{D}/target"
    call = base.call

    app, engine = await base.make_app(rows())
    out["dca_no_target"] = await call(app, "GET", D)
    out["put_ok"] = await call(app, "PUT", T, {"min_eur": 150, "max_eur": 300})
    out["dca_target"] = await call(app, "GET", D)
    out["put_min_zero"] = await call(app, "PUT", T, {"min_eur": 0, "max_eur": None})
    out["put_max_zero"] = await call(app, "PUT", T, {"min_eur": 150, "max_eur": 0})
    out["put_max_below_min"] = await call(app, "PUT", T, {"min_eur": 200, "max_eur": 100})
    out["put_missing_min"] = await call(app, "PUT", T, {"max_eur": 300})
    out["put_single_bound"] = await call(app, "PUT", T, {"min_eur": 150, "max_eur": None})
    out["dca_single_bound"] = await call(app, "GET", D)
    await engine.dispose()

    for key, built in (
        ("dca_fx_unknown", rows(extra_deposits=base.FX_UNKNOWN)),
        ("dca_withdrawal_fx_unknown", rows(extra_moves=FX_UNKNOWN_OUT)),
    ):
        app, engine = await base.make_app(built)
        await call(app, "PUT", T, {"min_eur": 150, "max_eur": 300})
        out[key] = await call(app, "GET", D)
        await engine.dispose()

    only_buys = [r for r in base.dca_rows() if r.transaction_type == "BUY"]
    app, engine = await base.make_app(only_buys)
    out["dca_no_deposit"] = await call(app, "GET", D)
    await engine.dispose()

    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=2, default=str)
    for k, v in out.items():
        if k.startswith("_"):
            continue
        b = v["body"]
        extra = ""
        if isinstance(b, dict) and "months" in b:
            extra = [(m["month"], m["deposited_eur"], m["withdrawn_eur"], m["net_eur"], m["status"]) for m in b["months"]]
        sys.stdout.write(f"{k} {v['_http_status']} {extra}\n")


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1]))
