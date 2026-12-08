/**
 * Libellés de la page Portefeuille — table-driven, comme `markets/labels.js`,
 * `macro/labels.js` et `smart-money/labels.js`.
 *
 * Les clés viennent du vocabulaire fermé du back. Une clé inconnue ne doit
 * jamais atteindre l'écran : la fonction rend `null`, et l'appelant n'affiche
 * rien plutôt qu'un identifiant machine.
 */

// `market_state` de yfinance, servi par ligne dans `/portfolio/summary`. Il
// dit ce que vaut l'horodatage du prix : en séance, le prix bouge encore ;
// hors séance, il est figé sur la dernière transaction. La table vit dans
// `utils/marketState.js` depuis F96 : la Watchlist et la fiche synthèse la
// lisent aussi.
export { MARKET_STATES, marketStateLabel } from '../../utils/marketState.js';

// `fx_source` : d'où vient le taux qui convertit la page en euros. Les deux
// endpoints portefeuille n'utilisent pas la même source, et c'est voulu —
// `/summary` valorise au marché de l'instant, `/risk` mesure sur une série de
// clôtures reproductible. Nommer la source est ce qui rend l'écart lisible au
// lieu de le laisser deviner.
export const FX_SOURCES = {
  yfinance: 'spot yfinance',
  ECB: 'fixing BCE',
};

export function fxSourceLabel(source) {
  if (!source) return null;
  return FX_SOURCES[source] ?? null;
}

// `fx_rate_source` d'une transaction : d'où vient le change ENREGISTRÉ sur la
// ligne (back D62-2). `auto` est celui des lignes antérieures, dont la source
// n'a pas été notée : le dire, ne pas lui en prêter une.
export const FX_RATE_SOURCES = {
  auto_bce: {
    label: 'BCE',
    title:
      'Taux de référence de la Banque centrale européenne : celui du jour de l’opération, ou le dernier publié avant.',
  },
  auto_cours: {
    label: 'cours du moment',
    title: 'Cours au moment de la saisie : le taux BCE du jour n’était pas publié.',
  },
  manual: { label: 'saisi', title: 'Taux fourni avec la transaction.' },
  auto: {
    label: 'auto',
    title: 'Taux rempli automatiquement ; sa source n’a pas été notée.',
  },
};

export function fxRateSource(source) {
  if (!source) return null;
  return FX_RATE_SOURCES[source] ?? null;
}

// `base_currency` de `/portfolio/risk`. La page est en euros, la mesure de
// risque est en dollars : le dire est tout l'objet de l'item.
export const BASE_CURRENCIES = {
  USD: 'dollars',
  EUR: 'euros',
};

export function baseCurrencyLabel(code) {
  if (!code) return null;
  return BASE_CURRENCIES[code] ?? null;
}

// `price_source` : de quel champ yfinance sort le prix affiché. Sert à
// expliquer un `price_priced_at` NUL — le back ne date pas une clôture de la
// veille par `regularMarketTime`, qui horodate la séance en cours. Sans ce
// libellé, l'absence d'heure se lirait comme une donnée manquante alors
// qu'elle dit « ce prix n'est pas celui d'aujourd'hui ».
export const PRICE_SOURCES = {
  regularMarketPrice: null, // prix de séance : c'est l'horodatage qui parle
  currentPrice: null,
  regularMarketPreviousClose: 'clôture précédente',
  previousClose: 'clôture précédente',
};

export function priceSourceLabel(source) {
  if (!source) return null;
  return PRICE_SOURCES[source] ?? null;
}

