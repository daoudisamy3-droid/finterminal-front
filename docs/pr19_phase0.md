# PR 19 front — Phase 0

Courbe de valeur, benchmark superposé, en-tête XIRR / delta sur la page
Portefeuille. Relevé du 2026-08-23. **Aucun code écrit.**

---

## 0. Résumé exécutif — deux points bloquants avant la maquette

1. **`/portfolio/benchmark` ne sert AUCUNE série temporelle.** Il sert un
   couple de scalaires terminaux (`final_value_eur`, `units`,
   `first_price_native`, `last_price_native`). L'item 1 du briefing — « la
   courbe benchmark superposée » — **n'est pas réalisable sans calcul
   financier au front**, ce que la règle interdit. Trois issues sont
   proposées au § 6. **Arbitrage requis.**
2. **Le front local ne peut plus joindre le back.** `.env` porte
   `VITE_API_KEY=` vide, et le back répond désormais `401` sur les trois
   endpoints. `npm run dev` étant la seule méthode de vérification du repo,
   la PR n'est pas vérifiable tant que la clé n'est pas posée. **Action
   Daoudi.**

Le reste (items 2 à 5) est entièrement adossé à des champs réellement
servis, vérifiés ci-dessous.

---

## 1. Accès aux payloads — ce qui a été fait

`curl` direct sur `https://finterminal-back-production.up.railway.app` :

```
GET /api/v1/portfolio/summary    → 401  (112 o)
GET /api/v1/portfolio/history    → 401  (112 o)
GET /api/v1/portfolio/benchmark  → 401  (112 o)

{"error":"unauthorized","detail":"En-tête X-FinTerminal-Key absent ou invalide.
 Cette API n'est pas publique."}
```

La clé **n'est pas** dans l'env du front : `.env` ne contient que
`VITE_API_BASE_URL`. `.env.example` documente `VITE_API_KEY` et son
commentaire est maintenant périmé — il annonce « Absente : le back la
journalise comme "absente" et sert quand même », or l'étape 3 du chantier
est faite et le back exige la clé.

Les trois payloads réels ont donc été obtenus par le **pont MCP
FinTerminal authentifié**, qui parle au même back de production. Tous les
champs cités dans ce rapport sont des champs observés, aucun n'est
supposé.

**À faire avant tout code :** poser `VITE_API_KEY` dans `.env` local, et
corriger le commentaire de `.env.example`.

---

## 2. Inventaire des payloads réels

### 2.1 `/portfolio/history` — shape v1

Enveloppe : **objet métier nu**, pas de `{source, data}`. `fetchTickerData`
et `unwrapTickerData` ne s'appliquent pas.

| Champ | Valeur observée | Usage PR 19 |
|---|---|---|
| `base_currency` | `"EUR"` | échelle de l'axe |
| `shape_version` | `"v1"` | — |
| `calendar_rule` | `"union"` | pied de courbe |
| `stale_price_policy` | `"carry_forward"` | pied de courbe |
| `max_carry_forward_days` | `10` | pied de courbe |
| `price_series` | `"close_split_adjusted_only"` | pied de courbe |
| `fx_source` | `"yfinance"` | pied de courbe |
| `fx_rule` | `"backward_lookup"` | pied de courbe |
| `fx_max_staleness_days` | `0` | pied de courbe — **`0` ≠ `null`** |
| `note` | phrase longue | **rendue verbatim** |
| `points[]` | **123** | la courbe |
| `unavailable_reason` | `null` | 5ᵉ état |
| `from` / `to` | `2026-03-03` / `2026-08-21` | titre |
| `sessions` | `123` | titre |
| `complete_points` | `123` | pied |
| `carried_forward_points` | `5` | item 4 |
| `tickers` | 7 (`AIXA CRWD EOG NVO RIO TMDX VOXR`) | pied |
| `tickers_priced` | 7 — identiques | pied si divergence |
| `silent_sources` | `[]` | pied si non vide |
| `period_requested` | `"6mo"` | pied |

Shape d'un point :

```json
{"date":"2026-05-25","value_eur":175.44403070449025,"lines_held":4,
 "lines_priced":4,"stale_lines":["EOG","RIO","VOXR"],
 "unpriced_lines":[],"complete":true}
```

**Aucun champ `carried_forward` par point.** Le seul signal par point est
`stale_lines.length > 0`. Vérifié : exactement 5 points portent des
`stale_lines`, ce qui égale `carried_forward_points: 5`.

| Date | `stale_lines` |
|---|---|
| 2026-04-06 | `AIXA` |
| 2026-05-01 | `AIXA` |
| 2026-05-25 | `EOG`, `RIO`, `VOXR` |
| 2026-06-19 | `EOG`, `RIO`, `VOXR` |
| 2026-07-03 | `EOG`, `RIO`, `VOXR` |

> **Conséquence pour l'item 4 : « carried_forward » et « stale_lines » ne
> sont pas deux signaux, c'en est un seul.** `carried_forward_points` est
> le compte agrégé, `stale_lines` la ventilation par point. Le marqueur
> discret se pose sur `stale_lines.length > 0`, le compte s'affiche depuis
> `carried_forward_points`. Le front ne recompte rien.

