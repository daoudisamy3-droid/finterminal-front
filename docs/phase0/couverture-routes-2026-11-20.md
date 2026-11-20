# F0 — couverture exacte des routes du back par le front (2026-11-20)

Remplace la mesure du 2026-11-15, faite par **recherche de chaîne** sur
`b160dad` et `c331e78`. Rien n'en est repris : les deux bases ont bougé, et la
méthode change.

## Rejouer

```bash
# 1. dans finterminal-back (racine), la liste LUE SUR L'APPLICATION
.venv/Scripts/python <front>/scripts/phase0/gen_routes_back_2026_11_20.py \
  <front>/docs/phase0/routes-back-2026-11-20.json
# 2. dans finterminal-front
node scripts/measure-route-coverage.mjs \
  --routes docs/phase0/routes-back-2026-11-20.json \
  --out docs/phase0/couverture-routes-2026-11-20.json
```

Sortie `0` : mesure rendue. Sortie `1` : une URL du front n'apparie aucune
route du back, une famille de la fiche n'est pas résolue, un appel réseau est
construit hors de `src/lib/api.js`, un import de `api.js` n'est pas nominatif,
ou un symbole importé est introuvable — cinq cas où le chiffre serait faux.
Rendu le 2026-11-20 : **sortie 0, aucun échec**.

## Les deux bases

| | base | relevé |
|---|---|---|
| back | `f45f841` (= `main` `7353e12` + la file, `app/` identique) | **130 routes `/api/*`** sur 126 chemins (122 `GET`, 4 `POST`, 2 `PUT`, 2 `DELETE` ; 134 avec les quatre hors API), **116 outils MCP** par `list_tools()` |
| front | `fc1408e` (`main`, F14) | 443 fichiers de `src/` parsés, **24 éléments `<Route>`** dans `main.jsx` : 23 pages à composant + 1 redirection d'index (la ligne F16 disait « vingt-cinq routes de page » : c'était un compte de texte) |

Hors API, le back sert aussi `GET /`, `GET /health` et `GET`/`POST
/authorize/consent` (cachées du schéma), plus `/openapi.json`, `/docs`,
`/redoc` et `/mcp`. **Limite nommée** : l'application est montée sans variable
d'environnement ; une route qui ne se monte qu'avec une variable posée
n'apparaîtrait pas.

## Méthode — ce qui change par rapport à une recherche de chaîne

1. **Côté back**, `app.main.app.routes` : la table que sert uvicorn, pas la
   documentation. Une route cachée du schéma y figure, drapeau compris.
2. **Côté front**, chaque fichier est parsé (`@babel/parser`, déjà chargé par
   `@vitejs/plugin-react`). `src/lib/api.js` est le seul fichier qui construit
   une URL — vérifié par le script, qui échoue sinon. Pour chacune de ses 80
   fonctions exportées, le premier argument de `apiClient.<méthode>(…)` est
   résolu : `${TICKER_FAMILIES.X}` par sa valeur, `family` de
   `fetchTickerData` **à chaque appel** (42 appels, tous résolus).
3. **Une page atteint une route** quand la déclaration qui appelle la fonction
   de `api.js` (le hook) est atteinte depuis le composant de la page, **par
   symbole et non par fichier** : au premier passage, la fermeture par fichier
   attribuait à chacune des 23 pages les huit routes des secteurs, parce que la
   barre du haut importe `useSymbolSearch` d'un module qui exporte d'autres
   hooks. Un onglet de la fiche hérite de ce qu'atteint `TickerPage`.
4. **Rapprochement** segment par segment, méthode comprise ; un segment
   variable du front n'apparie qu'un paramètre `{…}` du back. Chaque URL
   apparie **exactement une** route.

« Atteinte » veut dire **atteignable** depuis la page, pas tirée au premier
affichage : un sous-onglet ou un bloc monté à la demande compte.

## Résultat

| | routes `/api/*` |
|---|---|
| atteintes par au moins une page | **114** |
| appelées, mais par aucun symbole atteint d'une page | 0 |
| connues de `api.js` mais jamais appelées | 0 |
| **absentes du front** | **16** |

Aucune URL du front ne vise une route qui n'existe pas. Aucune fonction de
`api.js` n'est morte. Une seule famille de `TICKER_FAMILIES` n'est appelée
nulle part : `cost-of-capital`, et c'est voulu (ci-dessous).