// `cash_unavailable_reason` de `/portfolio/summary`. La raison est ce qui fait
// la différence entre « ce compte est vide » et « ce compte n'est pas
// calculable » — deux phrases que `0,00 €` confondrait.
//
// **LA TABLE A CHANGÉ DE CONTENU AVEC LE BACK v10.** Elle ne portait qu'une
// clé, `unrepresentable_movements`, et le back a SUPPRIMÉ cette raison en même
// temps que sa garde : tous les mouvements réels sont désormais représentables,
// et le solde est servi. Les trois raisons qui restent ne DÉCLARENT plus un
// manque de modèle, elles MESURENT — c'est ce qui les rend traduisibles en une
// phrase qui dit quoi faire.
//
// Une clé inconnue rend `null`, et l'écran n'affiche alors aucune raison : une
// raison absente se remarque, un identifiant machine affiché tel quel ne se
// corrige jamais.
export const CASH_UNAVAILABLE_REASONS = {
  // Une poche en devise est non nulle et le taux du jour manque. Le solde n'est
  // pas amputé de cette poche : il n'est pas servi du tout.
  fx_unknown: 'taux de change indisponible',
  // Aucun versement : rien qui ressemble à un compte alimenté. La raison la
  // plus ancienne du module, conservée — elle redevient la bonne sur un
  // portefeuille neuf.
  no_deposit_recorded: 'aucun versement enregistré',
  // On ne dépense pas des liquidités qu'on n'a pas : un solde négatif PROUVE
  // qu'un mouvement manque à la saisie, sans jamais prouver l'inverse.
  negative_computed_balance: 'solde négatif : un mouvement manque',
};

export function cashUnavailableReasonLabel(reason) {
  if (!reason) return null;
  return CASH_UNAVAILABLE_REASONS[reason] ?? null;
}

// `totals.all_lines.unavailable_reason` de `/portfolio/summary` (back D131).
export const ALL_LINES_REASONS = {
  fx_unknown: 'une opération n’a pas de taux de change enregistré',
  no_valuation: 'une ligne détenue n’est pas valorisée',
  no_cash_flow: 'aucun achat ni vente saisi',
};

export function allLinesReasonLabel(reason) {
  if (!reason) return null;
  return ALL_LINES_REASONS[reason] ?? null;
}

// `open_positions[].valuation_unavailable_reason` de `/portfolio/summary` (back
// D137, `v17` ; D140, `v19`). `short` tient dans une cellule, `long` finit une phrase.
export const UNVALUED_REASONS = {
  split_plan_unavailable: {
    short: 'divisions d’actions non lues',
    long: 'ses divisions d’actions n’ont pas pu être lues ; la quantité et le prix de revient affichés sont ceux des ordres saisis, sans correction',
  },
  price_unavailable: { short: 'cours non reçu', long: 'son cours n’a pas été reçu' },
  fx_unavailable: {
    short: 'taux de change non reçu',
    long: 'le taux de change qui la convertit en euros n’a pas été reçu',
  },
  // Back D140, `v19`. Le plan de divisions EST lu (la quantité est corrigée),
  // mais le cours ne change pas d'échelle à l'heure de la division : au premier
  // échange (mesuré le 2026-12-08, `0SZ.F` sans échange de la journée).
  split_scale_unknown: {
    short: 'en attente du premier échange après une division',
    long: 'le titre divise ou vient de diviser ses actions, et aucun échange ne prouve encore que son cours et la quantité détenue sont à la même échelle ; sa valeur revient au premier échange après la division',
  },
};

// Une raison ajoutée au back sans passer ici : le manque est dit, pas le code.
export const UNVALUED_UNKNOWN = { short: 'raison non précisée', long: 'raison non précisée' };

// `UNREPRESENTABLE_MOVEMENTS` et `unrepresentableMovementLabel` ont été
// SUPPRIMÉS ici, parce que le champ qu'ils traduisaient a disparu du payload.
// Le back a retiré `cash_diagnostics.unrepresentable_movements` avec sa garde
// (PR back #86) : les conversions de devise se font sur le compte personnel du
// détenteur, hors du compte de courtage, donc une conversion s'y lit comme une
// paire retrait/versement de types existants. Il n'y avait rien à représenter
// de plus. Les garder aurait laissé une table qui ne traduit plus rien.

// `calendar_rule` — servi par `/history` ET par `/benchmark`, qui LIT le
// calendrier du premier. Les deux valent `union`, et c'est ce qui autorise à
// superposer les deux courbes sur un même axe.
export const CALENDAR_RULES = {
  union: 'calendrier union',
  intersection: 'calendrier intersection',
};

export function calendarRuleLabel(rule) {
  if (!rule) return null;
  return CALENDAR_RULES[rule] ?? null;
}

// `stale_price_policy` de `/history`.
export const STALE_PRICE_POLICIES = {
  carry_forward: 'report de la dernière clôture connue',
};

export function stalePricePolicyLabel(policy) {
  if (!policy) return null;
  return STALE_PRICE_POLICIES[policy] ?? null;
}

