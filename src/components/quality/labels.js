// Libellés de l'onglet Qualité — table, jamais en ligne.
//
// Vocabulaire fermé de `app/services/quality_scores.py` (back PR #103,
// `docs/quality-scores.md`). Une clé inconnue rend `null` : le composant
// affiche le statut seul, jamais le code machine.
//
// ## Aucun mot de verdict
//
// Les scores sont des scores de LITTÉRATURE. Le back sert la position d'un
// chiffre par rapport à un seuil publié dans un vocabulaire descriptif, et
// cet écran le garde descriptif : « au-dessus du seuil de référence », jamais
// un mot qui qualifierait l'émetteur. `scripts/check-risk-quality.mjs`
// verrouille l'absence de ces mots dans les tables ci-dessous.

import { SPLIT_PENDING, SPLIT_PENDING_SHORT, TRUNCATED_PRICES, TRUNCATED_PRICES_SHORT } from '../../utils/truncatedHistory.js';

export const STATUS_LABELS = {
  computed: 'calculé',
  partial: 'partiel',
  missing_inputs: 'poste manquant',
  undefined: 'non défini',
  not_applicable: 'sans objet',
};

export function statusLabel(status) {
  if (!status) return null;
  return STATUS_LABELS[status] ?? null;
}

// Pourquoi un score n'a pas de valeur. Phrases complètes : elles s'affichent
// sous le « — ».
export const QUALITY_REASONS = {
  not_applicable_to_unclassified_balance_sheet:
    'Bilan non classé : l’émetteur ne distingue pas l’actif et le passif courants (banques, assureurs, une partie des foncières). Ce score les exige ; seul le DuPont à 3 facteurs, décomposition standard du ROE bancaire, est calculé.',
  outside_calibration_population_use_z_double_prime:
    'Le Z d’origine a été estimé sur des industriels cotés (SIC 2000-3999) et cet émetteur n’en fait pas partie. Le Z″, qui ne dépend ni du secteur ni du cours, est la version applicable.',
  sic_unavailable:
    'Code SIC illisible : l’appartenance à la population d’estimation ne peut pas être vérifiée.',
  foreign_private_issuer_adr_ratio_unknown:
    'Émetteur étranger (20-F) coté en ADR : le ratio ADR n’est pas publié, la capitalisation ne peut pas être reconstituée.',
  quote_currency_differs_from_presentation_currency:
    'La devise de cotation diffère de la devise des comptes : aucune conversion n’est faite, la capitalisation n’est donc pas calculée.',
  no_close_near_fiscal_year_end:
    'Aucune clôture boursière dans les 7 jours précédant la fin d’exercice.',
  market_data_not_loaded:
    'Cours de bourse non chargés pour cet émetteur (voir la provenance du prix).',
  no_domestic_share_count:
    'Déposant étranger (20-F / 40-F) : le cours est celui d’un ADR dont le ratio est inconnu, la capitalisation ne peut pas être calculée.',
  no_period_end_share_count:
    'Ce déposant américain (10-K) ne publie pas de total d’actions à la clôture de l’exercice : la capitalisation ne peut pas être calculée.',
  share_count_filed_is_issued_shares:
    'La société a déposé ses actions émises, rachetées comprises, à la place de ses actions en circulation : ce nombre est faux, il est retiré et rien ne le remplace.',
  price_history_truncated: TRUNCATED_PRICES,
  split_not_yet_in_price_series: SPLIT_PENDING,
  price_source_unavailable: 'La source de cours n’a pas répondu.',
  price_source_not_configured: 'Source de cours non configurée sur le serveur.',
  no_price_history: 'Aucun historique de cours servi par la source.',
  non_positive_equity:
    'Fonds propres nuls ou négatifs : le ratio n’est pas défini (une perte sur des fonds propres négatifs donnerait un ROE positif).',
  non_positive_revenue: 'Chiffre d’affaires nul ou négatif : le ratio n’est pas défini.',
  non_positive_assets: 'Actif total nul ou négatif : le ratio n’est pas défini.',
  non_positive_liabilities: 'Passif total nul ou négatif : le ratio n’est pas défini.',
  non_positive_current_liabilities:
    'Passif courant nul ou négatif : le ratio de liquidité n’est pas défini.',
  non_positive_shares: 'Nombre d’actions nul ou négatif : la variation n’est pas définie.',
  non_positive_invested_capital:
    'Capital investi nul ou négatif : le ROIC n’est pas défini (le montant reste affiché).',
  non_positive_pretax_or_operating_income:
    'Résultat avant impôt ou résultat opérationnel nul ou négatif : sur une perte, le rapport de deux négatifs donnerait une « charge d’intérêts » positive et fausse. Le DuPont à 3 facteurs reste calculé.',
  tax_rate_undefined_non_positive_pretax_income:
    'Résultat avant impôt nul ou négatif : aucun taux d’impôt n’a de sens, et aucun taux légal n’est substitué.',
  // Bloc `solvency` (back #259, R3-1).
  non_positive_ebitda:
    'EBITDA nul ou négatif : rapporter une dette à un EBITDA négatif donnerait un multiple négatif sans signification. Les montants restent affichés.',
  non_positive_interest_expense:
    'Charge d’intérêts nulle ou négative : la couverture des intérêts n’est pas définie.',
  current_debt_components_without_total:
    'Deux composantes de dette courante publiées sans total : les additionner risquerait de compter deux fois la même dette.',
  current_debt_not_reported:
    'Aucune dette courante publiée — ne rien publier n’est pas publier zéro.',
  current_debt_basis_changed:
    'La dette courante n’est pas publiée sous le même poste les deux années : la variation mesurerait le changement de poste.',
  split_plan_unavailable:
    'Plan de splits indisponible : les nombres d’actions des deux exercices ne peuvent pas être ramenés dans la même base.',
  foreign_private_issuer_share_basis_unknown:
    'Émetteur étranger (20-F) : la base du nombre d’actions publié est inconnue.',
  fiscal_period_end_unknown: 'Date de fin d’exercice inconnue.',
};

