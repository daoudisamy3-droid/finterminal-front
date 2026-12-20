// Libellés des deux blocs de valorisation — table, jamais en ligne.
//
// Vocabulaire fermé de `app/services/{dcf,valuation,relative_valuation,
// relative_value}.py` (back `docs/reverse-dcf-wacc.md` et
// `docs/relative-valuation.md`). Une clé inconnue rend `null` : l'écran
// affiche alors le statut seul, jamais le code machine.
//
// ## Aucun mot de verdict ni de recommandation
//
// Un modèle sous hypothèses n'est pas une conclusion, et un percentile est une
// coordonnée. Les seuils et les médianes sont des REPÈRES, l'écart aux pairs
// une prime ou une décote arithmétique. `scripts/check-valuation.mjs` relit ces
// tables et les composants et refuse le vocabulaire de jugement, par
// FRONTIÈRE DE MOT et non par sous-chaîne : la méthode de Damodaran parle de
// « rachats » d'actions, et une recherche par sous-chaîne obligerait à
// réécrire une phrase exacte pour contenter un test.

import { SPLIT_PENDING, SPLIT_PENDING_SHORT, TRUNCATED_PRICES, TRUNCATED_PRICES_SHORT } from '../../utils/truncatedHistory.js';

// --- Statuts ---------------------------------------------------------------
//
// Les quatre de `/quality` que ces modules produisent, plus `assumption`,
// réservé aux valeurs POSÉES (prime de risque, croissance perpétuelle).
// Ranger une hypothèse sous « calculé » la ferait passer pour une mesure.
export const STATUS_LABELS = {
  computed: 'calculé',
  partial: 'partiel',
  missing_inputs: 'poste manquant',
  undefined: 'non défini',
  not_applicable: 'sans objet',
  assumption: 'hypothèse',
};

export function statusLabel(status) {
  if (!status) return null;
  return STATUS_LABELS[status] ?? null;
}

