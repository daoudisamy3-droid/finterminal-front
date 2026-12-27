/**
 * Logique pure de la découverte PAR LE HAUT — secteurs, industries,
 * valorisation du marché, résolution de symbole, distributions sectorielles.
 *
 * Adossé à `docs/sectors-discovery.md` du back. Tout le dépôt part d'un
 * SYMBOLE ; ces quatre familles parcourent la chaîne dans l'autre sens, d'un
 * secteur, d'un indicateur ou d'un nom vers des titres. C'est la bonne forme
 * pour une ligne qu'on ne détient pas — on ne peut pas demander un titre dont
 * on ignore le nom.
 *
 * Aucun rendu ici : `check-discovery.mjs` rejoue ces fonctions sur les
 * payloads réels figés dans `scripts/fixtures/`.
 */

import { formatLargeNumber, formatNumber, formatPercent } from './format.js';

// ---------------------------------------------------------------------------
// L'enveloppe commune — `status` AVANT `value`, et la source est nommée
// ---------------------------------------------------------------------------
//
// Ces routes rendent TOUJOURS 200, jamais 500 : une source muette sort en
// `source: "none"` avec un `unavailable_reason` machine-lisible. Un 503
// pousserait React Query à retenter trois fois une API interne déjà en train
// de refuser — et « Too Many Requests » a été constaté en séance côté back.
//
// Conséquence directe pour le front : **on ne teste jamais `isError` en
// premier.** Une source absente est un état servi, pas un incident, et la
// traiter comme une panne dirait à l'utilisateur de retenter quelque chose
// qui ne changera pas avant l'expiration du cache.

/** Raisons servies par le back, traduites. Une raison inconnue rend `null`. */
export const UNAVAILABLE_REASONS = {
  service_not_configured: 'la source n’est pas configurée sur le serveur',
  yahoo_sectors_unreachable: 'la source sectorielle n’a pas répondu',
  yahoo_sector_unreachable: 'la source n’a pas répondu pour ce secteur',
  yahoo_industry_unreachable:
    'la source n’a pas répondu pour cette industrie — la clé peut aussi ne pas exister chez elle',
  yahoo_search_unreachable: 'la recherche n’a pas répondu',
  multpl_unreachable: 'la page de valorisation historique n’a pas pu être lue',
  sec_frames_unreachable: 'les cadres SEC n’ont pas répondu',
  no_sector_in_frame: 'aucun secteur rattaché dans ce cadre',
  edgar_not_configured: 'la source SEC n’est pas configurée sur le serveur',
};

export function unavailableLabel(reason) {
  if (!reason) return null;
  return UNAVAILABLE_REASONS[reason] ?? null;
}

/**
 * Enveloppe → `{ status, data, reason, source, sourceKind, universe, disclaimer }`.
 *
 * `status` ∈ `unavailable | ok`. Le composant branche dessus AVANT de lire
 * quoi que ce soit dans `data`.
 */
export function envelope(payload) {
  if (!payload) return { status: 'unavailable', reason: null, data: null };
  const data = payload.data ?? null;
  if (payload.source === 'none' || data === null) {
    return {
      status: 'unavailable',
      reason: payload.unavailable_reason ?? null,
      reasonLabel: unavailableLabel(payload.unavailable_reason),
      data: null,
    };
  }
  return {
    status: 'ok',
    data,
    source: payload.source ?? null,
    sourceKind: payload.source_kind ?? null,
    universe: payload.universe ?? null,
    disclaimer: payload.disclaimer ?? null,
    isinPolicy: payload.isin_policy ?? null,
    cached: payload.cached ?? null,
  };
}

// ---------------------------------------------------------------------------
// Les TROIS avertissements du back, rendus plutôt que résumés
// ---------------------------------------------------------------------------

/**
 * L'univers est AMÉRICAIN, et c'est vérifié plutôt qu'annoncé.
 *
 * Sur les 550 sociétés phares des onze secteurs, zéro symbole à suffixe de
 * place. Le contrôle qui tranche est celui qui aurait pu prouver le
 * contraire : SK hynix, société coréenne, figure au 5ᵉ rang de la technologie
 * — et sa cotation mesurée est NasdaqGS, en dollars. À l'inverse TSM, ASML,
 * SAP et BABA, tous cotés aux États-Unis, ne sont dans aucun top 50.
 *
 * **Un poids de 32,45 % pour la technologie est celui du marché actions
 * américain, jamais celui du monde.** Le champ `universe` le dit ; on le
 * rend.
 */
