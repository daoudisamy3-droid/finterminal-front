// Note du matin (F118) — libellés. Une raison inconnue garde son code : aucune
// phrase n'est inventée à sa place. La `note`, `opinion_policy` et le `detail`
// des trous sont écrits par le back pour la machine et ne sont pas affichés.

export const TITLE = 'Note du matin';
export const INTRO =
  'Le relevé de la dernière séance et ce qui est à venir. Aucun avis : les lignes sortent dans l’ordre de la source.';
export const WAIT = 'La première lecture peut prendre jusqu’à une minute.';
export const FAILED = 'La note n’a pas pu être lue.';
export const MALFORMED = 'La réponse reçue n’est pas une note lisible.';
export const EMPTY = 'La source a répondu : aucune ligne dans la fenêtre.';
export const OTHER_SESSION = 'séance différente de celle des actions';

export const UNAVAILABLE = {
  panel_unavailable: 'Ce panneau n’a pas répondu.',
  no_etf_series_served: 'Aucune série de secteur n’a été servie.',
  no_row_served: 'Aucun cours n’a été servi.',
  no_covered_symbol: 'Aucun titre suivi n’est couvert (les notes de courtier portent sur les cotations américaines).',
  fred_key_missing: 'La clé FRED manque côté serveur : le calendrier n’a pas été lu.',
  source_unavailable: 'La source n’a pas répondu.',
};

export const HTTP_REFUSED = (status) => `Ce panneau a refusé la lecture (erreur ${status}).`;
export const UNKNOWN_REASON = (code) => `Bloc non servi (${code}).`;

export const AS_OF_REASONS = {
  anchor_block_unavailable: 'les secteurs n’ont pas été lus',
  anchor_block_without_session: 'les secteurs n’ont pas tous la même dernière séance',
};

export const GAP_REASONS = {
  no_free_source: 'aucune source gratuite ne la sert',
};

export const HEADERS = {
  sector: 'Secteur',
  day: 'Séance',
  week: 'Semaine',
  month: 'Mois',
  name: 'Nom',
  price: 'Cours',
  change: 'Variation',
  date: 'Date',
};

export const NO_CHANGE = (names, reason) => `Variation non servie (${names.join(', ')}) : ${reason}.`;
export const SKIPPED = (symbols) => `Non couverts (cotations hors États-Unis) : ${symbols.join(', ')}.`;
export const NO_NOTE = (known) =>
  known === null ? 'Aucune note sur la période.' : `Aucune note sur la période (${known} connues de la source).`;
export const SYMBOL_FAILED = 'Notes non lues.';
export const WINDOW = (months, limit) => `Notes des ${months} derniers mois, ${limit} au plus par titre.`;
export const WINDOW_ONE_MONTH = (limit) => `Notes du dernier mois, ${limit} au plus par titre.`;
export const TARGET = (target, action) => (action ? `objectif ${target} (${action})` : `objectif ${target}`);
export const AGENDA_WINDOW = (start, end) => `Du ${start} au ${end}.`;
export const DAYS_AHEAD = (n) => (n === 0 ? 'aujourd’hui' : `dans ${n} j`);
export const GAPS_TITLE = 'Ce que la note ne couvre pas';