// `non_positive_denominator:dsri,gmi` (Beneish) porte ses variables après le
// deux-points : on les lit, on ne les invente pas.
export function qualityReasonLabel(reason) {
  if (!reason) return null;
  if (reason.startsWith('non_positive_denominator:')) {
    const vars = reason
      .slice('non_positive_denominator:'.length)
      .split(',')
      .map((v) => BENEISH_VARIABLES[v.trim()]?.short)
      .filter(Boolean);
    if (vars.length === 0) return null;
    return `Dénominateur nul ou négatif pour ${vars.join(', ')} : le score n’est pas défini.`;
  }
  return QUALITY_REASONS[reason] ?? null;
}

// Position d'un chiffre par rapport aux seuils PUBLIÉS. Descriptif, rien de
// plus, et sans couleur sémantique à l'affichage.
export const POSITION_LABELS = {
  below_lower_reference_threshold: 'sous le seuil bas de référence',
  between_reference_thresholds: 'entre les deux seuils de référence',
  above_upper_reference_threshold: 'au-dessus du seuil haut de référence',
  above_reference_threshold: 'au-dessus du seuil de référence',
  at_or_below_reference_threshold: 'au seuil de référence ou en dessous',
};

export function positionLabel(position) {
  if (!position) return null;
  return POSITION_LABELS[position] ?? null;
}

// UNE SEULE TABLE DE TAXONOMIES, IMPORTÉE, JAMAIS RECOPIÉE.
//
// Elle existait ici en deux entrées et le back en sert trois depuis qu'il
// répond hors US : `yfinance-normalised` y rendait `null`, et l'en-tête de
// l'onglet affichait « Comptes — · devise de présentation EUR » sur ASML.AS.
// La leçon est celle de `CURRENCY_SYMBOLS` — une seconde table divergerait au
// premier ajout — d'où le réexport plutôt qu'une copie.
export { TAXONOMY_LABELS } from '../coverage/labels.js';
export { coverageTaxonomyLabel as taxonomyLabel } from '../coverage/labels.js';