export const UNIVERSE_LABELS = {
  us_listings: 'cotations américaines uniquement — un poids est celui du marché actions US, pas du monde',
  sp500: 'S&P 500',
};

export function universeLabel(universe) {
  if (!universe) return null;
  return UNIVERSE_LABELS[universe] ?? null;
}

/** La source n'a pas de contrat public, et c'est un champ servi, pas une note. */
export const SOURCE_KIND_LABELS = {
  unofficial_yahoo_internal_api:
    'API interne non officielle : ni contrat, ni version, ni engagement de disponibilité — la forme peut changer sans préavis',
  unofficial_html_scrape:
    'page HTML lue au vol : ni API, ni schéma, ni en-tête de fraîcheur — le parseur refuse de servir plutôt que de lire un nombre au mauvais endroit',
};

export function sourceKindLabel(kind) {
  if (!kind) return null;
  return SOURCE_KIND_LABELS[kind] ?? null;
}

/**
 * Les TROIS « poids » de Yahoo n'ont pas le même dénominateur.
 *
 * La source appelle `market weight` trois grandeurs différentes ; le back les
 * RENOMME à la sortie, parce que les confondre revient à multiplier deux
 * pourcentages qui ne se multiplient pas :
 *
 *   `overview.market_weight`               part du MARCHÉ      somme ≈ 1 sur 11
 *   `industries[].weight_in_sector`        part du SECTEUR     somme ≈ 1
 *   `top_companies[].weight_in_sector`     part du SECTEUR     somme 0,76 à 0,99
 *   `top_companies[].weight_in_market`     produit des deux, CALCULÉ, non publié
 *
 * `weight_basis` et `weight_in_market_basis` nomment le dénominateur dans le
 * payload. On les rend : un pourcentage dont on ignore le dénominateur n'est
 * pas une mesure.
 */
export const WEIGHT_BASIS_LABELS = {
  share_of_covered_us_equity_market_cap: 'part du marché actions US couvert',
  share_of_sector_market_cap: 'part de la capitalisation du secteur',
};

export function weightBasisLabel(basis) {
  if (!basis) return null;
  return WEIGHT_BASIS_LABELS[basis] ?? basis;
}

/**
 * `weights_sum` est un CONTRÔLE D'INTÉGRITÉ, servi gratuitement par le back.
 *
 * Une somme sectorielle qui s'éloigne de 1 dit qu'un secteur manque, et
 * `missing_sectors` le nomme. Le cas s'est produit en essai : la source a
 * limité le débit sur un secteur, et la réponse est sortie en 200 non cachée.
 *
 * La somme des 50 sociétés phares ne vaut PAS 1, et c'est normal — ce sont
 * les cinquante premières d'un secteur qui en compte 861. Lire cette liste
 * comme le secteur entier surestimerait sa concentration de 8 à 24 points.
 * D'où deux verdicts distincts : `complete` quand la somme doit valoir 1 et
 * la vaut, `partial_by_design` quand la liste est un extrait assumé.
 */
export function weightsSumCheck(sum, { expectsOne = true, tolerance = 1e-4 } = {}) {
  if (typeof sum !== 'number') return { kind: 'unknown', sum: null };
  if (!expectsOne) {
    return { kind: 'partial_by_design', sum, missingShare: 1 - sum };
  }
  return {
    kind: Math.abs(sum - 1) <= tolerance ? 'complete' : 'incomplete',
    sum,
    gap: sum - 1,
  };
}

/**
 * `ytd_return_ratio` et `growth_estimate_ratio` sont des RATIOS, pas des
 * pourcentages — **le nom du champ porte l'unité**.
 *
 * Mesuré : Micron sort à `5.846`, soit **+584,6 %**. Ne pas les multiplier
 * par 100 à la lecture donnerait « +5,85 % », faux d'un facteur cent ; les
 * traiter comme déjà en pourcent donnerait « +5,85 % » aussi, la même faute
 * par l'autre bout. On convertit ici, une fois, et on ne relit jamais le
 * champ brut ailleurs.
 */
