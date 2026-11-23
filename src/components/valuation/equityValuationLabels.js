// Libellés du bloc « Modèles de fonds propres » (R36-2) — table, jamais en ligne.
//
// Vocabulaire fermé de `app/services/equity_models.py` (back #342, mesures
// `docs/phase0/ddm-residual-income.md` §5). Une clé inconnue rend `null` :
// l'écran montre alors le code tel quel, jamais une phrase inventée. Les
// raisons partagées avec `/dcf` (déposant 20-F, devise) sont lues dans
// `labels.js`, la seule table de ces deux-là.
//
// Aucun mot de jugement : un modèle sous hypothèses n'est pas un prix à
// atteindre. `check:equity-valuation` relit ce fichier, la logique et le bloc
// avec la liste `FORBIDDEN_VALUATION_WORDS` de `labels.js`, par frontière de
// mot.

export const EQUITY_TITLE = 'Modèles de fonds propres — dividende actualisé et résultat résiduel';
export const EQUITY_SUBTITLE =
  'Croissance que le cours suppose d’abord, puis les valeurs de modèle, chacune avec ses hypothèses à côté.';
export const EQUITY_UNREACHABLE = 'Modèles de fonds propres indisponibles pour le moment';
export const EQUITY_MALFORMED =
  'Réponse du serveur illisible pour ce bloc : rien n’est affiché plutôt qu’un chiffre deviné.';
export const EQUITY_UNKNOWN_REASON = 'Raison servie sans libellé :';

// --- Pourquoi un chiffre n'existe pas --------------------------------------
export const EQUITY_REASONS = {
  no_dividend_rows:
    'Aucun versement de dividende dans l’historique servi : ce n’est pas un dividende nul, c’est une absence d’historique. Le modèle du dividende ne s’applique pas.',
  no_payment_in_window:
    'Aucun dividende détaché sur les douze derniers mois, alors que l’historique en compte : le modèle du dividende ne s’applique pas aujourd’hui.',
  dividend_source_unavailable:
    'Source des dividendes muette à la lecture : le modèle du dividende n’est pas calculé. Une nouvelle lecture peut le rendre.',
  cost_of_equity_unavailable:
    'Coût des fonds propres non calculable : sans taux d’actualisation, rien n’est actualisé.',
  dividend_yield_check_failed:
    'Le rendement recalculé s’écarte de plus de 20 % de celui que sert Yahoo : une devise ou une base est en cause, et rien n’est corrigé. Le modèle du dividende n’est pas calculé.',
  cost_of_equity_at_or_below_grid:
    'Coût des fonds propres inférieur ou égal à 3 % : la grille à 1, 2 et 3 % de croissance n’est pas définie (la formule divise par r − g).',
  stage_one_growth_unavailable:
    'Aucune croissance du dividende sur 5 ans servie, et aucune n’a été choisie : l’étape 1 n’a pas de taux.',
  terminal_growth_at_or_above_cost_of_equity:
    'Croissance perpétuelle supérieure ou égale au coût des fonds propres : la valeur terminale diverge.',
  stockholders_equity_not_reported:
    'Aucun total de fonds propres publié sous les concepts suivis : ne rien publier n’est pas publier zéro.',
  share_count_unavailable:
    'Aucun nombre d’actions daté du dernier exercice : les fonds propres par action ne sont pas calculables.',
  no_eps_forecast_after_book_year:
    'Aucune prévision de bénéfice par action pour un exercice postérieur au dernier bilan publié.',
  analyst_estimates_unavailable:
    'Source des prévisions d’analystes muette à la lecture : le résultat résiduel n’est pas calculé.',
  non_positive_book_value:
    'Fonds propres par action nuls ou négatifs : le modèle du résultat résiduel n’est pas défini.',
  currency_mismatch:
    'Comptes, prévision et cours ne sont pas dans une même devise : rien n’est converti, le résultat résiduel n’est pas calculé.',
  rate_source_unavailable:
    'Taux sans risque non lu à la source : aucun taux n’est substitué.',
  beta_unavailable: 'Bêta non calculable sur l’historique servi.',
};

// --- Termes manquants (`missing_inputs`) ------------------------------------
export const MISSING_INPUT_LABELS = {
  price: 'cours',
  cost_of_equity: 'coût des fonds propres',
  d0: 'dividende de référence',
  book_value_per_share: 'fonds propres par action',
  eps_next: 'bénéfice par action prévu',
  risk_free_rate: 'taux sans risque',
  beta: 'bêta',
  equity_risk_premium: 'prime de risque',
};

// --- Dividendes --------------------------------------------------------------
export const DIVIDEND_STATUS_LABELS = {
  payer: 'distributeur',
  no_dividend_rows: 'aucun versement dans l’historique servi',
  no_payment_in_window: 'aucun versement sur douze mois',
  source_unavailable: 'source des dividendes muette',
};

export const D0_BASIS_LABELS = {
  ttm: 'douze derniers mois (versements détachés)',
  regular: 'dernier versement × fréquence',
};

// Bouton court du sélecteur.
export const D0_BASIS_SHORT = {
  ttm: 'D₀ sur douze mois',
  regular: 'D₀ dernier versement × fréquence',
};

export const YIELD_CHECK_LABELS = {
  passes: 'concorde (écart sous le seuil)',
  failed: 'ne concorde pas (écart au-delà du seuil)',
  no_served_yield: 'aucun rendement servi par Yahoo pour comparer',
};

// --- Hypothèses ----------------------------------------------------------------
export const STAGE_ONE_SOURCE_LABELS = {
  dps_growth_5y: 'croissance du dividende sur 5 ans servie',
  caller: 'choisie à l’écran',
};

export const TERMINAL_GROWTH_SOURCE_LABELS = {
  default: 'défaut servi',
  caller: 'choisie',
};

export const BALANCE_SHEET_LABELS = {
  classified: 'bilan classé',
  unclassified: 'bilan non classé',
};

export const SHARES_BASIS_LABELS = {
  shares_outstanding_end: 'actions en circulation à la clôture',
  shares_outstanding_diluted: 'moyenne pondérée diluée',
};

export const STAGE_ONE_YEARS = [5, 10];
export const D0_BASES = ['ttm', 'regular'];
