/**
 * Libellés de la page Fonds (livre fictif et tableau de bord).
 *
 * Même règle que les autres tables du dépôt : une clé inconnue du back ne rend
 * RIEN (`?? null` côté lecteur), jamais l'identifiant machine.
 */

export const FUND_PAGE_TITLE = 'Fonds — livre fictif de l’équipe';

/** Le bandeau qui empêche le seul contresens grave de la page. */
export const FUND_NOT_A_PORTFOLIO =
  'Aucun ordre n’a jamais été passé. Ces lignes n’existent que dans la base du terminal : elles servent à noter l’équipe dans le temps, ne s’additionnent jamais au portefeuille réel et ne sont pas des idées à suivre.';

export const FUND_LINE_STATUS = {
  PENDING_ENTRY: 'En attente d’entrée',
  OPEN: 'Ouverte',
  CLOSED: 'Soldée',
};

/** Les quatre causes d'attente du back, qui ne disent pas la même chose. */
export const FUND_PENDING_REASONS = {
  no_session_after_proposal:
    'attend la première clôture qui suit la proposition (attente normale)',
  price_unavailable: 'le cours de la première clôture n’a pas pu être lu',
  // D240 : le back ne distingue pas BCE muette et jour sans taux, l'écran non plus.
  fx_rate_unavailable:
    'le taux de change de la première clôture n’a pas été lu : la ligne reste en attente',
  fx_unsupported_currency:
    'devise hors du livre (euro et dollar seulement) : la ligne reste en attente',
};

export const FUND_METRIC_REASONS = {
  no_conviction_spread:
    'même conviction sur toutes les propositions : ce n’est pas un manque d’historique, attendre n’y changera rien',
  benchmark_unavailable: 'référence muette à cette lecture',
  degenerate_series: 'série sans variation : le calcul n’a pas de sens',
};

/**
 * Les deux actes du journal. Une ligne FICTIVE s'ouvre ou se solde : aucun mot
 * de marché, pour que l'acte ne se lise jamais comme un ordre.
 */
export const FUND_PROPOSAL_ACTIONS = {
  BUY: 'Ouvre une ligne fictive',
  EXIT: 'Solde une ligne fictive',
};

export const FUND_JOURNAL_EMPTY = {
  title: 'Aucune proposition inscrite',
  detail:
    'La base a répondu : le journal est vide. Une proposition s’inscrit par un script local, jamais depuis cette page.',
};

/** Les achats refusés par la porte de conformité (R90, F134). */
export const FUND_REFUSALS_TITLE = 'Achats refusés';

export const FUND_REFUSALS_INTRO =
  'Avant chaque achat fictif, le titre est cherché sur les listes d’exclusion publiées et son statut charia saisi est lu. Un refus n’ouvre aucune ligne et n’entre dans aucune note.';

/**
 * Les motifs de `fund_compliance.MOTIFS`. Les deux « pas pu vérifier » ne
 * disent jamais « exclu » : ne pas savoir n'est pas une accusation.
 */
export const FUND_REFUSAL_MOTIFS = {
  exclu: 'Titre exclu',
  exclusion_non_verifiable: 'Listes d’exclusion : pas pu vérifier',
  statut_absent: 'Aucun statut charia saisi',
  statut_non_conforme: 'Statut charia non conforme',
  statut_perime: 'Statut charia périmé',
  statut_douteux: 'Statut charia douteux',
  statut_illisible: 'Statut charia : pas pu vérifier',
};

export const FUND_REFUSALS_EMPTY = {
  title: 'Aucun achat refusé',
  detail: 'La base a répondu : aucun refus n’est inscrit.',
};

/**
 * Le comité noté (`/fund/committee*`). Haussier et baissier sont les deux
 * côtés d'un débat tiré au sort, pas un avis sur le titre.
 */
export const COMMITTEE_SIDES = {
  BULL: 'Haussier',
  BEAR: 'Baissier',
};

/** Les cinq états servis. SEUL `frozen` porte un verdict. */
export const COMMITTEE_STATES = {
  frozen: 'Verdict figé',
  pending: 'En attente',
  unresolved: 'Sans réponse possible',
  awaiting_pass: 'Tranchable, pas encore figé',
  unknown: 'Non lisible',
};