export function formatRatioAsPercent(ratio) {
  if (ratio === null || ratio === undefined || Number.isNaN(ratio)) return '—';
  return formatPercent(ratio, { alreadyPercent: false, decimals: 1, withSign: true });
}

/** Un poids servi en fraction (0,3245) → « 32,45 % ». */
export function formatWeight(weight, decimals = 2) {
  if (weight === null || weight === undefined || Number.isNaN(weight)) return '—';
  return formatPercent(weight, { alreadyPercent: false, decimals, withSign: false });
}

// ---------------------------------------------------------------------------
// `/markets/sectors`
// ---------------------------------------------------------------------------

export function sectorsView(payload) {
  const env = envelope(payload);
  if (env.status !== 'ok') return env;
  const data = env.data;
  const sectors = Array.isArray(data.sectors) ? data.sectors : [];
  return {
    ...env,
    n: data.n ?? sectors.length,
    weights: weightsSumCheck(data.weights_sum),
    weightBasis: weightBasisLabel(data.weight_basis),
    missingSectors: Array.isArray(data.missing_sectors) ? data.missing_sectors : [],
    universeLabel: universeLabel(env.universe),
    sourceKindLabel: sourceKindLabel(env.sourceKind),
    sectors: sectors.map((sector) => ({
      key: sector.key,
      name: sector.name,
      indexSymbol: sector.yahoo_index_symbol ?? null,
      weight: sector.overview?.market_weight ?? null,
      marketCap: sector.overview?.market_cap_usd ?? null,
      companies: sector.overview?.companies_count ?? null,
      industries: sector.overview?.industries_count ?? null,
      employees: sector.overview?.employee_count ?? null,
      description: sector.overview?.description ?? null,
    })),
  };
}

// ---------------------------------------------------------------------------
// `/markets/sectors/{key}` et `/markets/industries/{key}`
// ---------------------------------------------------------------------------

export function sectorDetailView(payload) {
  const env = envelope(payload);
  if (env.status !== 'ok') return env;
  const data = env.data;
  const companiesBlock = data.top_companies ?? {};
  const industriesBlock = data.industries ?? {};
  const companies = Array.isArray(companiesBlock.companies) ? companiesBlock.companies : [];
  const industries = Array.isArray(industriesBlock.industries) ? industriesBlock.industries : [];
  return {
    ...env,
    key: data.key,
    name: data.name,
    indexSymbol: data.yahoo_index_symbol ?? null,
    overview: data.overview ?? null,
    universeLabel: universeLabel(env.universe),
    sourceKindLabel: sourceKindLabel(env.sourceKind),
    companies: {
      n: companiesBlock.n ?? companies.length,
      // `expectsOne: false` : cinquante sociétés sur 861, la somme NE DOIT PAS
      // valoir 1. Le compléter mentalement à 100 % surestimerait la
      // concentration du secteur de 8 à 24 points selon le secteur.
      weights: weightsSumCheck(companiesBlock.weights_sum, { expectsOne: false }),
      basis: weightBasisLabel(companiesBlock.weight_basis),
      marketBasis: companiesBlock.weight_in_market_basis ?? null,
      rows: companies,
    },
    industries: {
      n: industriesBlock.n ?? industries.length,
      weights: weightsSumCheck(industriesBlock.weights_sum),
      basis: weightBasisLabel(industriesBlock.weight_basis),
      rows: industries,
    },
    etfs: Array.isArray(data.top_etfs) ? data.top_etfs : [],
    funds: Array.isArray(data.top_mutual_funds) ? data.top_mutual_funds : [],
  };
}

export function industryView(payload) {
  const env = envelope(payload);
  if (env.status !== 'ok') return env;
  const data = env.data;
  const companiesBlock = data.top_companies ?? {};
  return {
    ...env,
    key: data.key,
    name: data.name,
    sectorKey: data.sector_key ?? null,
    sectorName: data.sector_name ?? null,
    overview: data.overview ?? null,
    universeLabel: universeLabel(env.universe),
    sourceKindLabel: sourceKindLabel(env.sourceKind),
    companies: {
      n: companiesBlock.n ?? 0,
      weights: weightsSumCheck(companiesBlock.weights_sum, { expectsOne: false }),
      basis: weightBasisLabel(companiesBlock.weight_basis),
      rows: Array.isArray(companiesBlock.companies) ? companiesBlock.companies : [],
    },
    // L'objectif de cours est relayé TEL QUEL à côté du dernier cours, et
    // jamais transformé en « potentiel de +26 % » : cet écart serait un
    // verdict fabriqué ici à partir d'un chiffre de tiers.
    topPerforming: Array.isArray(data.top_performing_companies)
      ? data.top_performing_companies
      : [],
    topGrowth: Array.isArray(data.top_growth_companies) ? data.top_growth_companies : [],
  };
}

