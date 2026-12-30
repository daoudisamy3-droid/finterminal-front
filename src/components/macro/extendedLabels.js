/**
 * Libellés de la macro étendue — table-driven, comme `markets/labels.js` et
 * `smart-money/labels.js`.
 *
 * UNE NUANCE PAR RAPPORT AUX AUTRES TABLES DE CE DÉPÔT, et elle est voulue :
 * le back sert lui-même un `label` FRANÇAIS par indicateur depuis la PR #99
 * (« Les libellés sont SERVIS, pas seulement écrits en commentaire »). La
 * règle « une clé inconnue ne rend rien » existe pour ne jamais laisser fuir
 * un identifiant machine à l'écran ; ici le back en fournit la traduction, donc
 * une clé inconnue peut se rendre SANS fuite en reprenant son `label` servi.
 *
 * D'où la cascade, dans cet ordre : libellé court local (pour les tuiles, les
 * libellés servis faisant jusqu'à 80 caractères) → `label` servi → rien du
 * tout. Le libellé servi reste affiché en entier en `title` de la tuile : il
 * dit la mesure exacte là où le libellé court dit seulement de quoi on parle.
 */

/** Les sept groupes de `/macro/us/extended`, dans l'ordre du back. */
export const GROUP_IDS = ['rates', 'real_rates', 'credit', 'liquidity', 'cycle', 'stress', 'commodities'];

/**
 * Les trois groupes servis APRÈS le gel du 2026-09-17 (profits du BEA, puis la
 * famille d'incertitude Baker-Bloom-Davis), tuilés depuis F185 : leur corps
 * réel est `macro_profits_incertitude_2026_12_30.json`, pas le gel de
 * septembre que `check:macro-extended` parcourt par `GROUP_IDS`.
 */
export const LATER_GROUP_IDS = ['profits', 'uncertainty', 'uncertainty_topics'];

/**
 * Navigation interne de la page. L'ordre est celui du rendu, et `groups` dit
 * quel groupe étendu chaque section demande — UN SEUL, jamais plus.
 *
 * Le budget FRED mesuré par le back commande cette colonne : les sept groupes
 * à froid coûtent 63 appels et 28,7 s d'attente de limiteur, là où le front
 * abandonne à 20 s. Une section = une requête, déclenchée à son affichage.
 */
