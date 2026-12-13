// Libellés de « Réactions » (F129) — table, jamais en ligne.

export const TITLE = 'Ce que le titre a fait autour de ses événements';
export const INTRO =
  'Mouvement du titre moins ce que son indice explique, sur trois séances : la veille, le jour 0 et le lendemain. Le jour 0 est la première séance qui clôture après l’annonce. C’est une description du passé, pas une prévision.';

export const TYPES = [
  { key: 'earnings', label: 'Résultats' },
  { key: 'dividends', label: 'Détachements de dividende' },
  { key: 'fed', label: 'Réunions de la Fed' },
  { key: 'filings', label: 'Dépôts SEC' },
];

export const MEAN = 'Moyenne, avec le signe';
export const ERROR = (v) => `erreur-type ${v}`;
export const MAGNITUDE = 'Ampleur moyenne, sans le signe';
export const ORDINARY = 'Ampleur les jours ordinaires';
export const ORDINARY_HINT = (n) => `${n} séances à plus de cinq séances de tout résultat`;
export const EVENTS = (n) => `${n} événement${n > 1 ? 's' : ''} mesuré${n > 1 ? 's' : ''}`;
export const HOW_TO_READ =
  'Une moyenne à moins de deux erreurs-types de zéro ne se distingue pas du hasard. L’ampleur est toujours positive : elle se lit contre celle des jours ordinaires.';
export const WITHOUT = (n, mean, error) =>
  `Sans les événements proches d’une publication de résultats (${n}) : moyenne ${mean}, erreur-type ${error}.`;
export const WITHOUT_NONE = 'Sans les événements proches des résultats : pas de moyenne.';
export const OVERLAP = (n) =>
  `${n} paire${n > 1 ? 's' : ''} d’événements partage${n > 1 ? 'nt' : ''} une séance : ils ne sont pas indépendants, et l’erreur-type n’en tient pas compte.`;
export const NO_ROWS = 'Aucun événement mesuré pour ce type sur la période de cours.';
export const SHOW_ALL = (n) => `Tout afficher (${n})`;
export const SHOW_LESS = 'Réduire';

export const COLUMNS = {
  day: 'Séance',
  what: 'Événement',
  before: 'Veille',
  zero: 'Jour 0',
  after: 'Lendemain',
  total: 'Cumul',
  beta: 'Bêta',
  estimation: 'Séances d’estimation',
  near: 'Près des résultats',
};

export const DIVIDEND = 'Dividende';
export const FILING_LINK = 'dépôt';
export const UNKNOWN_FILING = 'Rubrique d’alerte';
export const KIND_EVENT = { earnings: 'Publication de résultats', fed: 'Communiqué de la Fed' };

export const METHOD = (m, benchmark) =>
  `Indice retranché : ${benchmark}. Pour chaque événement, la sensibilité du titre à l’indice est estimée sur les ${m.sessions} séances qui s’arrêtent ${Math.abs(m.end)} séances avant, résultats passés retirés. Moyenne à partir de ${m.minEvents} événements.`;
export const SERIES = (from, to) => `Cours Yahoo Finance du ${from} au ${to}.`;
export const EVENTS_FROM = (from) => `La liste des événements commence le ${from} : ce qui précède n’est pas lu.`;
export const NOT_MEASURED = (parts) => `Non mesurés : ${parts.join(' ; ')}.`;

export const REASONS = {
  fewer_than_four_events: 'Moins de quatre événements : pas de moyenne.',
  earnings_dates_unavailable:
    'Les dates de résultats n’ont pas pu être lues : impossible de dire quels événements en sont proches.',
  no_earnings_date_in_series:
    'Aucune date de résultats connue sur la période de cours : impossible de dire quels événements en sont proches.',
  insufficient_history: 'Historique trop court.',
};

export const NOT_MEASURED_REASONS = {
  close_hour_not_measured: 'heure de clôture de cette place non mesurée',
  before_series: 'avant le début des cours',
  window_not_complete: 'fenêtre pas encore complète',
  no_session_near_date: 'aucune séance autour de la date',
  insufficient_estimation_window: 'pas assez de séances avant pour estimer',
  acceptance_time_missing: 'heure de dépôt absente',
};

export const FAILED_REASON =
  'L’étude n’a pas pu être calculée (source injoignable ou titre introuvable). Réessaie plus tard.';