// ---------------------------------------------------------------------------
// `/markets/valuation-history`
// ---------------------------------------------------------------------------

/**
 * Quatre séries mensuelles depuis 1871, avec les estimations DISTINGUÉES.
 *
 * Trois points de contrat, tous portés par le payload :
 *
 * 1. **Les séries arrivent du plus récent au plus ancien.** Un graphique se
 *    lit de gauche à droite dans le sens du temps : on inverse ici, une fois,
 *    plutôt que dans chaque composant.
 * 2. **`is_estimate` marque la valeur COURANTE PROVISOIRE**, pas une
 *    prévision (0 point sur le CAPE, 3 sur le P/E au 2026-09-18). Le back les
 *    EXCLUT de la distribution — une histoire faite de valeurs provisoires ne
 *    décrit pas l'histoire — donc le percentile servi ne les compte pas, et
 *    le point courant doit se lire comme provisoire quand il l'est.
 * 3. **La première ligne de la page n'est pas un point de la série** : elle
 *    porte la date du jour et duplique le mois courant. Le back la sort sous
 *    `current`, séparément, et on la rend séparément.
 *
 * `n_full_series` et `n_served` ne mesurent pas la même chose : le percentile
 * porte sur l'histoire COMPLÈTE, la courbe sur ce qui a été servi. Les
 * confondre ferait lire un percentile comme calculé sur la fenêtre affichée.
 */
/**
 * Une valeur de la valorisation du marché, avec l'unité SERVIE (F166, Z1-13 et
 * Z6-7 de l'audit du 2026-12-25) : `percent` pour les deux rendements du
 * S&P 500 (déjà en pour cent, 1,23 = 1,23 %), `ratio` pour le CAPE et le P/E.
 * Avant, tout passait par un nombre nu : « 1,23 » à côté d'un CAPE « 39,85 ».
 * Une unité inconnue reste un nombre nu, sans suffixe deviné.
 */
export function valuationValueText(value, unit) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '—';
  if (unit === 'percent') return `${formatNumber(value, 2)} %`;
  if (unit === 'ratio') return `${formatNumber(value, 2)} ×`;
  return formatNumber(value, 2);
}

export function valuationSeriesView(block) {
  if (!block) return null;
  const rows = Array.isArray(block.series) ? [...block.series] : [];
  // Du plus ancien au plus récent : le back sert l'inverse.
  rows.sort((a, b) => String(a.month).localeCompare(String(b.month)));
  const position = block.position_in_full_history ?? null;
  return {
    key: block.key,
    label: block.label,
    unit: block.unit ?? null,
    note: block.note ?? null,
    current: block.current ?? null,
    currentIsEstimate: Boolean(block.current?.is_estimate),
    position,
    estimatesInFullSeries: block.estimates_in_full_series ?? 0,
    nFullSeries: block.n_full_series ?? null,
    nServed: block.n_served ?? rows.length,
    // Deux séries pour recharts : la courbe entière, et les seuls points
    // estimés. Une valeur estimée noyée dans la même courbe qu'une valeur
    // définitive serait indiscernable à l'œil.
    series: rows.map((row) => ({
      month: row.month,
      date: row.date,
      value: row.is_estimate ? null : row.value,
      estimate: row.is_estimate ? row.value : null,
      isEstimate: Boolean(row.is_estimate),
    })),
    estimateMonths: rows.filter((row) => row.is_estimate).map((row) => row.month),
    servedFirstMonth: rows.length ? rows[0].month : null,
    servedLastMonth: rows.length ? rows[rows.length - 1].month : null,
  };
}