export const MACRO_SECTIONS = [
  { id: 'politique', label: 'Politique monétaire', short: 'Politique', group: null },
  { id: 'courbe', label: 'Courbe des taux', short: 'Courbe', group: 'rates' },
  // La courbe ZONE EURO (F10) suit l'américaine : une autre route (BCE), donc
  // une section d'une requête, sans groupe étendu. Ce n'est pas une variante de
  // la courbe américaine — un modèle ajusté contre des points cotés.
  { id: 'courbe-euro', label: 'Courbe des taux zone euro', short: 'Courbe €', group: null },
  { id: 'taux-reels', label: 'Taux réels et points morts', short: 'Taux réels', group: 'real_rates' },
  { id: 'inflation', label: 'Inflation', short: 'Inflation', group: null },
  { id: 'credit', label: 'Crédit', short: 'Crédit', group: 'credit' },
  // La BRI (back #1450) suit le crédit américain : deux routes de NOTRE base
  // (`/macro/bis/policy-rates`, `/macro/bis/credit`), relue chaque jour depuis
  // les fichiers BRI — deux sections d'une requête, sans groupe étendu.
  { id: 'taux-directeurs', label: 'Taux directeurs (BRI)', short: 'Directeurs', group: null },
  { id: 'credit-pib', label: 'Crédit privé et écart crédit/PIB (BRI)', short: 'Crédit/PIB', group: null },
  { id: 'liquidite', label: 'Liquidité Fed', short: 'Liquidité', group: 'liquidity' },
  // Les titres de la Fed (R59-2) suivent la liquidité : une autre route (NY Fed,
  // `/macro/soma/holdings`), le STOCK de titres derrière le bilan dont la
  // liquidité nette est tirée — une section d'une requête, sans groupe étendu.
  { id: 'titres-fed', label: 'Titres détenus par la Fed (SOMA)', short: 'Titres Fed', group: null },
  // Le Trésor américain (P25/R127) suit les titres de la Fed : une autre route
  // (Fiscal Data, `/macro/us/treasury/{dataset}`), la dette fédérale et sa
  // charge d'intérêts — DEUX requêtes (une par jeu), aucun groupe étendu.
  { id: 'tresor-us', label: 'Dette et intérêts (Trésor américain)', short: 'Trésor', group: null },
  { id: 'activite', label: 'Activité économique', short: 'Activité', group: null },
  // Eurostat par pays (back #1448) suit l'activité : une autre route, les
  // dernières valeurs de chaque zone européenne, une section sans groupe étendu.
  { id: 'eurostat-pays', label: 'Europe par pays (Eurostat)', short: 'Europe', group: null },
  { id: 'cycle', label: 'Cycle et récession', short: 'Cycle', group: 'cycle' },
  // GDPNow (R24-2) suit le cycle : une autre route (`/macro/us/gdpnow`), une
  // ESTIMATION DE MODÈLE et non une série du registre — d'où une section d'une
  // requête, sans groupe étendu.
  { id: 'pib-temps-reel', label: 'PIB en temps réel (GDPNow)', short: 'GDPNow', group: null },
  // Les révisions (R61-2) suivent GDPNow : l'estimation du PIB, puis ce que
  // valent les PREMIERS chiffres publiés (PIB, emplois…) une fois révisés.
  // Une autre route (`/macro/us/revisions/{clé}`), une série à la fois.
  { id: 'revisions', label: 'Chiffres publiés et révisions (ALFRED)', short: 'Révisions', group: null },
  // Les profits des entreprises (F185) ferment le sous-onglet : deux séries
  // trimestrielles du BEA, un groupe étendu à elles seules (`profits`).
  { id: 'profits', label: 'Profits des entreprises (BEA)', short: 'Profits', group: 'profits' },
  { id: 'stress', label: 'Stress financier', short: 'Stress', group: 'stress' },
  // Les deux axes du RÉGIME (back lots 10a et 10c) suivent les indices de
  // stress dont le premier est tiré : deux routes, donc deux sections d'une
  // requête chacune, aucune ne demande de groupe étendu.
  { id: 'regime-stress', label: 'Régime de stress (NFCI)', short: 'Régime', group: null },
  { id: 'regime-inflation', label: 'Inflation et liquidité — positions', short: 'Positions infl.', group: null },
  // L'OFR (R128) ferme le sous-onglet : une autre route (`/macro/ofr/series`),
  // son propre indice de stress, le repo par segment, les fonds monétaires et
  // le levier des hedge funds — une section d'une requête, sans groupe étendu.
  { id: 'ofr', label: 'Stress et financement court terme (OFR)', short: 'OFR', group: null },
  // L'incertitude de politique économique (F185) suit l'OFR : DEUX sections et
  // pas une, parce que le back sert deux groupes exprès (« l'incertitude
  // monte-t-elle ? » puis « de quoi ? ») pour que la seconde question ne se
  // paie que si on la pose — une section, une requête.
  { id: 'incertitude', label: 'Incertitude de politique économique', short: 'Incertitude', group: 'uncertainty' },
  { id: 'incertitude-sujets', label: 'Incertitude par sujet', short: 'Sujets', group: 'uncertainty_topics' },
  { id: 'matieres', label: 'Matières premières', short: 'Matières', group: 'commodities' },
  // L'énergie EIA suit les matières premières : le groupe `commodities` sert
  // les PRIX spot (WTI, Brent, Henry Hub), ces deux sections servent la donnée
  // PHYSIQUE qui les explique — combien il y a de brut et de gaz en stock.
  //
  // DEUX SECTIONS ET PAS UNE, parce que ce sont deux rapports, deux routes,
  // deux jours de publication (mercredi et jeudi) et deux régimes de fraîcheur :
  // le gaz écrit sa date de parution et la suivante, le pétrole n'a qu'un
  // en-tête HTTP. Une section unique émettrait DEUX requêtes à son affichage,
  // ce qui casse l'invariant « une section, une requête » de cette page.
  { id: 'petrole', label: 'Pétrole — stocks et offre (EIA)', short: 'Pétrole', group: null },
  { id: 'gaz', label: 'Gaz naturel — stockage (EIA)', short: 'Gaz', group: null },
  // Les détroits (R60-2) suivent l'énergie : une autre route (FMI PortWatch),
  // des comptes de navires et non des stocks — une section d'une requête.
  { id: 'detroits', label: 'Détroits et canaux — passages (FMI)', short: 'Détroits', group: null },
  // Le risque géopolitique (F119) suit les détroits : un indice tiré de la
  // presse, une autre route, deux indices sur deux bases — une section à part.
  { id: 'geopolitique', label: 'Risque géopolitique', short: 'Géopolitique', group: null },
  { id: 'publications', label: 'Prochaines publications', short: 'Publications', group: null },
  { id: 'positionnement', label: 'Positionnement', short: 'Positions', group: null },
  // Les primary dealers (R55-2) suivent le COT : une autre route (NY Fed), un
  // autre déclarant (les teneurs de marché du Trésor) et une autre unité
  // (millions de dollars, pas des contrats) — une section d'une requête.
  { id: 'primary-dealers', label: 'Primary dealers — positions nettes', short: 'Dealers', group: null },
  // Les positions vendeuses déclarées en Europe (F112) : deux autorités
  // nationales, un pourcentage du capital — une section d'une requête.
  { id: 'vendeuses-europe', label: 'Positions vendeuses — Royaume-Uni et Danemark', short: 'Vendeuses', group: null },
];