export const BALANCE_SHEET_LABELS = {
  classified: 'Bilan classé (actif et passif courants publiés)',
  unclassified: 'Bilan non classé (ni actif ni passif courant publié)',
};

export function balanceSheetLabel(code) {
  if (!code) return null;
  return BALANCE_SHEET_LABELS[code] ?? null;
}

export const MARKET_DATA_REASONS = {
  unclassified_balance_sheet:
    'non demandés : bilan non classé, aucun score calculable ne lit de cours',
  no_domestic_share_count:
    'non demandés : déposant étranger (20-F / 40-F), cours d’un ADR dont le ratio est inconnu, le Z d’origine ne peut pas être calculé',
  no_period_end_share_count:
    'non demandés : déposant américain (10-K) sans total d’actions publié à la clôture de l’exercice, le Z d’origine ne peut pas être calculé',
  share_count_filed_is_issued_shares:
    'non demandés : déposant américain (10-K) dont le nombre d’actions déposé est celui des actions émises, rachetées comprises ; il est retiré, le Z d’origine ne peut pas être calculé',
  price_source_not_configured: 'source de prix non configurée',
  price_source_unavailable:
    'source de prix indisponible : seuls le Z d’origine et le critère d’émission d’actions en dépendent',
  price_history_truncated: `${TRUNCATED_PRICES_SHORT} : seuls le Z d’origine et le critère d’émission d’actions en dépendent`,
  split_not_yet_in_price_series: `${SPLIT_PENDING_SHORT} : seuls le Z d’origine et le critère d’émission d’actions en dépendent`,
  no_price_history: 'aucun historique de cours servi par la source',
  // AJOUTÉ PAR L'OUVERTURE HORS US, et c'est une ÉCONOMIE, pas un manque.
  // Le seul score de cette famille qui lise un cours est l'Altman Z d'ORIGINE,
  // dont la population d'estimation de 1968 est définie par un code SIC — une
  // classification de la SEC, qu'un émetteur sans dépôt n'a pas. Le Z échoue
  // donc avant de demander un prix, et `/quality` hors US ne fait aucun appel
  // de cours. Sans ce libellé, l'en-tête écrivait « non chargés » tout court :
  // le fait était juste, la raison absente.
  altman_z_requires_a_sec_sic_code:
    'non demandés : le seul score qui lise un cours est l’Altman Z d’origine, et sa population d’estimation de 1968 est définie par un code SIC — une classification de la SEC qu’un émetteur sans dépôt n’a pas. Le Z″ (1995), qui ne lit aucun prix, reste calculé',
};

export function marketDataReasonLabel(reason) {
  if (!reason) return null;
  return MARKET_DATA_REASONS[reason] ?? null;
}

/**
 * `market_data.share_basis` — la base du nombre d'actions, DÉCLARÉE par le
 * back au lieu d'être devinée.
 *
 * Les deux chemins sont exactement inverses, et c'est mesuré : le XBRL sert un
 * nombre d'actions dans la base de SON DÉPÔT (le prix doit être remultiplié par
 * les splits postérieurs), Yahoo le RETRAITE dans la base du jour — 24 640 M
 * d'actions servies pour l'exercice NVDA clos le 2024-01-31 quand le 10-K en
 * déclarait 2 464 M. Ce que la déclaration répare : le critère « n'a pas émis
 * d'actions » de Piotroski sortait refusé au motif
 * `foreign_private_issuer_share_basis_unknown`, une justification FAUSSE pour
 * ASML.AS — la cotation d'Amsterdam d'un émetteur néerlandais, pas un
 * certificat américain. La clé est absente du chemin XBRL, qui est inchangé.
 */
export const SHARE_BASIS_LABELS = {
  current_split_base:
    'nombres d’actions retraités dans la base de splits du jour, tel que la source les sert',
};

export function shareBasisLabel(code) {
  if (!code) return null;
  return SHARE_BASIS_LABELS[code] ?? null;
}

export const PRICE_SERIES_LABELS = {
  close_split_adjusted_only: 'clôture ajustée des seuls splits (pas des dividendes)',
};

export function qualityPriceSeriesLabel(series) {
  if (!series) return null;
  return PRICE_SERIES_LABELS[series] ?? null;
}

