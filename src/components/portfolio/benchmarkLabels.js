/**
 * Libellés du sous-onglet « Portefeuille › Benchmark » — table-driven, comme
 * `labels.js`, `riskLabels.js` et `calendarLabels.js` à côté.
 *
 * Même règle que partout : une clé inconnue rend `null`, et l'appelant
 * n'affiche rien plutôt qu'un identifiant machine. Une valeur ajoutée au back
 * sans passer par ici se remarque donc, au lieu de s'afficher en snake_case.
 *
 * **CE FICHIER NE RAPPROCHE RIEN.** Il TRADUIT les onze clés Yahoo en
 * français ; il ne les relie pas aux onze libellés GICS. Ce rapprochement est
 * une table EXPLICITE du back (`YAHOO_TO_GICS`), servie dans
 * `/portfolio/benchmark/sector-gaps` via `benchmark_sector_key`, et le refaire
 * ici produirait une seconde vérité — mesuré côté back : une normalisation de
 * chaînes ne rapproche correctement que **4 paires sur 11**, et les 7 poids
 * ratés tomberaient hors du total sans que la somme cesse d'avoir l'air juste.
 *
 * `SECTOR_LABELS` de `labels.js` reste donc la table du GICS, et celle-ci
 * celle de Yahoo. Les deux ne fusionnent pas.
 */

/**
 * LES ONZE CLÉS DU RÉFÉRENTIEL YAHOO, mesurées sur `ISDW.L` le 2026-10-04,
 * plus les SIX clés d'`asset_classes` — deux blocs du même payload, deux
 * vocabulaires, une seule table de traduction parce qu'aucune clé ne collisionne.
 *
 * Les libellés français sont volontairement ceux du référentiel YAHOO et non
 * ceux du GICS : « Technologie » et non « Technologies de l'information »,
 * « Matériaux de base » et non « Matériaux », « Services financiers » et non
 * « Finance ». Deux nomenclatures qui porteraient les mêmes mots à l'écran
 * laisseraient croire qu'elles classent les mêmes sociétés — et c'est
 * exactement la limite que les `caveats` du back nomment.
 */
export const BENCHMARK_SECTOR_LABELS = {
  basic_materials: 'Matériaux de base',
  communication_services: 'Services de communication',
  consumer_cyclical: 'Consommation cyclique',
  consumer_defensive: 'Consommation défensive',
  energy: 'Énergie',
  financial_services: 'Services financiers',
  healthcare: 'Santé',
  industrials: 'Industrie',
  realestate: 'Immobilier',
  technology: 'Technologie',
  utilities: 'Services aux collectivités',

  // `asset_classes` — six postes, dont quatre à zéro MESURÉ sur un fonds
  // 99,68 % actions.
  cash_position: 'Liquidités',
  stock_position: 'Actions',
  bond_position: 'Obligations',
  preferred_position: 'Actions de préférence',
  convertible_position: 'Convertibles',
  other_position: 'Autres',
};

export function benchmarkSectorLabel(key) {
  if (!key) return null;
  return BENCHMARK_SECTOR_LABELS[key] ?? null;
}

/**
 * Les deux noms de taxonomie SERVIS par les payloads. Ils ne s'affichent pas
 * bruts : `yahoo_fund_sector` et `gics_sector_level_1` sont des identifiants
 * machine, et c'est précisément ce que ces tables arrêtent.
 *
 * `gics_sector_level_1` est déjà dans `SECTOR_TAXONOMIES` de `labels.js` ; il
 * est répété ici parce que ce module lit les DEUX côte à côte et qu'une
 * fonction qui irait chercher l'une dans un fichier et l'autre dans un autre
 * se briserait au premier renommage.
 */
export const BENCHMARK_TAXONOMIES = {
  yahoo_fund_sector: 'référentiel sectoriel Yahoo',
  gics_sector_level_1: 'GICS niveau 1',
};

export function benchmarkTaxonomyLabel(taxonomy) {
  if (!taxonomy) return null;
  return BENCHMARK_TAXONOMIES[taxonomy] ?? null;
}

/**
 * LES SIX `unavailable_reason` DES DEUX ROUTES — vocabulaire fermé du back
 * (`app/services/benchmark_composition.py`).
 *
 * Les six sont DISJOINTES, et deux d'entre elles ne sont pas des pannes du
 * tout. `not_a_fund` et `source_unavailable` sont distinctes EXPRÈS : seule la
 * seconde mérite un réessai, et les confondre ferait retenter trois fois
 * (React Query) une réponse figée. C'est le raisonnement qui a fait inventer
 * `NotAFundError` côté back plutôt que de laisser passer un 503.
 *
 * Aucune de ces phrases n'invite à retenter : c'est `retryable`
 * (`unavailabilityView`) qui porte cette information, et lui seul.
 *
 * Clé inconnue → `null`. L'écran dit alors « indisponible » sans cause, ce qui
 * est exactement ce qu'on sait — et surtout sans conclure à une panne, le
 * défaut que la PR #65 a corrigé sur `ScreenerFooter`.
 */
export const BENCHMARK_UNAVAILABLE_REASONS = {
  not_a_fund:
    'le symbole de référence répond, mais ce n’est pas un fonds : c’est un défaut de configuration, pas de donnée.',
  symbol_not_found: 'le symbole de référence n’existe pas chez la source.',
  source_unavailable:
    'la source de composition n’a pas répondu (débit dépassé, erreur serveur ou panne réseau). C’est passager.',
  no_benchmark_sector_weightings:
    'le fonds est servi, mais sans poids sectoriels : il n’y a pas d’écart à mesurer.',
  no_portfolio_sector_exposure:
    'aucune ligne du portefeuille n’est valorisée : il n’y a pas de dénominateur à comparer.',
};

export function gapUnavailableReasonLabel(reason) {
  if (!reason) return null;
  return BENCHMARK_UNAVAILABLE_REASONS[reason] ?? null;
}

/**
 * Les champs que le back REFUSE de servir, traduits — la RAISON, elle, vient
 * du payload et n'est jamais réécrite ici.
 *
 * Huit entrées mesurées le 2026-10-04. Aucune valeur n'est affichée nulle part
 * dans ce sous-onglet, et aucune n'est allée chercher ailleurs : l'encours a
 * deux témoins en désaccord d'un facteur 7 345, et `equity_holdings` sert un
 * « P/E » de 0,039. Nommer le refus avec sa mesure est ce qui le distingue
 * d'un oubli.
 */
export const REFUSED_FIELD_LABELS = {
  net_assets: 'Encours du fonds',
  price_earnings: 'Cours / bénéfices',
  price_book: 'Cours / actif net',
  price_sales: 'Cours / chiffre d’affaires',
  price_cashflow: 'Cours / flux de trésorerie',
  median_market_cap: 'Capitalisation médiane',
  earnings_growth_3y: 'Croissance des bénéfices sur 3 ans',
  category_average: 'Moyenne de catégorie',
};

export function refusedFieldLabel(field) {
  if (!field) return null;
  return REFUSED_FIELD_LABELS[field] ?? null;
}