/**
 * Quels indicateurs chaque section rend en tuiles, dans cet ordre.
 *
 * Le groupe `rates` porte les onze maturités du Trésor : elles sont le SUJET
 * du graphique de courbe, pas des tuiles. La section n'en tuile donc que les
 * taux directeurs et les deux écarts recalculés.
 *
 * `net_liquidity` est absent de `liquidity` : il est servi en tête de section
 * avec ses composantes et son unité propre, pas dans la grille.
 */
export const SECTION_INDICATORS = {
  courbe: ['effr', 'sofr', 'iorb', 'spread_10y_2y', 'spread_10y_3m'],
  'taux-reels': ['tips_5y', 'tips_10y', 'tips_30y', 'breakeven_5y', 'breakeven_10y', 'forward_inflation_5y5y'],
  credit: [
    'ig_oas',
    'bbb_oas',
    'high_yield_spread',
    'ccc_oas',
    'em_corp_oas',
    'euro_hy_oas',
    'moodys_aaa',
    'moodys_baa',
    'aaa_spread_10y',
    'baa_spread_10y',
    'sloos_ci_large',
    'sloos_ci_small',
  ],
  liquidite: ['fed_balance_sheet', 'tga_wednesday', 'tga_weekly_avg', 'rrp_on', 'reserves'],
  cycle: [
    'sahm_rule',
    'recession_probability',
    'nber_recession',
    'initial_claims',
    'continuing_claims',
    'nonfarm_payrolls',
    'job_openings',
    'quits_rate',
    'industrial_production',
    'capacity_utilization',
    'core_capex_orders',
    'consumer_sentiment',
    'oecd_leading_indicator',
  ],
  stress: ['nfci', 'anfci', 'stlfsi', 'vix'],
  matieres: ['wti_spot', 'brent_spot', 'henry_hub_spot', 'copper_price', 'iron_ore_price'],
  // F185 : dans l'ordre servi par le back.
  profits: ['corporate_profits_after_tax', 'corporate_profits_adjusted'],
  incertitude: [
    'policy_uncertainty_daily',
    'policy_uncertainty',
    'policy_uncertainty_news',
    'policy_uncertainty_categorical',
    'global_uncertainty_gdp',
    'global_uncertainty_ppp',
  ],
  'incertitude-sujets': [
    'epu_trade',
    'epu_monetary',
    'epu_fiscal',
    'epu_sovereign_debt',
    'epu_finreg',
    'epu_regulation',
    'epu_healthcare',
    'epu_govt_spending',
    'epu_national_security',
    'epu_taxes',
    'epu_entitlements',
  ],
};

/**
 * Ce que dit la marque d'une tuile qui porte une `note` servie. Par défaut
 * « historique limité » : c'est la note ICE du crédit (trois ans de licence).
 * Les notes des profits et de l'incertitude ne parlent PAS d'historique (des
 * sujets qui ne s'additionnent pas, deux « ensemble », des zéros réels) : leur
 * marque renvoie au texte rendu sous la grille.
 */
export const TILE_NOTE_MARKS = {
  profits: 'note sous la grille',
  uncertainty: 'note sous la grille',
  uncertainty_topics: 'note sous la grille',
};