**100 routes ne sont atteintes que par une seule page.** Les partagées :
`/search` (les 23 pages, barre du haut), `/ticker/{s}/profile`, `/quote` et
`/ratios` (en-tête de la fiche, 13), `/portfolio/summary` et
`/ticker/{s}/dividends-splits` (3), puis huit routes à 2 pages.

| page | routes atteintes |
|---|---|
| `/portfolio` | 23 |
| `/macro` | 18 |
| `/markets` | 17 |
| `/ticker/:symbol/overview` | 13 |
| `/ticker/:symbol/analysts` | 12 |
| `/ticker/:symbol/valuation` | 11 |
| `/ticker/:symbol/risk`, `/smart-money` | 9 |
| `/ticker/:symbol/news` | 8 |
| `/fonds`, `/ticker/:symbol/fundamentals` | 7 |
| `/screener`, `/ticker/:symbol/prices`, `/calendar` | 6 |
| `/ticker/:symbol/quality`, `/governance`, `/halal` | 5 |
| `/news`, `/exclusions`, `/ticker/:symbol` (coquille) | 4 |
| `/`, `/outils` | 2 |
| `/monde` | 1 |

Les onglets de la fiche incluent les 4 routes de leur coquille.

## Les 16 routes absentes, rangées par cause

**Écartées dans le code, avec la raison écrite** (2) :

- `GET /ticker/{symbol}/cost-of-capital` — `/dcf` en embarque le payload
  complet ; deux appels pourraient afficher un WACC et une valeur par action
  calculés sur deux cours (`api.js`, commentaire de `COST_OF_CAPITAL`).
- `GET /macro/portwatch/ports/{port_id}` — aucune liste de ports n'est servie
  pour en choisir un (`api.js`, au-dessus de `fetchMacroChokepoints`).

**Nommées dans la ligne F2 de la file** (« porter le lot 2 du labo »),
d'après le seul libellé de la file, le labo n'étant pas lu ici (7) :

- `GET /portfolio/dca`, `PUT /portfolio/dca/target` — « DCA » ;
- `GET /macro/us/series/{series_key}`, `GET /macro/eu/series/{series_key}` —
  « séries FRED et BCE » ;
- `GET /portfolio/fx/eurusd` — « EUR/USD » ;
- `POST /portfolio/import` — « import Excel » (l'import en remplacement efface
  l'historique : jamais envoyé pour de vrai) ;
- `GET /ticker/{symbol}/calendar-dates` — « dates clés ».

`GET /api/v1/health` correspond peut-être au « voyant de fraîcheur » de la même
ligne : non vérifié, rangé plus bas.

**Sans écran ni décision connue** (7) :

- `GET /api/v1/health`
- `GET /portfolio/dividends/calendar`
- `GET /portfolio/transactions/{tx_id}` (le front lit la liste entière),
  `POST /portfolio/transactions/bulk`
- `GET /ticker/{symbol}/all`
- `GET /ticker/{symbol}/comment-letters`
- `GET /ticker/{symbol}/equity-valuation`

Plusieurs de ces routes sont servies au MCP (`portfolio_dca`,
`portfolio_dividends_calendar`, `portfolio_fx_eurusd`, `macro_us_series`,
`macro_eu_series`, `macro_port_traffic`, `ticker_calendar_dates`,
`ticker_comment_letters`, `ticker_equity_valuation`) : lisibles en
conversation, pas à l'écran.

## Ce que ça ne mesure pas

- **Le premier affichage.** Atteindre n'est pas tirer : une page qui monte un
  bloc à la demande ou au défilement compte la route dès qu'elle est
  atteignable. Le coût réseau d'une page se mesure dans un navigateur.
- **Les paramètres.** `/macro/us/extended?groups=…` compte pour une route,
  quel que soit le nombre de groupes demandés.
- **Le labo.** Le code des lots 1 à 3 n'est pas dans ce dépôt ; ce qu'il
  brancherait n'est pas compté.
- **Les routes montées sur variable d'environnement** côté back (voir plus
  haut).

## Fichiers

- `docs/phase0/routes-back-2026-11-20.json` — le gel du back, avec sa
  provenance (commit, date) ;
- `docs/phase0/couverture-routes-2026-11-20.json` — le résultat complet, route
  par route : statut, fonctions de `api.js`, pages, sites d'appel ;
- `scripts/phase0/gen_routes_back_2026_11_20.py` — copie du générateur, lancé
  dans le back ;
- `scripts/measure-route-coverage.mjs` — la mesure.
