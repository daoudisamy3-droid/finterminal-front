/**
 * Libellés de la section « Réunions du FOMC » de la page Actualités —
 * `/macro/fomc/meetings` et `/macro/fomc/meetings/{date}` (back `#391`).
 * Table-driven comme `marketNewsLabels.js` : un code servi inconnu ne reçoit
 * AUCUNE phrase inventée, il reste affiché tel quel.
 *
 * Les documents de la Fed sont en anglais et rendus TELS QUELS (texte du bloc
 * de l'article, en-tête compris) : rien n'est traduit, résumé ni coupé.
 */

export const FOMC_TITLE = 'Réunions du FOMC (Réserve fédérale américaine)';

export const FOMC_SUBTITLE =
  'Dates des réunions du comité de politique monétaire de la Fed, communiqués et minutes tels que la Fed les publie, en anglais. Des documents datés, aucune lecture du ton.';

/** Raisons de la liste entière (`data: null`, `source: "none"`). */
export const FOMC_UNAVAILABLE = {
  fed_unreachable: 'Le site de la Fed n’a pas répondu : la liste des réunions n’est pas affichée.',
  fed_http_error: 'Le site de la Fed a refusé la lecture de la page du calendrier : la liste des réunions n’est pas affichée.',
  fed_calendar_unparsed: 'La page du calendrier de la Fed a été lue, mais aucune réunion n’a pu y être reconnue : rien n’est affiché plutôt qu’une liste vide.',
  client_missing: 'Le client du site de la Fed n’est pas monté côté serveur : la section ne peut rien lire.',
};

/** Pourquoi le flux de la Fed (témoin de fraîcheur) n'a pas été lu. */
export const FOMC_FEED_UNAVAILABLE = {
  fed_unreachable: 'le flux de la Fed n’a pas répondu',
  fed_http_error: 'le flux de la Fed a refusé la lecture',
  fed_feed_unparsed: 'le flux de la Fed a été lu mais n’a pas pu être décodé',
};

/** Pourquoi un document d'une réunion n'a pas de texte. */
export const FOMC_DOC_UNAVAILABLE = {
  meeting_not_held_yet: 'La réunion n’a pas encore eu lieu.',
  minutes_not_released_yet: 'Pas de lien vers les minutes sur la page de la Fed à ce jour (elles paraissent d’ordinaire trois semaines après une réunion programmée).',
  no_statement_link: 'Aucun lien vers un communiqué sur la page de la Fed pour cette réunion.',
  article_block_missing: 'La page du document a été lue, mais son texte n’y a pas été trouvé : rien n’est affiché plutôt qu’un texte partiel.',
  fed_unreachable: 'Le site de la Fed n’a pas répondu pour ce document.',
  fed_http_error: 'Le site de la Fed a refusé la lecture de ce document.',
};

export const FOMC_NETWORK =
  'La liste des réunions n’a pas pu être lue (serveur injoignable ou en erreur). Ce n’est pas une absence de réunion.';

export const FOMC_MALFORMED =
  'La réponse du serveur n’a pas la forme attendue : rien n’est affiché plutôt qu’une liste fausse.';

export const FOMC_DOCS_NETWORK =
  'Les documents de cette réunion n’ont pas pu être lus (serveur injoignable ou en erreur).';

/** Un communiqué repris du flux parce que la page du calendrier ne le porte pas encore. */
export const FOMC_FROM_FEED =
  'Communiqué repris du flux de la Fed : la page du calendrier (relue toutes les 3 heures) ne le portait pas encore.';

export const FOMC_FEED_ONLY_TITLE =
  'Communiqués du flux de la Fed qu’aucune réunion de la page ne porte';

/**
 * Mots que la section ne doit jamais porter. Un communiqué est un document
 * daté, pas une politique à commenter ni un signal de marché.
 * `check:fomc` les cherche par frontière de mot, dans les quatre fichiers ET
 * dans les phrases françaises servies (les documents en anglais de la Fed sont
 * rendus tels quels et ne sont pas visés).
 */
export const FORBIDDEN_FOMC_WORDS = [
  'faucon',
  'colombe',
  'hawkish',
  'dovish',
  'signal',
  'haussier',
  'baissier',
  'resserrement',
  'assouplissement',
  'acheter',
  'vendre',
  'alerte',
  'surprise',
  'favorable',
  'défavorable',
  'inquiétant',
  'rassurant',
  'prévision',
  'verdict',
];