/** Libellés courts de tuile. Le libellé servi par le back reste en `title`. */
export const INDICATOR_SHORT_LABELS = {
  // rates
  treasury_1m: '1 mois',
  treasury_3m: '3 mois',
  treasury_6m: '6 mois',
  treasury_1y: '1 an',
  treasury_2y: '2 ans',
  treasury_3y: '3 ans',
  treasury_5y: '5 ans',
  treasury_7y: '7 ans',
  treasury_10y: '10 ans',
  treasury_20y: '20 ans',
  treasury_30y: '30 ans',
  spread_10y_2y: 'Écart 10Y − 2Y',
  spread_10y_3m: 'Écart 10Y − 3M',
  effr: 'EFFR (fonds fédéraux)',
  sofr: 'SOFR',
  iorb: 'IORB (réserves)',
  fed_target_upper: 'Cible Fed, borne haute',
  fed_target_lower: 'Cible Fed, borne basse',
  // real_rates
  tips_5y: 'Taux réel 5 ans',
  tips_10y: 'Taux réel 10 ans',
  tips_30y: 'Taux réel 30 ans',
  breakeven_5y: 'Point mort 5 ans',
  breakeven_10y: 'Point mort 10 ans',
  forward_inflation_5y5y: 'Point mort 5 ans dans 5 ans',
  // credit
  ig_oas: 'Investment grade (OAS)',
  bbb_oas: 'BBB (OAS)',
  high_yield_spread: 'High yield (OAS)',
  ccc_oas: 'CCC et moins (OAS)',
  em_corp_oas: 'Émergents, corporate (OAS)',
  euro_hy_oas: 'High yield euro (OAS)',
  moodys_aaa: 'Moody’s Aaa',
  moodys_baa: 'Moody’s Baa',
  aaa_spread_10y: 'Aaa − Trésor 10 ans',
  baa_spread_10y: 'Baa − Trésor 10 ans',
  sloos_ci_large: 'SLOOS, grandes entreprises',
  sloos_ci_small: 'SLOOS, petites entreprises',
  // liquidity
  fed_balance_sheet: 'Bilan de la Fed',
  tga_wednesday: 'Compte du Trésor (mercredi)',
  tga_weekly_avg: 'Compte du Trésor (moyenne)',
  rrp_on: 'ON RRP',
  reserves: 'Réserves des banques',
  net_liquidity: 'Liquidité nette',
  // cycle
  sahm_rule: 'Règle de Sahm',
  recession_probability: 'Probabilité de récession',
  nber_recession: 'Récession NBER',
  initial_claims: 'Inscriptions hebdo. au chômage',
  continuing_claims: 'Inscriptions continues',
  nonfarm_payrolls: 'Emplois non agricoles',
  job_openings: 'Offres d’emploi (JOLTS)',
  quits_rate: 'Taux de démission',
  industrial_production: 'Production industrielle',
  capacity_utilization: 'Utilisation des capacités',
  core_capex_orders: 'Commandes de biens d’équipement',
  consumer_sentiment: 'Confiance des ménages',
  oecd_leading_indicator: 'Indicateur avancé OCDE',
  // stress
  nfci: 'NFCI (Chicago)',
  anfci: 'ANFCI (ajusté)',
  stlfsi: 'STLFSI (Saint-Louis)',
  vix: 'VIX',
  // commodities
  wti_spot: 'Pétrole WTI',
  brent_spot: 'Pétrole Brent',
  henry_hub_spot: 'Gaz naturel (Henry Hub)',
  copper_price: 'Cuivre',
  iron_ore_price: 'Minerai de fer',
  // profits (F185)
  corporate_profits_after_tax: 'Profits après impôt',
  corporate_profits_adjusted: 'Profits après impôt, ajustés (IVA, CCAdj)',
  // uncertainty (F185) — deux « ensemble » qui ne mesurent pas la même chose
  policy_uncertainty_daily: 'Incertitude US, quotidienne (7 j/7)',
  policy_uncertainty: 'Incertitude US, indice d’ensemble',
  policy_uncertainty_news: 'Incertitude US, presse seule (depuis 1900)',
  policy_uncertainty_categorical: 'Incertitude US, ensemble catégoriel',
  global_uncertainty_gdp: 'Incertitude mondiale (pondérée PIB)',
  global_uncertainty_ppp: 'Incertitude mondiale (pondérée PPA)',
  // uncertainty_topics (F185)
  epu_trade: 'Commerce',
  epu_monetary: 'Politique monétaire',
  epu_fiscal: 'Budget (impôts ou dépenses)',
  epu_sovereign_debt: 'Dette souveraine et change',
  epu_finreg: 'Réglementation financière',
  epu_regulation: 'Réglementation',
  epu_healthcare: 'Santé',
  epu_govt_spending: 'Dépenses publiques',
  epu_national_security: 'Sécurité nationale',
  epu_taxes: 'Fiscalité',
  epu_entitlements: 'Prestations sociales',
};

/**
 * Suffixes d'unité. La clé est l'`unit` servie par le back : le formateur se
 * choisit sur l'unité, jamais sur la série voisine — c'est la règle que
 * `PayVsPerformanceChart` a payée au prix d'un facteur mille.
 */