export function valuationHistoryView(payload) {
  const env = envelope(payload);
  if (env.status !== 'ok') return env;
  const data = env.data;
  const keys = Object.keys(data);
  return {
    ...env,
    keys,
    series: Object.fromEntries(keys.map((key) => [key, valuationSeriesView(data[key])])),
    params: payload.params ?? null,
    // Le dénominateur de ces ratios, mesuré par le BEA, vit ailleurs : sans
    // lui, un P/E qui monte ne se distingue pas d'un bénéfice qui baisse. Le
    // back sert le renvoi ; on le rend plutôt que de le taire.
    corporateProfits: payload.corporate_profits ?? null,
    sourceKindLabel: sourceKindLabel(env.sourceKind),
  };
}

/**
 * Un percentile est une COORDONNÉE, jamais un verdict.
 *
 * Un CAPE au 98,98ᵉ percentile de son histoire est au 98,98ᵉ percentile de
 * son histoire. Ni « cher », ni « bon marché », ni un point d'entrée : le mot
 * qui manque ici est volontairement absent, et `check:discovery` le vérifie.
 */
export function percentileLabel(position) {
  if (!position || typeof position.percentile !== 'number') return null;
  return `${formatNumber(position.percentile, 2)}ᵉ percentile de son histoire`;
}

// ---------------------------------------------------------------------------
// `/search` — trouver, et surtout CHOISIR la place
// ---------------------------------------------------------------------------

/**
 * Résultats groupés PAR SOCIÉTÉ, avec `is_us_listing` par ligne.
 *
 * **Le biais mesuré doit être visible.** Sept requêtes sur vingt placent
 * l'ADR américain AVANT la cotation d'origine : Rio Tinto (`RIO` avant
 * `RIO.L`), Toyota, TSMC, Santander, ASML, Sanofi. Ce n'est pas une erreur de
 * la source, c'est son classement, orienté audience américaine — mais un
 * appelant qui prend le premier résultat prend l'ADR sans le savoir, et un
 * ADR n'a ni la même devise, ni la même liquidité, ni le même ratio que
 * l'action sous-jacente.
 *
 * Le groupement met les places côte à côte et laisse le choix à l'appelant,
 * qui le fait en VOYANT les options. Il se fait sur (nom, secteur,
 * industrie) — la source ne donne aucun identifiant d'émetteur — donc c'est
 * une HEURISTIQUE, et `grouping` la nomme. Le contre-exemple est rassurant :
 * « Santander » rend trois entités du même secteur sous trois noms
 * différents, qui restent séparées.
 *
 * **Aucun ISIN n'est servi et c'est délibéré.** La seule source disponible
 * rend l'ISIN d'une AUTRE société quand elle ne trouve pas le ticker exact
 * (ASML.AS → ISIN argentin, MC.PA → ISIN canadien), et ces faux ISIN passent
 * leur propre clé de contrôle. L'absence est NOMMÉE par ligne
 * (`isin_unavailable_reason`) pour que personne ne la comble en croyant boucher
 * un trou.
 */
export function searchView(payload) {
  const env = envelope(payload);
  if (env.status !== 'ok') return env;
  const data = env.data;
  const byName = data.by_name ?? {};
  const matches = Array.isArray(byName.matches) ? byName.matches : [];

  const groups = matches.map((match) => {
    const listings = Array.isArray(match.listings) ? match.listings : [];
    const firstIndex = listings.findIndex((row) => row.is_us_listing);
    const firstNonUs = listings.findIndex((row) => row.is_us_listing === false);
    return {
      name: match.name,
      sector: match.sector ?? null,
      industry: match.industry ?? null,
      quoteType: match.quote_type ?? null,
      listings,
      usCount: listings.filter((row) => row.is_us_listing).length,
      // Le biais, MESURÉ sur cette réponse-ci et pas déclaré en général :
      // une cotation américaine arrive avant une cotation d'origine.
      usListedFirst: firstIndex !== -1 && firstNonUs !== -1 && firstIndex < firstNonUs,
    };
  });

  return {
    ...env,
    query: data.query ?? null,
    grouping: byName.grouping ?? null,
    nMatches: byName.n_matches ?? groups.length,
    nListings: byName.n_listings ?? groups.reduce((sum, g) => sum + g.listings.length, 0),
    groups,
    // `by_symbol` est une recherche par PRÉFIXE de symbole, pas par
    // pertinence : `RIO` y rend `RIOT` (Riot Platforms) au 2ᵉ rang. Les deux
    // voies ne sont JAMAIS fusionnées — un tri commun devrait inventer un
    // rang entre deux scores incomparables. Servie à part, sous son propre
    // titre, ou pas du tout.
    bySymbol: Array.isArray(data.by_symbol) ? data.by_symbol : [],
    adrBiasDetected: groups.some((group) => group.usListedFirst),
    isinPolicy: env.isinPolicy,
  };
}