// `price_series` : les deux endpoints demandent des séries OPPOSÉES au même
// fournisseur, et ce n'est pas une incohérence. `/history` veut ce que la ligne
// VALAIT (ajusté des splits seulement), `/benchmark` ce que l'argent a
// RAPPORTÉ (rendement total). Nommer les deux est ce qui rend l'écart lisible.
export const PRICE_SERIES = {
  close_split_adjusted_only: 'clôtures ajustées des splits seulement',
  close_total_return: 'clôtures en rendement total',
};

export function priceSeriesLabel(series) {
  if (!series) return null;
  return PRICE_SERIES[series] ?? null;
}

// `fx_rule` : la règle de sélection du taux, servie plutôt que déduite.
export const FX_RULES = {
  backward_lookup: 'taux cherché vers l’arrière uniquement',
};

export function fxRuleLabel(rule) {
  if (!rule) return null;
  return FX_RULES[rule] ?? null;
}

// `method` de `/benchmark`.
export const BENCHMARK_METHODS = {
  same_cash_flows_same_dates: 'mêmes montants, mêmes dates',
};

export function benchmarkMethodLabel(method) {
  if (!method) return null;
  return BENCHMARK_METHODS[method] ?? null;
}

// `unavailable_reason` de `/history` et de `/benchmark`. Le back répond 200
// avec `points: []` — c'est un FAIT, pas une panne, et le message doit le dire
// sans inviter à retenter.
export const SERIES_UNAVAILABLE_REASONS = {
  no_transaction: 'aucune transaction saisie : il n’y a rien à tracer.',
  no_price_series: 'aucune série de prix n’a répondu pour les lignes détenues.',
  no_fx_series: 'aucune série de change n’a répondu sur la période.',
  no_cash_flow: 'aucun flux à rejouer : il n’y a rien à comparer.',
  fx_unknown:
    'un flux n’est pas convertible en euros : la comparaison est refusée entière plutôt qu’amputée.',
  no_valuation: 'Non calculé : une ligne détenue n’est pas valorisée.',
};

export function seriesUnavailableReasonLabel(reason) {
  if (!reason) return null;
  return SERIES_UNAVAILABLE_REASONS[reason] ?? null;
}

// `transaction_type` : le vocabulaire fermé du back (`TRANSACTION_TYPES`).
// Une clé inconnue rend `null` — l'écran affiche « — » plutôt qu'un
// identifiant machine, et un type ajouté au back sans passer ici se remarque
// tout de suite. C'est exactement ce qui vient de se produire : `WITHDRAWAL`
// est arrivé côté back (PR #84) et la table rendait le tiret, indiscernable
// d'une absence de valeur.
//
// **L'ORDRE DES CLÉS EST L'ORDRE DU MENU.** `TransactionForm` construit son
// `<select>` par `Object.entries` de cette table : le retrait se place donc
// après le versement, à côté du mouvement dont il est le miroir, et non en
// tête où il serait le premier choix offert.
//
// Les deux jambes d'un change (F33, back `#656`) ferment le menu : une ligne
// par devise, et le sens est dans le mot, comme pour versement et retrait. Un
// type que le back ne sert pas reste hors de la table : il serait refusé en 422.
export const TRANSACTION_TYPES = {
  BUY: 'Achat',
  SELL: 'Vente',
  DIVIDEND: 'Dividende',
  DEPOSIT: 'Versement',
  WITHDRAWAL: 'Retrait',
  FX_CONVERSION_OUT: 'Change — sortie',
  FX_CONVERSION_IN: 'Change — entrée',
};

export function transactionTypeLabel(type) {
  if (!type) return null;
  return TRANSACTION_TYPES[type] ?? null;
}

// `unavailable_reason` de `/portfolio/watchlist`, servi par LIGNE. Vocabulaire
// fermé du back (`app/services/watchlist.py`), qui n'en porte qu'une valeur à
// ce jour.
//
// Une ligne qui la porte n'est PAS en erreur : elle est servie, avec ses six
// colonnes à `null` et cette raison à côté. Le back refuse de la faire
// disparaître — un favori qu'on ne voit plus est indiscernable d'un favori
// qu'on a perdu — et mesure que 12 symboles sur 60 tirés de l'univers ne
// rendent aucune séance. Ce n'est donc pas un cas de bord.
//
// Clé inconnue → `null`, comme partout ici : l'écran montre alors ses tirets
// sans inventer de phrase, et une valeur ajoutée au back sans passer par cette
// table se remarque au lieu de s'afficher en identifiant machine.
export const WATCHLIST_UNAVAILABLE_REASONS = {
  no_price_series: 'aucune série de prix n’est servie pour ce titre.',
};