export const UNIT_SUFFIXES = {
  percent: '%',
  percentage_points: 'pt',
  millions_usd: 'Md$',
  billions_usd: 'Md$',
  persons: 'personnes',
  thousands_persons: 'milliers de personnes',
  thousands: 'milliers',
  index: '',
  binary: '',
  usd_per_barrel: '$/bbl',
  usd_per_mmbtu: '$/MMBtu',
  usd_per_metric_ton: '$/t',
};

/**
 * Séries qui sont une DIFFÉRENCE de deux taux : elles se lisent en points, pas
 * en pourcentage (F166, constat Z4-1 de l'audit du 2026-12-25).
 *
 * Le back les sert encore sous `unit: "percent"` (`macro_extended.py`,
 * `SPREAD_10Y_3M`, `SPREAD_10Y_2Y`, les six OAS ICE BofA, `BAA10Y`, `AAA10Y` ;
 * D268 a corrigé les courbes, pas ces dix-là). Mesuré au MCP le 2026-12-27 :
 * T10Y2Y servi 0,19 le 24/12, différence du 10 ans et du 2 ans — la tuile
 * écrivait « 0,19 % » sous un « +0,05 pt » de variation. Seule une unité
 * `percent` est requalifiée : toute autre unité servie, `percentage_points`
 * comprise, passe telle quelle, et cette table ne sert plus à rien le jour où
 * le back sert la bonne.
 */
export const DIFFERENCE_SERIES = new Set([
  'spread_10y_2y',
  'spread_10y_3m',
  'ig_oas',
  'bbb_oas',
  'high_yield_spread',
  'ccc_oas',
  'em_corp_oas',
  'euro_hy_oas',
  'aaa_spread_10y',
  'baa_spread_10y',
]);

/** L'unité à afficher : celle servie, sauf un « percent » sur une différence. */
export function displayUnit(key, servedUnit) {
  if (servedUnit === 'percent' && DIFFERENCE_SERIES.has(key)) return 'percentage_points';
  return servedUnit ?? null;
}

/** Horizons de comparaison servis par le back, dans l'ordre d'affichage. */
export const CHANGE_HORIZONS = [
  { key: '3mo', label: '3 mois' },
  { key: '6mo', label: '6 mois' },
  { key: '1y', label: '1 an' },
];

export const GROUP_STATUS_LABELS = {
  ok: null,
  partial: 'Groupe partiel : une série au moins est indisponible chez FRED.',
  unavailable: 'Groupe indisponible.',
};

export const UNAVAILABLE_REASONS = {
  fred_key_missing: 'La clé FRED n’est pas configurée côté back : aucune série n’a été demandée.',
};

/** Catégories de déclarants CFTC réellement servies. */
export const COT_CATEGORY_LABELS = {
  managed_money: 'Gérants de capitaux (managed money)',
  leveraged_funds: 'Fonds à levier (leveraged funds)',
  asset_managers: 'Gérants d’actifs (asset managers)',
};

export const COT_REPORT_LABELS = {
  traders_in_financial_futures_futures_only: 'Traders in Financial Futures, futures seuls',
  disaggregated_futures_only: 'Disaggregated, futures seuls',
};

export const COT_UNAVAILABLE_REASONS = {
  report_unreachable: 'Rapport CFTC injoignable.',
  insufficient_history: 'Moins de 150 rapports sur trois ans : le centile n’est pas calculé.',
  previous_report_missing: 'Rapport précédent absent : la variation hebdomadaire n’est pas calculée.',
};

/**
 * Le positionnement COT est un QUATRIÈME vocabulaire de mesure, après le flux
 * d'initiés, la breadth 13F et le short interest. Aucun verdict, aucune
 * couleur directionnelle, aucun mot de « signal » : `check:macro-extended`
 * greppe cette liste dans les libellés ET dans les composants.
 */
export const FORBIDDEN_POSITIONING_WORDS = [
  'signal',
  'extrême',
  'extreme',
  'haussier',
  'baissier',
  'surachat',
  'survente',
  'squeeze',
  'opportunité',
  'alerte',
];

export function indicatorShortLabel(key) {
  return INDICATOR_SHORT_LABELS[key] ?? null;
}

export function cotCategoryLabel(category) {
  return COT_CATEGORY_LABELS[category] ?? null;
}

export function cotReportLabel(report) {
  return COT_REPORT_LABELS[report] ?? null;
}

export function cotReasonLabel(reason) {
  return COT_UNAVAILABLE_REASONS[reason] ?? null;
}

export function groupStatusLabel(status) {
  return GROUP_STATUS_LABELS[status] ?? null;
}

export function unavailableReasonLabel(reason) {
  return UNAVAILABLE_REASONS[reason] ?? null;
}