**Non exercé sur ce portefeuille** — à coder quand même :
`complete: false`, `unpriced_lines` non vide, `unavailable_reason` non nul
(le back rend `200` + `points: []`, jamais 404/503),
`fx_max_staleness_days: null` (portefeuille intégralement en euros).

### 2.2 `/portfolio/benchmark` — shape v2

| Champ | Valeur observée |
|---|---|
| `shape_version` | `"v2"` |
| `base_currency` | `"EUR"` |
| `method` | `"same_cash_flows_same_dates"` |
| `price_series` | `"close_total_return"` |
| `benchmark_symbol` | `"ISDW.L"` |
| `benchmark_currency` | `"USD"` |
| `benchmark_name` | `"iShares MSCI World Islamic UCITS ETF USD"` |
| `valuation_date` | `"2026-08-21"` |
| `cash_flows` | `21` |
| `annualized` | `true` |
| `xirr_window_days` | `171` |
| `horizon_warning` | `true` |
| `horizon_warning_below_days` | `365` |
| `amounts_without_net_cash_flow` | `4` |
| `portfolio.xirr` | `0.4770327117617491` |
| `portfolio.xirr_unavailable_reason` | `null` |
| `portfolio.final_value_eur` | `217.21106417798978` |
| `portfolio.xirr_window_days` | `171` |
| `portfolio.first_cash_flow` | `"2026-03-03"` |
| `benchmark.xirr` | `0.3857222681969922` |
| `benchmark.xirr_unavailable_reason` | `null` |
| `benchmark.final_value_eur` | `212.43565234301056` |
| `benchmark.units` | `3.5788450095724316` |
| `benchmark.first_price_native` | `59.021053314208984` |
| `benchmark.last_price_native` | `69.31999969482422` |
| `delta_annualized_pt` | `9.131044356475693` |
| `delta_value_eur` | `4.775411834979224` |
| `caveats[]` | **4 entrées** (pas 3) |
| `benchmark_rationale` | phrase longue |

**Il n'y a pas de tableau de points.** `units` est le compte **final**
d'unités ; sur une simulation DCA il croît à chaque versement, donc une
courbe ne s'en déduit pas. `first_price_native` / `last_price_native` sont
deux bornes.

**Note sur `benchmark.xirr_window_days` : le champ n'existe pas.** La
fenêtre du XIRR benchmark est la fenêtre de premier niveau (`171`). Le
briefing dit « `xirr_window_days` aux deux niveaux » — les deux niveaux
observés sont *racine* et *portfolio*, pas *portfolio* et *benchmark*.
Afficher « 171 j » sous le taux benchmark doit donc lire la racine, pas
inventer un champ.

**Les caveats sont QUATRE, dont trois asymétries.** Servis verbatim :

1. « Le benchmark ne paie AUCUN frais de courtage ; le portefeuille en a
   payé 11,99 € sur 327,94 € achetés bruts (3,66 %). Un DCA réel sur ETF
   paierait les siens. »
2. « Les distributions du benchmark sont réinvesties BRUTES ; celles du
   portefeuille sont encaissées NETTES de retenue à la source. »
3. « La simulation suppose que les mêmes montants auraient été versés aux
   mêmes dates sur un autre support. C'est une hypothèse, pas une mesure. »
4. « Le taux est ANNUALISÉ : sur une fenêtre courte, l'annualisation
   amplifie des deux côtés. À lire avec `xirr_window_days`. »

Le 4ᵉ n'est pas une asymétrie mais un avertissement d'horizon — il double
`horizon_warning`. Le bloc dépliable les rend tous les quatre ; l'item 3
du briefing (« y compris les trois asymétries ») est satisfait par les
trois premiers.

### 2.3 `/portfolio/summary` — shape v9, champs pertinents PR 19

```
totals.xirr                              0.4770327117617491
totals.xirr_unavailable_reason           null
totals.xirr_window_days                  171
totals.xirr_first_cash_flow              "2026-03-03"
totals.xirr_cash_flows                   22      ← 22, pas 21 (cf. § 5.4)
totals.xirr_valuation_date               "2026-08-21"
totals.xirr_day_count                    "ACT/365F"
totals.xirr_annualized                   true
totals.xirr_horizon_warning              true
totals.xirr_horizon_warning_below_days   365
totals.xirr_amounts_without_net_cash_flow 4
totals.xirr_annualisation_caveat         phrase longue → verbatim
totals.current_value_eur                 217.21106417798978
totals.cash_eur                          null
totals.cash_unavailable_reason           "unrepresentable_movements"
totals.cash_diagnostics                  { … } (cf. § 5.5)
```

> **Correction — les trois champs `cash_*` sont dans `totals`, pas à la
> racine.** Ce relevé les listait sans préfixe, et l'erreur a traversé jusqu'au
> code : `PortfolioPage` les déstructurait depuis `data`, `CashLine` recevait
> trois `undefined`, et la ligne affichait « non représentable » sans sa raison
> ni son diagnostic — une absence qui cesse d'être nommée, c'est-à-dire
> exactement ce que l'item 5 interdit. Rien ne levait : trois `undefined`
> traversent en silence.
>
> Le défaut a survécu à la première vérification parce qu'elle passait par un
> mock **écrit depuis ce relevé** : il servait les champs à la racine, donc il
> se validait lui-même. Le back réel l'a montré au premier appel. Les clés
> racine servies sont exactement `base_currency`, `shape_version`,
> `fx_rate_eurusd`, `fx_source`, `fx_as_of`, `pricing`, `open_positions`,
> `closed_positions`, `totals` — et rien d'autre.
>
> `npm run check:series` porte désormais un cas qui échoue si les trois champs
> sont relus à la racine.