/** Pourquoi une affirmation n'a pas de verdict figé. Chaque raison dit une chose différente. */
export const COMMITTEE_STATE_REASONS = {
  no_session_after_recorded_at: 'aucune séance close depuis l’inscription',
  maturity_not_reached: 'échéance pas encore atteinte',
  no_session_after_maturity:
    'la série n’a plus de séance après l’échéance : rien ne viendra, et ce n’est pas un échec de l’affirmation',
  awaiting_evening_pass:
    'la règle trancherait déjà, mais seul le passage du soir fige : aucun rendement n’est affiché avant',
  series_unavailable: 'la source de cours n’a pas répondu à cette lecture',
  currency_unknown: 'la source ne sert pas la devise : la règle d’ajustement n’est pas nommable',
  rule_refused: 'la règle refuse cette affirmation',
};

/** Les variables du catalogue du back ; une seule est ouverte. */
export const COMMITTEE_VARIABLES = {
  total_return: 'Rendement total',
};

/** Le verdict figé, tel que servi par `claim_holds`. */
export const COMMITTEE_HOLDS = {
  true: 'Tenue',
  false: 'Non tenue',
};

/** Pourquoi le classement entier n'est pas servi. */
export const COMMITTEE_FIT_REASONS = {
  too_few_agents: 'moins de deux agents ont joué une partie décisive : il n’y a encore personne à comparer',
  graph_not_connected:
    'les agents forment des groupes qui ne se sont jamais affrontés : aucune échelle commune n’existe',
  not_identified:
    'un agent ou un côté gagne tout, ou un agent n’a joué qu’un côté : la force n’est pas estimable',
};

/** Pourquoi la force d'UN agent n'est pas servie (hors seuil de parties). */
export const COMMITTEE_STRENGTH_REASONS = {
  no_decisive_game: 'aucune partie décisive : seulement des nuls',
  ...COMMITTEE_FIT_REASONS,
};

export const COMMITTEE_EMPTY = {
  title: 'Aucune affirmation inscrite',
  detail:
    'La base a répondu : le comité n’a encore rien affirmé. Une affirmation s’inscrit par un script local, jamais depuis cette page.',
};

export const COMMITTEE_INTRO =
  'Chaque agent écrit une affirmation vérifiable (un seuil de rendement total à une échéance). Le passage du soir la tranche une fois l’échéance passée, et le verdict ne se réécrit plus. Ce n’est jamais une idée à suivre.';

/**
 * D'où vient la variation de valeur (`/fund/attribution`, F172). Deux effets
 * qui s'additionnent : le COURS du titre, et le CHANGE de sa devise contre
 * l'euro. Aucun mot de jugement : la décomposition dit d'où, jamais si c'est bien.
 */
export const FUND_ATTRIBUTION_TITLE = 'D’où vient la variation de valeur';

export const FUND_ATTRIBUTION_INTRO =
  'Séance par séance, la variation de valeur en euros de chaque ligne fictive est séparée en deux : ce qu’a fait le cours du titre dans sa devise, et ce qu’a fait le change de cette devise contre l’euro. Une ligne en euros n’a pas d’effet de change.';

/** Les quatre raisons d'une séance non décomposée (`pnl_attribution`). */
export const FUND_ATTRIBUTION_REASONS = {
  no_previous_session: 'première séance de la ligne, rien à quoi la comparer',
  missing_price: 'clôture absente',
  missing_fx: 'taux de change absent',
  missing_quantity: 'quantité absente',
};

export const FUND_ATTRIBUTION_EMPTY = {
  title: 'Aucune ligne valorisée',
  detail:
    'La base a répondu : aucune ligne du livre n’a encore de valorisation, donc rien à décomposer.',
};

export const FUND_STATES = {
  unreachable: {
    title: 'Base du livre injoignable',
    detail:
      'Le serveur n’a pas pu ouvrir la base. Ce n’est pas un livre vide : on ne sait pas ce qu’il contient à cet instant.',
  },
  malformed: {
    title: 'Réponse illisible',
    detail: 'La réponse du serveur n’a pas la forme attendue ; rien n’est affiché plutôt qu’un livre faux.',
  },
  failed: {
    title: 'Serveur injoignable',
    detail: 'La requête n’a pas abouti. Recharger la page la relancera.',
  },
  emptyBook: {
    title: 'Aucune proposition inscrite',
    detail:
      'La base a répondu : le livre est vide. Une proposition s’inscrit par un script local, jamais depuis cette page.',
  },
};