// --- Pourquoi une valeur n'existe pas --------------------------------------
export const VALUATION_REASONS = {
  not_applicable_to_unclassified_balance_sheet:
    'Bilan non classé (banque, assureur, société d’investissement) : ni résultat opérationnel au sens GAAP, ni distinction courant / non courant. Un flux libre d’entreprise y serait un chiffre sans référent.',
  foreign_private_issuer_adr_ratio_unknown:
    'Déposant privé étranger (20-F / 40-F) : les actions déposées sont des actions ordinaires, le cours est celui d’un ADR, et le ratio entre les deux n’est publié nulle part. Ce n’est ni une panne ni une donnée absente — c’est un rapport qu’on refuse de fabriquer. Tout ce qui ne demande aucun cours reste servi.',
  quote_currency_differs_from_presentation_currency:
    'La devise de cotation diffère de la devise des comptes : il faudrait un taux par exercice qu’aucun chiffre publié ne donne, et rien n’est jamais converti.',
  risk_free_rate_unavailable_for_currency:
    'Aucun souverain 10 ans tabulé pour la devise des comptes : seuls le dollar (Trésor US) et l’euro (Bund allemand) le sont, et aucun repli d’une devise sur l’autre n’est fait.',
  interest_expense_not_reported_within_lookback:
    'Aucune charge d’intérêts taguée sur les trois derniers exercices : le taux effectif n’est pas mesurable, et un rendement d’indice ne le remplace pas.',
  cost_of_debt_above_ceiling:
    'Les charges d’intérêts font plus de la moitié de la dette lue : ce quotient n’est pas un taux d’emprunt. La dette a pu être remboursée ou convertie en cours de route, la charge porter sur autre chose, ou la dette n’être lue qu’en partie.',
  no_interest_bearing_debt_reported:
    'Dette publiée à zéro au bilan : il n’y a pas de taux d’emprunt à mesurer.',
  debt_not_reported:
    'Aucune dette publiée sous les concepts suivis : ne rien publier n’est pas publier zéro.',
  enterprise_value_inputs_missing:
    'Un des trois termes de la valeur d’entreprise de marché (capitalisation, dette comptable, trésorerie) n’est pas servi.',
  wacc_unavailable:
    'Le coût moyen pondéré du capital n’est pas calculable : sans taux d’actualisation, rien n’est actualisé.',
  non_positive_base_free_cash_flow:
    'Flux libre de départ nul ou négatif : faire croître un flux négatif n’a pas de sens.',
  terminal_growth_at_or_above_wacc:
    'Croissance perpétuelle supérieure ou égale au coût du capital : la valeur terminale diverge.',
  implied_growth_outside_search_bracket:
    'La croissance qui égaliserait le modèle au cours sort de l’intervalle de recherche [−50 % ; +100 %] : aucune borne n’est rendue à la place du résultat.',
  tax_rate_undefined_non_positive_pretax_income:
    'Résultat avant impôt nul ou négatif : aucun taux d’impôt n’a de sens, et aucun taux légal n’est substitué.',
  period_end_share_count_is_issued_shares:
    'La société a déposé ses actions émises, rachetées comprises, à la place de ses actions en circulation : la capitalisation est comptée sur la moyenne pondérée diluée.',
  period_end_share_count_stopped_and_diluted_count_confirmed:
    'La société ne publie plus son nombre d’actions de fin d’exercice sous une forme lisible : la capitalisation est comptée sur la moyenne pondérée diluée, que la page de garde de son dernier rapport annuel et les exercices où les deux étaient publiés confirment à 10 % près.',
  non_positive_earnings: 'Résultat net nul ou négatif : le rapport n’est pas défini.',
  non_positive_net_income: 'Résultat net nul ou négatif : le rapport n’est pas défini.',
  non_positive_free_cash_flow:
    'Flux de trésorerie libre nul ou négatif : le rapport n’est pas défini.',
  non_positive_equity:
    'Fonds propres nuls ou négatifs : le rapport n’est pas défini (deux signes qui s’annulent donneraient un multiple positif).',
  non_positive_ebitda: 'EBITDA nul ou négatif : le rapport n’est pas défini.',
  non_positive_enterprise_value:
    'Valeur d’entreprise nulle ou négative : le rapport n’est pas défini.',
  non_positive_market_value:
    'Capitalisation nulle ou absente : aucun rendement rapporté au cours n’est calculable.',
  no_dividend_paid: 'Aucun dividende versé sur l’exercice : le quotient n’existe pas.',
  fewer_than_three_comparable_peers:
    'Moins de trois pairs calculables : une « médiane » de deux points est une moyenne déguisée.',
  sector_frames_cover_us_gaap_only:
    'L’index sectoriel de la SEC (`frames`) ne connaît que la taxonomie us-gaap. Ce n’est pas un trou de couverture : la taxonomie de cet émetteur n’y figure pas.',
  fewer_than_twenty_sector_issuers:
    'Moins de vingt sociétés dans le cadre sectoriel : aucun percentile n’est servi.',
  current_debt_components_without_total:
    'Deux composantes de dette courante publiées sans total : les additionner risquerait de compter deux fois la même dette.',
  current_debt_not_reported:
    'Aucune dette courante publiée — ne rien publier n’est pas publier zéro.',
  accounts_payable_not_in_concepts:
    'La variation du besoin en fonds de roulement n’est pas calculée : le poste fournisseurs n’est pas dans les concepts XBRL suivis, et la bâtir sur les seules créances et les seuls stocks serait un calcul à sens unique.',
  market_data_not_loaded: 'Cours de bourse non chargés pour cet émetteur.',
  price_history_truncated: TRUNCATED_PRICES,
  split_not_yet_in_price_series: SPLIT_PENDING,
  price_source_unavailable: 'La source de cours n’a pas répondu : aucun rapport au cours n’est calculé.',
  price_source_not_configured: 'Source de cours non configurée sur le serveur.',
  no_price_history: 'Aucun historique de cours servi par la source.',
  no_close_near_fiscal_year_end:
    'Aucune clôture boursière dans les 7 jours précédant la fin d’exercice.',
};

export function valuationReasonLabel(reason) {
  if (!reason) return null;
  return VALUATION_REASONS[reason] ?? null;
}