**Nommage : le même fait porte deux noms selon l'endpoint.**

| Fait | `/summary` | `/benchmark` |
|---|---|---|
| avertissement horizon | `totals.xirr_horizon_warning` | `horizon_warning` |
| seuil | `totals.xirr_horizon_warning_below_days` | `horizon_warning_below_days` |
| flux sans contrepartie | `totals.xirr_amounts_without_net_cash_flow` | `amounts_without_net_cash_flow` |
| date de valorisation | `totals.xirr_valuation_date` | `valuation_date` |

Les valeurs coïncident aujourd'hui. Le composant d'en-tête ne doit pas
supposer qu'elles coïncideront : **une seule source par chiffre affiché**,
nommée explicitement dans le code.

---

## 3. Inventaire du front existant

### 3.1 Page portefeuille — état actuel

`src/pages/PortfolioPage.jsx` (454 lignes) rend, dans l'ordre :

1. En-tête : `<h1>` + ligne taux EUR/USD (`fx_rate_eurusd`, `fxSourceLabel`,
   `formatRelativeTime(fx_as_of)`) + `pricing.note` verbatim
2. Bouton / formulaire de saisie (`TransactionForm`, ancre `#nouvelle`)
3. Grille KPI 4 colonnes : Valeur actuelle · Investi · P&L total ·
   carte « Détail du P&L » (4 `MetricRow`)
4. `SectionHeader` « Positions ouvertes » + `DataTable` 12 colonnes
   (+ note conditionnelle `totals.unpriced_lines > 0`)
5. `<RiskSection/>` — hook autonome
6. `<TransactionsTable/>` — hook autonome
7. Positions clôturées

