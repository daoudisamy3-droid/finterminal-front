/** Libellés de l'agenda (F120). Un code inconnu est gardé, jamais traduit au hasard. */

export const WAIT = 'Six calendriers sont lus à la suite : cela peut prendre jusqu’à une minute.';
export const FAILED = 'L’agenda n’a pas pu être lu. Réessaie dans un instant.';
export const MALFORMED = 'La réponse reçue n’a pas la forme attendue.';
export const INTRO =
  'Les dates à venir, dans l’ordre du calendrier. Aucune heure, aucun classement : deux lignes du même jour se valent.';
export const WINDOW = (start, end, days) => `Du ${start} au ${end} (${days} jours).`;
export const NOTHING = 'Aucune date à montrer. Le détail de chaque calendrier est ci-dessous.';
export const NOTES_TITLE = 'Ce que chaque calendrier couvre';
export const ALL = 'Tout';

export const SHORT = {
  macro: 'Économie',
  fomc: 'Banque centrale',
  resultats: 'Résultats',
  dividendes: 'Dividendes',
  introductions: 'Introductions',
  divisions: 'Divisions',
};

export const HELD = 'Détenu';
export const WATCHED = 'Suivi';

export const TODAY = 'aujourd’hui';
export const TOMORROW = 'demain';
export const IN_DAYS = (n) => `dans ${n} jours`;

export const ESTIMATED = (dates) => `Date non confirmée : ${dates.join(' ou ')}, les deux sources ne disent pas la même.`;
export const EARNINGS_STATUS = {
  confirmed: 'Confirmé par deux sources.',
  single_source: 'Une seule source.',
};
export const LINES = (lines) => `Lignes concernées : ${lines.join(', ')}.`;
export const PROJECTIONS = 'avec les prévisions des membres';
export const MEETING = (days) => `Réunion des ${days}`;
export const IPO_PRICE = (price) => `prix indicatif ${price} (devise non servie)`;
export const IPO_STATUS = { expected: 'attendue', filed: 'déposée', priced: 'prix fixé', withdrawn: 'retirée' };
export const SHARES = (before, after) => `${before} action(s) deviennent ${after}`;
export const RATIO_UNREADABLE = 'rapport non lisible';

const REASONS = {
  source_unavailable: 'la source n’a pas répondu',
  fred_key_missing: 'la source des publications économiques n’est pas configurée',
  client_missing: 'la source n’est pas configurée',
  unexpected_shape: 'la source a répondu autre chose qu’un calendrier',
  panel_unavailable: 'ce calendrier n’a pas répondu',
  titles_unavailable: 'tes listes de titres n’ont pas pu être lues',
};
export const REASON = (code) => {
  const http = /^panel_http_(\d+)$/.exec(code ?? '');
  if (http) return `ce calendrier a refusé de répondre (erreur ${http[1]})`;
  return REASONS[code] ?? `raison : ${code ?? 'non donnée'}`;
};

export const PARTIAL = {
  source_rows_missing: 'La source n’a pas rendu toutes ses lignes.',
  held_titles_unavailable: 'Tes titres détenus n’ont pas pu être lus.',
  watched_titles_unavailable: 'Ta liste suivie n’a pas pu être lue.',
  watched_titles_truncated: 'Ta liste suivie est trop longue : une partie seulement est lue.',
  held_titles_earnings_unavailable: 'Les résultats de tes titres détenus n’ont pas pu être lus.',
};
export const UNKNOWN_PARTIAL = (code) => `Lecture partielle (${code}).`;

export const MUTE = (reason) => `Source muette : ${reason}.`;
export const EMPTY = 'La source a répondu : aucune date dans la période.';
export const COVERS_UNTIL = (day) => `Ce calendrier ne va que jusqu’au ${day}.`;
export const NOTHING_AFTER = (day) =>
  `Après le ${day}, la source n’a encore rien daté : ce n’est pas la preuve qu’il n’y aura rien.`;
export const SILENT = (symbols) => `Source muette pour : ${symbols.join(', ')}.`;
export const OUT_OF_SCOPE = (n) => `${n} opération(s) sur des titres que tu ne détiens ni ne suis : non montrées.`;
export const UNDATED = (n) => `${n} ligne(s) sans date annoncée.`;