export const CURRENT_DEBT_BASIS = {
  debt_current: 'total de la dette courante, tel que publié',
  long_term_debt_current_only: 'part courante de la dette LT seule — borne basse',
  short_term_borrowings_only: 'emprunts à court terme seuls — borne basse',
};

export function currentDebtBasisLabel(code) {
  if (!code) return null;
  return CURRENT_DEBT_BASIS[code] ?? null;
}

// Les neuf critères de Piotroski (2000), dans l'ordre de l'article.
// Règles en ASCII (`-`) : elles s'affichent en police mono, où le signe
// moins typographique n'a pas de glyphe et disparaît.
// `unit` : `fraction` pour une valeur à lire en %, `delta` pour une variation
// sans unité (écart de ratio de liquidité).
export const PIOTROSKI_CRITERIA = [
  { key: 'roa_positive', label: 'ROA positif', rule: 'NI[t] / TA[t-1] > 0', unit: 'fraction' },
  { key: 'cfo_positive', label: 'Flux d’exploitation positif', rule: 'CFO[t] / TA[t-1] > 0', unit: 'fraction' },
  { key: 'roa_improving', label: 'ROA en hausse', rule: 'ROA[t] - ROA[t-1] > 0', unit: 'fraction' },
  {
    key: 'cfo_exceeds_net_income',
    label: 'Flux d’exploitation supérieur au résultat',
    rule: '(CFO[t] - NI[t]) / TA[t-1] > 0',
    unit: 'fraction',
  },
  {
    key: 'leverage_not_increasing',
    label: 'Levier en baisse ou stable',
    rule: 'Δ(dette LT / actif moyen) ≤ 0',
    unit: 'fraction',
  },
  {
    key: 'current_ratio_improving',
    label: 'Ratio de liquidité en hausse',
    rule: 'Δ(actif courant / passif courant) > 0',
    unit: 'delta',
  },
  {
    key: 'no_share_issuance',
    label: 'Pas d’émission d’actions',
    rule: 'actions[t] / actions[t-1] - 1 ≤ 0',
    unit: 'fraction',
  },
  { key: 'gross_margin_improving', label: 'Marge brute en hausse', rule: 'Δ(marge brute) > 0', unit: 'fraction' },
  {
    key: 'asset_turnover_improving',
    label: 'Rotation de l’actif en hausse',
    rule: 'Δ(Rev[t] / TA[t-1]) > 0',
    unit: 'fraction',
  },
];

export const BENEISH_VARIABLES = {
  dsri: { short: 'DSRI', label: 'Créances / CA (indice)' },
  gmi: { short: 'GMI', label: 'Marge brute (indice)' },
  aqi: { short: 'AQI', label: 'Qualité de l’actif (indice)' },
  sgi: { short: 'SGI', label: 'Croissance du CA (indice)' },
  depi: { short: 'DEPI', label: 'Amortissements (indice)' },
  sgai: { short: 'SGAI', label: 'Frais généraux / CA (indice)' },
  lvgi: { short: 'LVGI', label: 'Levier (indice)' },
  tata: { short: 'TATA', label: 'Accruals totaux / actif' },
};

export const BENEISH_ORDER = ['dsri', 'gmi', 'aqi', 'sgi', 'depi', 'sgai', 'lvgi', 'tata'];

// Choix du nombre d'exercices servis (`?years=`, 1-40 côté back).
export const QUALITY_YEAR_OPTIONS = [
  { years: 5, label: '5 ans' },
  { years: 10, label: '10 ans' },
  { years: 20, label: '20 ans' },
  { years: 40, label: 'Tout' },
];
export const QUALITY_DEFAULT_YEARS = 10;

// Mots interdits à l'écran (cf. en-tête). Exportés pour le script de
// vérification, jamais utilisés pour filtrer quoi que ce soit.
export const FORBIDDEN_VERDICT_WORDS = [
  'manipulat',
  'faillite',
  'fraude',
  'détresse',
  'distress',
  'bankrupt',
  'zone grise',
  'zone sûre',
];