// ---------------------------------------------------------------------------
// `/markets/sector-fundamentals`
// ---------------------------------------------------------------------------

/**
 * Distribution complète de chaque secteur, pour comparer les secteurs.
 *
 * **La route la plus chère à froid : jusqu'à douze cadres SEC** pour l'année
 * demandée ET la précédente (la comparaison d'effectifs). Mesuré à 7,8 s le
 * 2026-09-18 sur un cache déjà chaud côté relative-valuation. D'où le
 * chargement au défilement et une requête à la fois côté écran.
 *
 * Quatre limites, toutes SERVIES et toutes rendues :
 *
 * 1. `us-gaap` seulement — `ifrs-full` n'existe pas dans l'index des cadres.
 *    Ce n'est pas un trou de couverture, c'est l'absence de la taxonomie.
 * 2. Aucun cours, donc aucun multiple sectoriel. Ce bloc dit ce que les
 *    sociétés FONT de leur trésorerie, pas ce qu'elles coûtent.
 * 3. Le secteur vient de l'univers par CIK → ticker : 4 083 émetteurs
 *    rattachés sur 6 564. Les autres sont ABSENTS, jamais répartis au prorata.
 * 4. **Un exercice en cours n'est pas comparable à un exercice clos.** Un
 *    cadre annuel se remplit pendant un an et les manquants sont ceux qui
 *    déposent TARD, pas un échantillon au hasard. `ratio_vs_previous_year`
 *    chiffre l'écart (0,9535 mesuré sur 2025).
 *
 * Un secteur de moins de vingt sociétés garde son `n` et ses bornes mais perd
 * ses quartiles, avec `reason` — refuser en silence laisserait croire que le
 * secteur n'existe pas.
 */
export function sectorFundamentalsView(payload, metricKey = null) {
  if (!payload) return { status: 'loading' };
  if (payload.source === 'none' || !payload.data) {
    return {
      status: 'unavailable',
      reason: payload.unavailable_reason ?? null,
      reasonLabel: unavailableLabel(payload.unavailable_reason),
    };
  }
  const data = payload.data;
  const metrics = data.metrics ?? {};
  const keys = Object.keys(metrics);
  const selected = metricKey && metrics[metricKey] ? metricKey : keys[0] ?? null;
  const block = selected ? metrics[selected] : null;
  if (!block) return { status: 'empty', keys, year: data.year ?? null };

  const sectors = Array.isArray(block.sectors) ? block.sectors : [];
  return {
    status: 'ok',
    source: payload.source ?? null,
    year: block.year ?? data.year ?? null,
    taxonomy: block.taxonomy ?? data.taxonomy ?? null,
    keys,
    selected,
    definition: block.definition ?? null,
    periodAnnual: block.period_annual ?? null,
    framesRequested: block.frames_requested ?? null,
    completeness: block.frame_completeness ?? null,
    limitations: block.limitations ?? null,
    nSectors: block.n_sectors ?? sectors.length,
    nSectorsWithMedian: block.n_sectors_with_median ?? null,
    // Triés par médiane décroissante, les secteurs sans médiane en DERNIER —
    // `nullslast` côté écran, comme le back le fait côté SQL : une médiane
    // absente n'est ni la plus grande ni la plus petite.
    sectors: [...sectors].sort((a, b) => {
      if (a.median === null && b.median === null) return 0;
      if (a.median === null) return 1;
      if (b.median === null) return -1;
      return b.median - a.median;
    }),
    withoutQuartiles: sectors.filter((row) => row.median === null),
  };
}

/** Effectif d'un cadre, rapporté à l'année précédente. */
export function completenessLabel(completeness) {
  if (!completeness || typeof completeness.ratio_vs_previous_year !== 'number') return null;
  return `${formatPercent(completeness.ratio_vs_previous_year, {
    alreadyPercent: false,
    decimals: 1,
    withSign: false,
  })} de l’effectif de l’exercice précédent`;
}

/** Capitalisation d'un secteur, abrégée, en dollars nommés. */
export function formatSectorCap(value) {
  return formatLargeNumber(value, '$');
}