// --- Ce qui manque au modèle de `/dcf` (`missing_inputs`) --------------------
//
// Deux natures dans une seule liste servie. Les trois lignes de comptes sont
// LUES dans le dépôt : leur absence en est une. Les autres termes sont CALCULÉS
// ici, et peuvent manquer alors que tout est publié (RKLB : coût de la dette
// calculé à 91,64 %, puis écarté).
export const DCF_FILING_LABELS = {
  operating_income: 'résultat opérationnel',
  depreciation_amortization: 'dotation aux amortissements',
  capex: 'investissement',
};

// Termes que `/quality` et `/shareholder-returns` composent : ils manquent dans
// leurs `missing_inputs` sans être une ligne de comptes.
export const DERIVED_INPUT_LABELS = {
  current_debt: 'dette courante',
  cash_returned: 'total versé aux actionnaires',
  net_buybacks: 'rachats d’actions nets',
};

export const DCF_TERM_LABELS = {
  risk_free_rate: 'taux sans risque',
  beta: 'bêta',
  equity_risk_premium: 'prime de risque',
  cost_of_equity: 'coût des fonds propres',
  cost_of_debt: 'coût de la dette',
  tax_rate: 'taux d’impôt',
  market_value_of_equity: 'capitalisation',
  book_value_of_debt: 'dette comptable',
  net_debt: 'dette nette',
  wacc: 'coût moyen pondéré du capital',
  base_revenue: 'chiffre d’affaires de départ',
  revenue_growth: 'croissance du chiffre d’affaires',
  margin_after_tax: 'marge opérationnelle après impôt',
  da_pct_of_revenue: 'amortissements / chiffre d’affaires',
  capex_pct_of_revenue: 'investissement / chiffre d’affaires',
};

// Précision accolée au terme : `null` quand sa propre ligne suffit à le dire.
export function dcfTermQualifier(block) {
  if (block?.reason === 'cost_of_debt_above_ceiling') return 'calculé puis écarté';
  return block?.status === 'undefined' ? STATUS_LABELS.undefined : null;
}

// `insufficient_history` porte deux nombres servis, d'où une phrase à part.
export function betaReasonLabel(reason, served, required) {
  if (reason !== 'insufficient_history') return valuationReasonLabel(reason);
  return served == null || required == null
    ? 'Historique de cours trop court.'
    : `Historique de cours trop court : ${served} séances pour ${required} demandées.`;
}

// Face au secteur (back D167), `reason` peut aussi être la cause de la SOCIÉTÉ.
// `missing_inputs` reste hors de la table commune : ailleurs c'est un statut.
// Sur ADBE le dividende versé n'est pas lu, donc jamais « pas de dividende ».
const SECTOR_OWN_REASONS = {
  missing_inputs: 'Poste non publié ou non lu.',
};

export function sectorReasonLabel(reason) {
  return SECTOR_OWN_REASONS[reason] ?? valuationReasonLabel(reason);
}

// --- Pourquoi le multiple sur douze mois manque (`ttm_reason`, back D228) ----
//
// Table SÉPARÉE : ces refus ne visent que la fenêtre de douze mois, le multiple
// de l'exercice peut être servi juste à côté.
export const TTM_NO_FLOW = 'balance_sheet_multiple_has_no_trailing_window';

const TTM_REASONS = {
  no_fiscal_year_value: 'Un poste du calcul manque déjà au dernier exercice.',
  missing_inputs: 'Un poste du calcul n’est pas publié ou n’a pas été lu.',
  not_us_gaap_usd: 'Calculé seulement sur des comptes en normes américaines et en dollars.',
  latest_interim_not_published_under_same_tag:
    'Le dernier rapport trimestriel ne publie pas ce poste sous la même ligne que le rapport annuel.',
  prior_year_to_date_not_in_same_filing:
    'Le dernier rapport trimestriel ne redonne pas la même période un an plus tôt.',
  prior_year_to_date_restated:
    'La société a corrigé ses chiffres de l’an passé : ils ne se raccordent plus au dernier exercice.',
  year_to_date_at_a_thousand_scale:
    'Les deux périodes comparées diffèrent d’un facteur mille dans le dépôt.',
  trailing_window_not_available: 'Les rapports trimestriels n’ont pas été lus.',
  trailing_window_too_old: 'Le dernier rapport déposé est trop ancien.',
};

