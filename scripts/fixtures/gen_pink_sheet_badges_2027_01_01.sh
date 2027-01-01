#!/bin/bash
# Produit scripts/fixtures/pink_sheet_badges_2027_01_01.json (badges Pink Sheet).
# Copie ici pour la tracabilite. Lance depuis finterminal-back apres `railway whoami` :
#   railway run -s finterminal-back -- bash get.sh "macro/commodities/pink-sheet" > cat.json
#   pour chaque paquet de 8 cles du catalogue (ordre servi) :
#   railway run -s finterminal-back -- bash get2.sh "<cles>" 61 > c<i>.json
#   railway run -s finterminal-back -- bash get2.sh rice_thai_5_pct 1200 > rice_max.json
# get.sh  : curl -s -H "X-FinTerminal-Key: $FINTERMINAL_API_KEY" "$BASE/api/v1/$1"
# get2.sh : curl -s -H "X-FinTerminal-Key: $FINTERMINAL_API_KEY" "$BASE/api/v1/macro/commodities/pink-sheet/series?keys=$1&months=$2"
# puis assemblage { _provenance, catalogue, chunks: [c0..c8], rice_max } sans modifier un champ.