Un seul hook au niveau page : `usePortfolioSummary()`, quatre états
(`isLoading` → `isError || !data` → contenu ; pas de branche `unavailable`,
`/summary` n'en sert pas).

### 3.2 Composants `src/components/portfolio/`

| Fichier | Rôle |
|---|---|
| `RiskSection.jsx` | section autonome, 4 états, notes verbatim |
| `RiskVolatilityBanner.jsx` | 3 volatilités |
| `CorrelationMatrix.jsx` | matrice |
| `GarchVolatilityTable.jsx` | GARCH par ligne |
| `TransactionForm.jsx` | saisie |
| `TransactionsTable.jsx` | table brute |
| `SymbolAutocomplete.jsx` | recherche |
| `labels.js` | `MARKET_STATES`, `FX_SOURCES`, `BASE_CURRENCIES`, `PRICE_SOURCES`, `TRANSACTION_TYPES` |
| `riskLabels.js` | vocabulaire risque |

**Aucune référence existante à `history` ou `benchmark`** (`grep` sur
`src/` : zéro résultat). Table rase.

### 3.3 Bibliothèque de graphe — rien de nouveau à introduire

`package.json` : `recharts ^2.13.0` et `lightweight-charts ^4.2.0`, déjà
installées.

- **`lightweight-charts`** — uniquement les chandeliers/prix
  (`PricesChart.jsx`, `PriceChart.jsx`), avec la contrainte des deux
  `useEffect` séparés documentée dans CLAUDE.md.
- **`recharts`** — toutes les séries « métier » : fondamentaux,
  gouvernance, et surtout **`smart-money/ShortInterestChart.jsx`**, qui est
  le patron le plus proche de ce qu'il faut ici : série temporelle,
  `ResponsiveContainer` + `LineChart`, `COLORS` hex local, axe `X` sur une
  date avec `tickFormatter={formatDateShort}`, `YAxis domain={['auto','auto']}`,
  tooltip maison en tokens Tailwind, `connectNulls` laissé à `false`,
  `dot` conditionnel via un composant `IsolatedDot`.

> **Recommandation : `recharts`, en calquant `ShortInterestChart`.
> Aucune bibliothèque nouvelle.** 123 points, un axe EUR, un marqueur
> discret sur 5 points et un tooltip — c'est exactement sa forme. Le point
> par point conditionnel de `IsolatedDot` se transpose directement au
> marqueur « point reporté » de l'item 4.

### 3.4 Primitives réutilisables

`src/components/ui/index.js` : `KPICard`, `TrendBadge`, `PriceDisplay`,
`DataTable`, `MetricRow`, `SectionHeader`, `TimeframeToggle`, `EmptyState`,
`LoadingSkeleton`, `DataUnavailable`, **`ExpandableCalc`**.

`ExpandableCalc` est le dépliable maison (`terms` / `formula` / `result`).
Il est taillé pour un calcul, pas pour une liste de phrases : les caveats
du benchmark demandent un dépliable de **texte**. Deux options au § 6.4.

Formatters (`src/utils/format.js`) : `formatNumber`, `formatCurrency`,
`formatLargeNumber`, `formatPercent({alreadyPercent, decimals, withSign})`.
Tous rendent `'—'` sur `null`/`undefined`/`NaN`.
Dates (`src/utils/date.js`) : `formatDateShort` (`dd/MM/yyyy`),
`formatDateLong`, `formatRelativeTime`.

---

## 4. Maquette de l'en-tête — texte

Insertion proposée **entre le bloc titre et le bouton de saisie**, en une
section « Performance » autonome (son propre hook, ses propres états — une
panne de `/benchmark` ne doit pas emporter la page, même règle que
`RiskSection`).

```
 Portefeuille
 Devise de base : EUR · Taux EUR/USD : 1,1678 (spot yfinance) · relevé il y a 2 jours
 Prix de marché à l'instant de l'appel (60 s de cache), horodaté ligne par ligne […]
                                                                    ← existant, inchangé

┌────────────────────────────────────────────────────────────────────────────────┐
│ PERFORMANCE ANNUALISÉE                            valorisé au 21/08/2026       │
│                                                                                │
│ ⚠  Fenêtre de 171 jours, sous le seuil de 365 : l'annualisation extrapole et   │
│    amplifie des deux côtés. Ces trois taux ne se lisent jamais seuls.          │
│                                                                                │
│  ┌───────────────────────┐ ┌───────────────────────┐ ┌───────────────────────┐ │
│  │ PORTEFEUILLE          │ │ BENCHMARK · ISDW.L    │ │ ÉCART                 │ │
│  │                       │ │                       │ │                       │ │
│  │      47,70 %          │ │      38,57 %          │ │     +9,13 pt          │ │
│  │                       │ │                       │ │                       │ │
│  │ ⟨171 j⟩ annualisé     │ │ ⟨171 j⟩ annualisé     │ │ +4,78 € en valeur     │ │
│  │ 22 flux dep. 03/03    │ │ iShares MSCI World    │ │ portefeuille devant   │ │
│  │ ACT/365F              │ │ Islamic UCITS · USD   │ │                       │ │
│  └───────────────────────┘ └───────────────────────┘ └───────────────────────┘ │
│                                                                                │
│  Taux ANNUALISÉ à partir d'une fenêtre de 171 jours : l'annualisation          │
│  extrapole et amplifie d'autant plus que la fenêtre est courte. À lire avec    │
│  `xirr_window_days`, jamais seul. Les versements (DEPOSIT) sont exclus des     │
│  flux : un versement sur le compte n'est pas un placement.       ← verbatim    │
│                                                                                │
│  ▸ Ce que la comparaison ne dit pas (4 réserves)                               │
└────────────────────────────────────────────────────────────────────────────────┘
```

Déplié :

```
│  ▾ Ce que la comparaison ne dit pas (4 réserves)                               │
│    Méthode : mêmes montants, mêmes dates (same_cash_flows_same_dates)          │
│    Série de prix : cours de clôture, rendement total (close_total_return)      │
│    21 flux simulés · 4 montants sans flux net de contrepartie                  │
│                                                                                │
│    1. Le benchmark ne paie AUCUN frais de courtage ; le portefeuille en a      │
│       payé 11,99 € sur 327,94 € achetés bruts (3,66 %). Un DCA réel sur ETF    │
│       paierait les siens.                                                      │
│    2. Les distributions du benchmark sont réinvesties BRUTES ; celles du       │
│       portefeuille sont encaissées NETTES de retenue à la source.              │
│    3. La simulation suppose que les mêmes montants auraient été versés aux     │
│       mêmes dates sur un autre support. C'est une hypothèse, pas une mesure.   │
│    4. Le taux est ANNUALISÉ : sur une fenêtre courte, l'annualisation          │
│       amplifie des deux côtés. À lire avec `xirr_window_days`.                 │
│                                                                                │
│    Les trois premières jouent TOUTES en faveur du benchmark : un portefeuille  │
│    qui le bat le bat malgré elles.                              ← phrase front │
│                                                                                │
│    Pourquoi ISDW.L : MSCI World Islamic, USD, 4 708 séances depuis 2008 :      │
│    périmètre mondial comme le portefeuille, et trois régimes de marché         │
│    traversés. SPUS (S&P 500 Sharia, 2019) est plus court et plus étroit.       │
│                                                                 ← verbatim     │
```

Puis la courbe, juste sous l'en-tête :

```
┌────────────────────────────────────────────────────────────────────────────────┐
│ VALEUR DU PORTEFEUILLE · 123 séances · 03/03/2026 → 21/08/2026                 │
│                                                                                │
│ 240 €                                                                          │
│                                                                 ╭──╮   ╭───    │
│ 200 €                                              ╭─╮ ╭───╮ ╭──╯  ╰───╯       │
│                              ╭──●───╮  ╭───╮ ╭─●──╯ ╰─╯   ╰─╯                  │
│ 160 €                    ╭───╯      ╰──╯   ╰─╯                    ◆ 212,44 €   │
│                    ╭──╮ ╭╯                                          ISDW.L     │
│ 120 €     ╭─╮      │  ●─╯                                                      │
│           │ ╰──╮   │                                                           │
│  80 €  ╭──╯    ╰───╯                                                           │
│        │                                                                       │
│  40 €  ╯                                                                       │
│      03/03   04/04   05/05   06/06   07/07   08/21                             │
│                                                                                │
│ ● 5 séances valorisées sur la dernière clôture connue (AIXA, EOG, RIO, VOXR)   │
│                                                                                │
│ Courbe de VALEUR, pas de performance : elle monte quand on verse et descend    │
│ quand on retire. Le rendement se lit dans `totals.xirr` de /portfolio/summary. │
│ Les clôtures sont ajustées des SPLITS et pas des DIVIDENDES […]  ← verbatim    │
│                                                                                │
│ Calendrier union · report jusqu'à 10 j · clôtures ajustées des splits seuls ·  │
│ change spot yfinance, recherché vers l'arrière, décalage maximal 0 j           │
└────────────────────────────────────────────────────────────────────────────────┘
```

Le `◆` est un **point terminal**, pas une courbe : c'est tout ce que le
back permet aujourd'hui (§ 6.1).

Et la ligne liquidités (item 5), sous la grille KPI existante :

```
 Liquidités : non représentable — mouvements non représentables au back
              (retraits et conversions de devise internes au courtier)
 ▸ Diagnostic servi par le back
     Solde calculé          −9,18 €   ← servi comme diagnostic, PAS comme solde
     Versements            180,71 €     (5)
     Achats                335,92 €
     Ventes                144,99 €
     Dividendes              1,03 €
     Poches natives     EUR 43,85 · USD −64,62
     Solde CALCULÉ depuis les transactions, servi `null` tant que des mouvements
     réels ne sont pas représentables […] Mesuré au 2026-08-22 : calculé
     −9,18 EUR contre 115,91 USD (99,25 EUR) réellement en compte, soit
     108,43 EUR d'écart. […]                                     ← verbatim
```

---

## 5. Décisions de rendu — ce qui a été relevé, et pourquoi

### 5.1 `delta_annualized_pt` est en POINTS. `formatPercent` mentirait sur l'unité.

Vérifié : `0,4770327 − 0,3857223 = 0,0913104`, et
`delta_annualized_pt = 9,131044`. Le champ est donc **déjà multiplié par
100**, et son unité est le *point de pourcentage*, pas le pourcentage.

- `formatPercent(9.131044)` → « +913,10 % » — faux d'un facteur 100.
- `formatPercent(9.131044, {alreadyPercent: true})` → « +9,13 % » — juste
  numériquement, **faux sémantiquement** : un écart entre deux taux se dit
  en points, et « +9,13 % » se lirait comme un rendement relatif.
- Retenu : **`formatNumber(delta, 2)` + « pt »**, avec signe explicite →
  « +9,13 pt ».

C'est exactement la leçon `PayVsPerformanceChart` de CLAUDE.md : le
formateur se choisit sur l'unité, pas sur le voisin.

`delta_value_eur` est en euros et prend `formatCurrency(…, 'EUR')`.
`portfolio.xirr` et `benchmark.xirr` sont des décimales et prennent
`formatPercent` par défaut.

### 5.2 Le grisage sous `horizon_warning` — à arbitrer

`horizon_warning` est `true` aujourd'hui et le restera jusqu'au
2026-03-03 (365 j après le premier flux). Un grisage littéral rendrait
donc les trois chiffres gris **en permanence pendant les six prochains
mois**, et un avertissement permanent finit par ne plus être lu — le
raisonnement est déjà écrit dans la page, sur la note `unpriced_lines`.

Deux traitements possibles, § 6.3.

### 5.3 `TrendBadge` ne convient pas ici

`TrendBadge` colore en vert/rouge et ajoute une flèche. Sur un taux
annualisé extrapolé d'une fenêtre de 171 jours, « ▲ +47,70 % » en vert se
lit comme une performance acquise — précisément ce que l'item 2 interdit.
Rendu proposé : chiffre en `text-text-primary`, sans flèche, badge de
fenêtre à côté. La couleur sémantique est réservée au delta (§ 6.3).

### 5.4 `xirr_cash_flows` : 22 dans `/summary`, `cash_flows` : 21 dans `/benchmark`

Divergence réelle et attendue (le dernier flux est la valeur terminale
côté portefeuille). **Ne jamais afficher les deux côte à côte comme le
même compte.** Retenu : « 22 flux » sur la carte portefeuille (source
`/summary`), « 21 flux simulés » dans le dépliable benchmark (source
`/benchmark`).

### 5.5 `cash_eur: null` — la raison est servie, le solde calculé ne l'est pas

```
cash_unavailable_reason      "unrepresentable_movements"
cash_diagnostics.computed_eur              -9.176959512544252
cash_diagnostics.unrepresentable_movements ["WITHDRAWAL","CURRENCY_CONVERSION"]
cash_diagnostics.deposits_eur / purchases_eur / sales_eur / dividends_eur
cash_diagnostics.pockets_native            {"EUR":43.85,"USD":-64.62}
cash_diagnostics.note                      phrase longue
```

`computed_eur` vaut **−9,18 €** contre 99,25 € réellement en compte. Le
back le sert comme *diagnostic* et refuse de le servir comme solde. Le
mettre à l'écran là où un lecteur attend un solde le contredirait. Retenu :
« non représentable » + libellé de la raison en surface ; `computed_eur`
seulement dans le dépliable, étiqueté « solde calculé, non servi comme
solde », avec la note du back verbatim en dessous.

Nouvelle table de libellés à ajouter dans `portfolio/labels.js` (règle
maison : clé inconnue → `null` → rien à l'écran) :

```js
CASH_UNAVAILABLE_REASONS = {
  unrepresentable_movements: 'mouvements non représentables au back',
}
UNREPRESENTABLE_MOVEMENTS = {
  WITHDRAWAL: 'retraits',
  CURRENCY_CONVERSION: 'conversions de devise internes au courtier',
}
```

Plus, pour le pied de courbe : `CALENDAR_RULES` (`union`),
`STALE_PRICE_POLICIES` (`carry_forward`), `PRICE_SERIES`
(`close_split_adjusted_only`, `close_total_return`), `FX_RULES`
(`backward_lookup`), `BENCHMARK_METHODS` (`same_cash_flows_same_dates`).

### 5.6 Le dernier point de la courbe et le KPI « Valeur actuelle » sont deux mesures

```
history  dernier point (21/08)   217,21106694914369 €   ← clôture ajustée splits
summary  totals.current_value_eur 217,21106417798978 €   ← prix live, cache 60 s
benchmark portfolio.final_value_eur 217,21106417798978 € ← identique à /summary
```

Ils coïncident à 2,8·10⁻⁶ € **parce que la place est fermée**
(`market_state: "CLOSED"` sur les quatre lignes). En séance ils
divergeront visiblement. C'est la même famille d'écart que `/summary` vs
`/risk` déjà expliquée sur la page. Proposition : une phrase courte au
pied de la courbe, dans la même veine, **sans recalculer l'écart**.

### 5.7 `fx_max_staleness_days: 0` — `0` et `null` ne disent pas la même chose

Documenté par le back : `0` = aucun point converti par un taux décalé ;
`null` = aucun taux n'a servi. Règle `??` partout, jamais `||`, jamais
`!value`. Même discipline que le bloc short interest.

### 5.8 États du composant courbe — cinq, pas quatre

Le back rend `200` + `points: []` + `unavailable_reason` quand il n'y a
rien à tracer, **jamais 404, jamais 503**. Donc :

1. `isLoading` → `<LoadingSkeleton/>`
2. `unavailable_reason` non nul → message dédié (fait, pas panne)
3. `isError || !data` → `<DataUnavailable/>`
4. `points.length === 0` sans `unavailable_reason` → message dédié
5. contenu

Même structure à cinq branches que `ShortInterestPane`. Idem pour
l'en-tête performance : `portfolio.xirr_unavailable_reason` et
`benchmark.xirr_unavailable_reason` sont deux nullités indépendantes — le
taux portefeuille peut exister sans le benchmark, et l'écart disparaît
alors sans emporter le reste.

### 5.9 Observation hors périmètre — deux calculs financiers déjà au front

`src/components/portfolio/TransactionsTable.jsx` :

- ligne 104 : `rows.reduce((sum, tx) => sum + toEur(tx.fees, tx), 0)` —
  or `totals.fees_eur` vaut `11.989266922825076` et est servi.
- ligne 170 : `row.fees / brut` — or `fees_pct_of_gross` est servi par
  ligne, et `fees_pct_of_gross_invested` au total.

Signalé, **pas corrigé** : hors périmètre PR 19. À verser au backlog.

---

## 6. Points d'arbitrage — Daoudi tranche

### 6.1 ⛔ BLOQUANT — la courbe benchmark n'est pas servie

Reconstruire une série depuis `units` (compte **final**),
`first_price_native` et `last_price_native` demanderait de rejouer les 21
flux, de racheter des unités à chaque date, et de convertir USD→EUR jour
par jour. C'est **un calcul financier au front**, interdit par la règle.

| Option | Ce qui s'affiche | Coût | Honnêteté |
|---|---|---|---|
| **A** — le back sert `points[]` sur `/benchmark` (shape v3) | vraie courbe superposée, item 1 tel qu'écrit | 1 PR back | totale |
| **B** — point terminal seul (`◆` 212,44 € au 21/08) + l'écart en tête | pas de courbe benchmark ; la comparaison vit dans l'en-tête | 0 | totale, mais l'item 1 est réduit |
| **C** — droite du premier flux à la valorisation | une courbe qui n'a jamais existé | 0 | **non** — c'est le péché que `connectNulls={false}` interdit ailleurs dans ce repo |

**Recommandation : B maintenant, A en PR back suivante.** C est exclu.
B livre les items 2 à 5 en entier et la comparaison chiffrée ; la courbe
superposée arrive quand le back sert la série. Sous B, le titre du bloc ne
promet pas de superposition.

### 6.2 Emplacement du bloc

- **A** — titre → *performance + courbe* → bouton de saisie → KPI →
  positions. « En tête de page » au sens littéral du briefing.
- **B** — titre → bouton → KPI → *performance + courbe* → positions.
  L'ordre de lecture devient : ce que j'ai (valeur), puis comment j'y suis
  arrivé (courbe), puis à quel taux (XIRR).

**Recommandation : A**, conforme au briefing. À confirmer.

### 6.3 Le traitement de `horizon_warning`

- **A** — bandeau d'avertissement + badge « 171 j » sur chaque taux,
  chiffres en `text-text-primary` (ni vert ni gris). Le delta seul garde
  sa couleur sémantique.
- **B** — comme A, plus les trois taux en `text-text-secondary` (grisés au
  sens propre) et **aucune** couleur sémantique nulle part, y compris sur
  le delta.

**Recommandation : B.** « +47,70 % » en vert vif au-dessus de la fenêtre
qui le relativise se lit comme un trophée, et l'œil prend la couleur avant
le badge. Le gris est le seul rendu qui fasse porter l'avertissement par
le chiffre lui-même. Le jour où `horizon_warning` passe à `false`, les
chiffres reprennent leur couleur — c'est le chiffre qui change, pas
l'avertissement qui s'ajoute.

### 6.4 Le dépliable des caveats

- **A** — étendre `ExpandableCalc` avec un mode « texte » (`items[]`).
- **B** — nouveau composant `ui/ExpandableNote.jsx`, ajouté au barrel.

**Recommandation : B.** `ExpandableCalc` a un contrat clair (« montre-moi
le calcul », `terms`/`formula`/`result`) et lui greffer une liste de
phrases le brouillerait. Le nouveau composant resservira partout où le
back sert des `caveats`.

### 6.5 Marqueur des points reportés — forme

`IsolatedDot` de `ShortInterestChart` ne rend un point que sur les cycles
isolés. Ici : rendre un point uniquement sur les 5 séances à
`stale_lines.length > 0`, sur 123 — soit 4 %, assez rare pour être discret
et lisible. Tooltip enrichi de la liste des lignes reportées. Pas de
`ReferenceLine` verticale : cinq traits sur six mois hacheraient la
courbe.

**À confirmer :** couleur du marqueur — teinte d'attention distincte de la
courbe, ou même teinte en plus opaque ?

### 6.6 Question ouverte au back — la fenêtre de la courbe

`period_requested: "6mo"` suggère un paramètre `?period=`. Non documenté,
non testé, aucun `TimeframeToggle` ne serait câblé sans confirmation. Le
repo a la primitive (`ui/TimeframeToggle`). **Hors périmètre PR 19** sauf
avis contraire.

---

## 7. Fichiers touchés si la maquette est validée (option B / A / B / B)

**Nouveaux**

```
src/hooks/usePortfolioHistory.js          useQuery ['portfolio','history']
src/hooks/usePortfolioBenchmark.js        useQuery ['portfolio','benchmark']
src/utils/portfolioSeries.js              mise en forme SANS arithmétique :
                                          renommage de clés, drapeau isStale
                                          depuis stale_lines.length > 0
src/components/portfolio/PerformanceHeader.jsx
src/components/portfolio/PortfolioValueChart.jsx
src/components/portfolio/BenchmarkCaveats.jsx
src/components/portfolio/CashLine.jsx
src/components/ui/ExpandableNote.jsx
```

**Modifiés**

```
src/lib/api.js                     + fetchPortfolioHistory, fetchPortfolioBenchmark
                                     (objets nus, pas d'enveloppe, pas de
                                      marqueur out_of_coverage à intercepter :
                                      le back rend 200 + unavailable_reason)
src/components/portfolio/labels.js + 6 tables (§ 5.5)
src/components/ui/index.js         + ExpandableNote
src/pages/PortfolioPage.jsx        + <PerformanceHeader/> <PortfolioValueChart/>
                                     <CashLine/>
.env / .env.example                clé + commentaire périmé (§ 1)
```

`staleTime` proposés — la valeur doit coller à la donnée :
`history` et `benchmark` sont reconstruits à chaque appel mais ne bougent
qu'à la clôture suivante → **1 h**, comme `usePortfolioRisk`. À confirmer.

---

## 8. STOP

Phase 0 close. Aucun fichier de `src/` modifié. Quatre arbitrages
(§ 6.1 à 6.4), deux confirmations (§ 6.5, § 6.6), une action Daoudi
(la clé d'API, § 1).

---

## 10. Vérification contre le back réel

`VITE_API_KEY` posée dans le `.env` local. La vérification de la PR avait été
faite jusque-là contre un mock, faute de clé ; celle-ci est la première contre
la production.

### 10.1 Les trois endpoints

```
summary    http=200   14 191 o   1,37 s
history    http=200   18 048 o   0,13 s
benchmark  http=200   14 514 o   0,19 s
```

### 10.2 Une divergence, trouvée et corrigée

**Les trois champs `cash_*` sont dans `totals`, pas à la racine.**

```
clés racine de /summary : base_currency, shape_version, fx_rate_eurusd,
                          fx_source, fx_as_of, pricing, open_positions,
                          closed_positions, totals
clés cash* à la racine  : []          ← aucune
```

`PortfolioPage` les déstructurait depuis `data`. `CashLine` recevait donc trois
`undefined`, prenait sa branche « valeur absente » — la même que pour le `null`
du back — et rendait :

```
« Liquidités  non représentable »          ← et rien d'autre
raison       ABSENTE
mouvements   ABSENTS
dépliage     ABSENT
```

C'est-à-dire **une absence qui cesse d'être nommée**, exactement ce que l'item 5
existe pour empêcher. Et rien ne levait : trois `undefined` traversent en
silence, la console restait vide.

**Pourquoi la première vérification ne l'a pas vu.** Elle passait par un mock
écrit depuis le §2.3 de ce rapport, lequel listait les trois champs sans leur
préfixe `totals.`. Le mock servait donc les champs là où le code allait les
chercher : **il se validait lui-même**. Un double qui encode la forme qu'on
croit servie ne teste rien — il confirme la croyance. Seul le back réel pouvait
trancher, et il l'a fait au premier appel.

Trois corrections :

1. `PortfolioPage` lit `totals?.cash_eur` et ses deux voisins ;
2. le §2.3 porte les préfixes et la note qui raconte le défaut ;
3. **`npm run check:series` gagne quatre cas** qui échouent si les champs sont
   relus à la racine — dont deux qui regardent le composant plutôt que la
   forme, parce que c'est le composant qui s'était trompé. Éprouvés en
   réintroduisant le défaut : **29/31**, contre 31/31 une fois corrigé.

### 10.3 Chaque chiffre affiché, contre le payload servi

| à l'écran | champ servi | valeur servie |
|---|---|---|
| `+47,70 %` | `portfolio.xirr` | `0.4770327117617491` |
| `+38,57 %` | `benchmark.xirr` | `0.3857222681969922` |
| `+9,13 pt` | `delta_annualized_pt` | `9.131044356475693` |
| `+4,78 € en valeur` | `delta_value_eur` | `4.775411834979224` |
| `171 j` (×3) | `xirr_window_days` (racine) | `171` |
| `valorisé au 21/08/2026` | `valuation_date` | `2026-08-21` |
| `21 flux · depuis le 03/03/2026` | `cash_flows`, `portfolio.first_cash_flow` | `21`, `2026-03-03` |
| `4 réserves` | `caveats.length` | `4` |
| `123 séances · 03/03/2026 → 21/08/2026` | `sessions`, `from`, `to` | `123` |
| 2 courbes, `5` et `3` points | `carried_forward_points` | `5` (history) / `3` (benchmark) |
| tooltip 21/08 — `217,21 €` | `history.points[-1].value_eur` | `217.21106694914369` |
| tooltip 21/08 — **`212,44 €`** | `benchmark.points[-1].value_eur` | `212.43565234301056` |
| tooltip 21/08 — `3,5788 parts` | `points[-1].units` | `3.5788450095724316` |
| tooltip 06/04 — `77,57 €` · `clôture reportée · AIXA` | `value_eur`, `stale_lines` | `77.56839505416477`, `["AIXA"]` |
| tooltip 06/04 — `77,47 €` · `clôture reportée` | `value_eur`, `carried_forward` | `77.46821444564472`, `true` |
| `-9,18 €` étiqueté diagnostic | `totals.cash_diagnostics.computed_eur` | `-9.176959512544252` |
| `Versements 180,71 € (5)` | `deposits_eur`, `deposits_count` | `180.71205917380962`, `5` |
| `Achats 335,92 €` / `Ventes 144,99 €` | `purchases_eur` / `sales_eur` | `335.91729125562154` / `144.99444653731416` |
| `Dividendes 1,03 €` | `dividends_eur` | `1.0338260319535013` |
| `Poches : 43,85 € · $ -64,62` | `pockets_native` | `{EUR: 43.8500007787, USD: -64.6186097597}` |

Le dernier point de la courbe benchmark vaut **212,44 €**, c'est-à-dire le
`final_value_eur` que la même réponse sert — l'invariant du back #74 se lit
donc à l'écran.

Contrôle de forme confirmé sur la production : `history.points` et
`benchmark.points` portent **les mêmes 123 dates**, comparaison stricte des
deux listes → `true`.

### 10.4 Ce que la ligne liquidités rend maintenant

```
Liquidités  non représentable  — mouvements non représentables par le modèle
                                 (retraits, conversions de devise internes au courtier)
▾ Diagnostic servi par le back
    Solde calculé depuis les transactions : -9,18 € — servi comme diagnostic,
    jamais comme solde.
    Versements : 180,71 € (5).   Achats : 335,92 €.   Ventes : 144,99 €.
    Dividendes : 1,03 €.
    Poches en devise native : 43,85 € · $ -64,62.
    « Solde CALCULÉ depuis les transactions, servi `null` tant que des
      mouvements réels ne sont pas représentables […] Mesuré au 2026-08-22 :
      calculé -9,18 EUR contre 115,91 USD (99,25 EUR) réellement en compte,
      soit 108,43 EUR d'écart. […] »                            ← verbatim
```

### 10.5 Suites

```
npm run check:series   31/31
npm run build          ✓
console                0 erreur — seuls les 2 avertissements React Router
                       préexistants (`v7_startTransition`, `v7_relativeSplatPath`)
```