/** Un code inconnu reste écrit : un tiret sans raison ne dit rien. */
export function ttmReasonLabel(reason) {
  if (!reason) return null;
  return TTM_REASONS[reason] ?? valuationReasonLabel(reason) ?? `Raison servie : ${reason}`;
}

/**
 * La case vide de l'émetteur dans la comparaison sur douze mois (F154) : les
 * raisons de la fiche d'abord (ADR, résultat négatif…), puis celles de la
 * fenêtre de douze mois. Un code inconnu reste écrit.
 */
export function ttmTargetReasonLabel(reason) {
  if (!reason) return null;
  return ownMultipleReasonLabel(reason) ?? ttmReasonLabel(reason);
}

/**
 * Pourquoi `earnings_check` ne tranche pas (F155). Ne se lit qu'à côté d'un P/E
 * servi : le résultat net existe donc, et le poste absent est l'exploitation.
 */
export function earningsCheckReasonLabel(reason) {
  if (reason === 'missing_inputs' || reason === 'no_fiscal_year_value') {
    return 'Résultat d’exploitation non publié ou non lu.';
  }
  return ttmReasonLabel(reason) ?? 'Raison non précisée.';
}

// --- Pourquoi la case de l'émetteur est vide, face aux pairs ---------------
//
// `target_reason` (back #870). Table SÉPARÉE et courte : la phrase tient dans
// une cellule de tableau, quatre fois de suite chez un déposant étranger, et
// `no_period_end_share_count` dit ailleurs un simple repli, pas un refus.
export const OWN_MULTIPLE_REASONS = {
  non_positive_earnings: 'résultat net nul ou négatif',
  non_positive_free_cash_flow: 'flux de trésorerie libre nul ou négatif',
  non_positive_equity: 'fonds propres nuls ou négatifs',
  non_positive_ebitda: 'EBITDA nul ou négatif',
  non_positive_enterprise_value: 'valeur d’entreprise nulle ou négative',
  missing_inputs: 'poste comptable non publié ou non lu',
  foreign_private_issuer_adr_ratio_unknown:
    'déposant étranger : ratio entre l’action et l’ADR coté à New York non publié',
  quote_currency_differs_from_presentation_currency:
    'cours et comptes en devises différentes, rien n’est converti',
  no_period_end_share_count: 'nombre d’actions non publié',
  market_data_not_loaded: 'cours non chargés',
  no_price_history: 'aucun historique de cours',
  price_source_unavailable: 'source de prix indisponible',
  price_history_truncated: TRUNCATED_PRICES_SHORT,
  split_not_yet_in_price_series: SPLIT_PENDING_SHORT,
  no_close_at_or_before_the_last_closed_session: 'aucune clôture à la dernière séance close',
  issuer_data_unavailable: 'comptes ou cours non chargés',
};

export function ownMultipleReasonLabel(reason) {
  if (!reason) return null;
  return OWN_MULTIPLE_REASONS[reason] ?? null;
}

// --- Bases et provenances --------------------------------------------------

export const SHARE_BASIS_LABELS = {
  diluted_weighted_average:
    'moyenne pondérée diluée — le dénominateur du BPA, donc tous les porteurs à venir',
  outstanding_end: 'actions en circulation à la clôture',
  shares_outstanding_end: 'actions en circulation à la clôture',
  shares_outstanding_diluted: 'moyenne pondérée diluée',
};

export function shareBasisLabel(code) {
  if (!code) return null;
  return SHARE_BASIS_LABELS[code] ?? null;
}

export const DEBT_BASIS_LABELS = {
  average_of_two_year_ends:
    'dette moyenne des deux bilans qui encadrent l’exercice — les intérêts sont un flux, la clôture un instantané',
  closing_balance_only: 'dette de clôture seule (bilan d’ouverture absent)',
  book_value: 'valeur comptable — aucun prix d’obligation disponible',
};

