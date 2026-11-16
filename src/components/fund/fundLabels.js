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

/** Les trois causes d'attente du back, qui ne disent pas la même chose. */
export const FUND_PENDING_REASONS = {
  no_session_after_proposal:
    'attend la première clôture qui suit la proposition (attente normale)',
  price_unavailable: 'le cours de la première clôture n’a pas pu être lu',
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