export function watchlistUnavailableReasonLabel(reason) {
  if (!reason) return null;
  return WATCHLIST_UNAVAILABLE_REASONS[reason] ?? null;
}

// `price_series` de `/portfolio/watchlist` est le MÊME vocabulaire que celui
// de `/history` et `/benchmark` : `priceSeriesLabel` plus haut le couvre déjà,
// et en ajouter une seconde table ferait deux vérités pour une seule clé. La
// conséquence — des rendements de PRIX, pas des rendements totaux — est portée
// par la `note` que le back sert avec le payload, et que l'écran affiche.

// ---------------------------------------------------------------------------
// LE SECTEUR — les onze valeurs de GICS niveau 1, et la part NON CLASSÉE
// ---------------------------------------------------------------------------
//
// La taxonomie est SERVIE par les deux payloads (`gics_sector_level_1`), jamais
// devinée, et elle est FERMÉE : onze secteurs, tous mesurés présents dans
// l'univers du back. Cette table les couvre donc en entier.
//
// `null` n'est pas une douzième valeur : c'est un titre NON CLASSÉ. Il porte son
// propre libellé, en minuscules, pour qu'il ne se lise pas comme un nom de
// secteur dans une légende.
export const SECTOR_LABELS = {
  Energy: 'Énergie',
  Materials: 'Matériaux',
  Industrials: 'Industrie',
  'Consumer Discretionary': 'Consommation discrétionnaire',
  'Consumer Staples': 'Consommation de base',
  'Health Care': 'Santé',
  Financials: 'Finance',
  'Information Technology': 'Technologies de l’information',
  'Communication Services': 'Services de communication',
  Utilities: 'Services aux collectivités',
  'Real Estate': 'Immobilier',
};

// Le mot de la part non classée, et il est le MÊME partout : dans la colonne du
// tableau, dans la légende du portefeuille et dans celle de la watchlist. Deux
// formulations pour un seul état feraient douter qu'il s'agit du même.
export const UNCLASSIFIED_LABEL = 'non classé';

/**
 * Le libellé d'un secteur. `null` rend « non classé » — jamais une chaîne vide,
 * jamais « — » : un tiret dans une légende se confond avec une donnée
 * indisponible, alors qu'ici la donnée est parfaitement connue et c'est le
 * CLASSEMENT qui manque.
 *
 * Un nom hors table est rendu TEL QUEL, et c'est la seule table de ce fichier
 * qui le fait. La règle du dépôt — une clé inconnue n'affiche rien — protège
 * contre l'affichage d'un identifiant machine (`BREADTH_UP`, `no_price_series`) ;
 * ici la clé est déjà un nom lisible, et l'escamoter retirerait une tranche d'un
 * total qui doit sommer à 100 %. Un secteur inattendu doit se VOIR, pas
 * disparaître.
 */
export function sectorLabel(sector) {
  if (!sector) return UNCLASSIFIED_LABEL;
  return SECTOR_LABELS[sector] ?? sector;
}

// Le nom de la taxonomie est servi par les deux payloads. Il ne s'affiche pas
// brut : `gics_sector_level_1` est un identifiant machine, et c'est exactement
// ce que ces tables existent pour arrêter. Clé inconnue → `null`, et la phrase
// de provenance se tait plutôt que de le laisser filer.
export const SECTOR_TAXONOMIES = {
  gics_sector_level_1: 'GICS niveau 1',
};

export function taxonomyLabel(taxonomy) {
  if (!taxonomy) return null;
  return SECTOR_TAXONOMIES[taxonomy] ?? null;
}

// D'où sort le secteur. Même règle : `universe` est le nom d'une table côté
// back, pas un mot d'écran. Clé inconnue → `null`, et la phrase de provenance
// nomme alors la taxonomie sans prétendre à une source.
export const SECTOR_SOURCES = {
  universe: 'univers',
};

export function sectorSourceLabel(source) {
  if (!source) return null;
  return SECTOR_SOURCES[source] ?? null;
}