export function debtBasisLabel(code) {
  if (!code) return null;
  return DEBT_BASIS_LABELS[code] ?? null;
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

// `net_buybacks.basis` — LA nuance du bloc. Chez 31 émetteurs sur 50 mesurés
// par le back, le rachat « net » vaut le rachat brut faute de tag d'émission :
// le rendement actionnaire est alors une BORNE HAUTE, et le dire est le seul
// moyen de ne pas le lire comme une mesure.
export const NET_BUYBACK_BASIS = {
  repurchases_minus_issuance_proceeds:
    'rachats bruts moins le produit d’émission d’actions tagué par l’émetteur',
  gross_repurchases_only:
    'rachats BRUTS seuls : l’émetteur ne tague aucun produit d’émission d’actions. Absence de tag n’est pas émission nulle — le rendement actionnaire et le rendement de rachat sont donc SURESTIMÉS de ce qui a été émis.',
};

export function netBuybackBasisLabel(code) {
  if (!code) return null;
  return NET_BUYBACK_BASIS[code] ?? null;
}

// Le back sert `dilution` / `accretion` sur la variation du nombre d'actions.
// Deux mots de comptabilité, pas deux appréciations.
export const SHARES_DIRECTION = {
  dilution: 'dilution',
  accretion: 'relution',
  unchanged: 'inchangé',
};

export function sharesDirectionLabel(code) {
  if (!code) return null;
  return SHARES_DIRECTION[code] ?? null;
}

// Position du coût de la dette mesuré dans la fourchette Moody's. Descriptif,
// servi pour recoupement, et il ne remplace JAMAIS le taux mesuré : un
// rendement d'indice est le coût d'une signature, pas celui de cette dette.
export const DEBT_POSITION_LABELS = {
  below_aaa_reference_yield: 'sous le rendement de référence Aaa',
  between_aaa_and_baa_reference_yields: 'entre les rendements de référence Aaa et Baa',
  above_baa_reference_yield: 'au-dessus du rendement de référence Baa',
};

export function debtPositionLabel(code) {
  if (!code) return null;
  return DEBT_POSITION_LABELS[code] ?? null;
}

// `capex_coherence.position` — un défaut de tag SERVI, pas corrigé.
export const CAPEX_COHERENCE_LABELS = {
  capex_at_or_above_depreciation:
    'investissement au niveau de la dotation aux amortissements ou au-dessus',
  capex_below_depreciation:
    'investissement sous la dotation aux amortissements — indicateur de cohérence : le plus souvent, le tag XBRL d’investissement ne porte pas tout ce que l’émetteur investit, et le flux libre servi est alors trop élevé',
};

export function capexCoherenceLabel(code) {
  if (!code) return null;
  return CAPEX_COHERENCE_LABELS[code] ?? null;
}

export const TAXONOMY_LABELS = { 'us-gaap': 'US GAAP', 'ifrs-full': 'IFRS' };

export function taxonomyLabel(code) {
  if (!code) return null;
  return TAXONOMY_LABELS[code] ?? null;
}

export const PRICE_SERIES_LABELS = {
  close_split_adjusted_only: 'clôture ajustée des seuls splits (pas des dividendes)',
};

export function priceSeriesLabel(code) {
  if (!code) return null;
  return PRICE_SERIES_LABELS[code] ?? null;
}

export const MARKET_DATA_REASONS = {
  foreign_private_issuer_adr_ratio_unknown:
    'non demandés : déposant privé étranger, le ratio ADR n’est pas publié',
  price_source_unavailable: 'source de prix indisponible',
  price_history_truncated: TRUNCATED_PRICES_SHORT,
  split_not_yet_in_price_series: SPLIT_PENDING_SHORT,
  no_price_history: 'aucun historique de cours servi par la source',
};

export function marketDataReasonLabel(reason) {
  if (!reason) return null;
  return MARKET_DATA_REASONS[reason] ?? null;
}

// --- Les quatre multiples, dans l'ordre d'affichage ------------------------
export const MULTIPLE_ORDER = ['pe', 'pfcf', 'pb', 'ev_ebitda'];

export const MULTIPLE_LABELS = {
  pe: 'P/E',
  pfcf: 'P/FCF',
  pb: 'P/B',
  ev_ebitda: 'EV/EBITDA',
};

export function multipleLabel(code) {
  if (!code) return null;
  return MULTIPLE_LABELS[code] ?? null;
}

// --- Les trois métriques sectorielles, dans l'ordre servi ------------------
export const SECTOR_METRIC_ORDER = ['payout_ratio', 'fcf_dividend_coverage', 'shares_change_pct'];

export const SECTOR_METRIC_LABELS = {
  payout_ratio: 'Taux de distribution',
  fcf_dividend_coverage: 'Couverture du dividende par le flux libre',
  shares_change_pct: 'Variation du nombre d’actions',
};

// Unité de chaque métrique sectorielle : le back sert le taux et la couverture
// en FRACTION, la variation d'actions déjà en POURCENTAGE. Le formateur se
// choisit sur l'unité, jamais sur la série voisine.
export const SECTOR_METRIC_UNITS = {
  payout_ratio: 'rate',
  fcf_dividend_coverage: 'multiple',
  shares_change_pct: 'percent',
};

// --- Sélecteurs ------------------------------------------------------------
//
// Horizon : DEUX valeurs et pas un intervalle. Ce sont les deux conventions de
// la littérature, et le back refuse tout le reste en 422 avant tout appel — un
// 7 ans accepté en silence produirait un chiffre qui ne se compare à rien.
export const HORIZON_OPTIONS = [
  { years: 5, label: '5 ans' },
  { years: 10, label: '10 ans' },
];
export const DEFAULT_HORIZON = 10;

// Croissance perpétuelle. Le défaut de 2 % est l'inflation de long terme visée
// par la Fed et la BCE — une hypothèse, servie comme telle.
export const TERMINAL_GROWTH_OPTIONS = [
  { value: 0.01, label: '1,0 %' },
  { value: 0.015, label: '1,5 %' },
  { value: 0.02, label: '2,0 % (défaut)' },
  { value: 0.025, label: '2,5 %' },
  { value: 0.03, label: '3,0 %' },
];
export const DEFAULT_TERMINAL_GROWTH = 0.02;

// Prime de risque : `null` = celle que le back sert, datée et sourcée. Les
// surcharges sont des FRACTIONS — le back refuse en 422 une prime écrite en
// points, et une liste fermée rend cette erreur inexprimable depuis l'écran.
export const EQUITY_RISK_PREMIUM_OPTIONS = [
  { value: null, label: 'servie' },
  { value: 0.03, label: '3,0 %' },
  { value: 0.035, label: '3,5 %' },
  { value: 0.045, label: '4,5 %' },
  { value: 0.05, label: '5,0 %' },
  { value: 0.055, label: '5,5 %' },
  { value: 0.06, label: '6,0 %' },
];

// Profondeur d'historique des bandes et du rendement actionnaire. `years`
// borne l'historique AFFICHÉ et jamais la distribution : un percentile qui
// changerait de sens avec un paramètre d'affichage serait le pire des deux
// mondes.
export const VALUATION_YEAR_OPTIONS = [
  { years: 5, label: '5 ans' },
  { years: 10, label: '10 ans' },
  { years: 20, label: '20 ans' },
];
export const VALUATION_DEFAULT_YEARS = 10;

// --- Vocabulaire interdit à l'écran ---------------------------------------
//
// Exporté pour `scripts/check-valuation.mjs`, jamais utilisé pour filtrer quoi
// que ce soit. La recherche est par FRONTIÈRE DE MOT : « rachats » contient
// --- Écart ROIC − WACC -----------------------------------------------------
//
// Table SÉPARÉE de `VALUATION_REASONS`, et c'est volontaire : `wacc_unavailable`
// y existe déjà avec une formulation tournée vers l'actualisation (« sans taux
// d'actualisation, rien n'est actualisé »), juste pour ce bloc-ci. Réécrire
// l'entrée partagée changerait le texte d'un AUTRE bloc ; en ajouter une
// seconde sous le même nom dans la même table serait ambigu. Le bloc de l'écart
// lit donc cette table D'ABORD et retombe sur la table générale ensuite.
export const SPREAD_REASONS = {
  roic_unavailable:
    'La jambe MESURÉE manque : aucun ROIC n’est calculable sur cet exercice. Le coût du capital, lui, peut être servi — un écart n’est pas la moitié d’un écart.',
  wacc_unavailable:
    'La jambe MODÉLISÉE manque : aucun coût moyen pondéré du capital n’est calculable. Le ROIC, lui, peut être servi, et il l’est à côté.',
  fiscal_year_mismatch:
    'Les deux jambes existent mais ne portent pas sur le même exercice : la soustraction n’a pas de sens, et rien n’est servi à la place. Les deux exercices sont affichés.',
  not_applicable_to_unclassified_balance_sheet:
    'Bilan non classé (banque, assureur, société d’investissement) : ni résultat opérationnel au sens GAAP, ni distinction courant / non courant. Il n’y a ni ROIC ni coût du capital à comparer — les deux endpoints refusent au même endroit.',
};

export function spreadReasonLabel(reason) {
  if (!reason) return null;
  return SPREAD_REASONS[reason] ?? VALUATION_REASONS[reason] ?? null;
}

// Les DEUX BASES, nommées par le back et libellées ici. L'asymétrie est
// ÉTIQUETÉE, jamais corrigée : c'est le lecteur qui doit savoir qu'il compare
// un rendement comptable d'exercice clos à un coût de marché du jour.
export const SPREAD_BASIS_LABELS = {
  book_value_closing_balances: 'valeur comptable, soldes de clôture',
  market_value: 'valeur de marché (cours × actions)',
  book_value: 'valeur comptable',
  trailing_fiscal_year: 'exercice écoulé et clos',
  spot: 'du jour (souverain 10 ans et cours du jour)',
  nopat_of_the_closed_fiscal_year: 'NOPAT de l’exercice clos',
  effective_tax_rate_bounded_to_the_same_two_bounds:
    'taux d’impôt effectif, écrêté aux deux mêmes bornes des deux côtés',
  labeled_not_corrected: 'étiquetée, non corrigée',
};

export function spreadBasisLabel(code) {
  if (!code) return null;
  return SPREAD_BASIS_LABELS[code] ?? null;
}

// Les jambes nommées dans `missing_legs`. Le back en sert les DEUX quand les
// deux manquent, parce que `reason` n'en désigne qu'une par précédence.
export const SPREAD_LEG_LABELS = {
  roic: 'ROIC',
  wacc: 'coût moyen pondéré du capital',
};

export function spreadLegLabel(code) {
  if (!code) return null;
  return SPREAD_LEG_LABELS[code] ?? null;
}

// La POSITION par rapport à zéro, et rien d'autre. Pas de verdict, pas de
// direction de gestion : un écart au-dessus de zéro n'est ni une qualité ni
// une conclusion. C'est exactement ce que front #66 a servi pour les
// écarts sectoriels — la position porte le signe, le vocabulaire ne porte rien.
export const SPREAD_POSITION_LABELS = {
  above_zero: 'au-dessus de zéro',
  below_zero: 'au-dessous de zéro',
  at_zero: 'à zéro',
};

export function spreadPositionLabel(code) {
  if (!code) return null;
  return SPREAD_POSITION_LABELS[code] ?? null;
}

// « achat » et doit passer.
export const FORBIDDEN_VALUATION_WORDS = [
  'acheter',
  'achat',
  'achats',
  'vendre',
  'vente',
  'ventes',
  'sous-évalué',
  'sous-évaluée',
  'surévalué',
  'surévaluée',
  'cible',
  'cibles',
  'cher',
  'chère',
  'danger',
  'dangereux',
  'fraude',
  'recommandation',
  'recommandé',
  'recommander',
  'conseil',
  'conseillé',
  'opportunité',
  'alarme',
  'alarmant',
  'suspect',
  'grave',
  'graves',
];
