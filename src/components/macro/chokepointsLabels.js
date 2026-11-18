/**
 * Libellés de la section « Détroits et canaux — passages de navires » de la
 * page Macro — `/macro/portwatch/chokepoints` (back `#378`, FMI PortWatch).
 * Table-driven comme `primaryDealersLabels.js` : un code servi inconnu ne
 * reçoit AUCUNE phrase inventée, il reste affiché tel quel.
 *
 * Les noms des 28 détroits sont SERVIS par PortWatch (en anglais) et rendus
 * tels quels : ce sont des noms propres, aucune table de traduction n'est
 * mesurée.
 */

/** Raisons de la réponse entière (`data: null`, `source: "none"`). */
export const CP_UNAVAILABLE = {
  client_missing: 'Le client PortWatch n’est pas monté côté serveur : la section ne peut rien lire.',
  portwatch_unreachable: 'PortWatch (FMI) n’a pas répondu : rien n’est affiché plutôt que des zéros.',
  portwatch_http_error: 'PortWatch (FMI) a répondu par une erreur HTTP : rien n’est affiché plutôt que des zéros.',
  portwatch_error: 'PortWatch (FMI) a renvoyé une erreur à la place des données : rien n’est affiché plutôt que des zéros.',
  portwatch_too_many_pages: 'PortWatch a servi plus de pages que la lecture n’en accepte : la réponse n’est plus celle qui a été mesurée, rien n’est affiché.',
  portwatch_empty_response: 'PortWatch a répondu sans aucune ligne sur la fenêtre lue : ce n’est pas un trafic nul, c’est une lecture vide.',
};

/** Pourquoi une variation n'est pas servie (déduit des deux sommes SERVIES, jamais recalculé). */
export const CP_CHANGE_REASON = {
  last_missing: 'un jour manque dans les 7 derniers jours',
  year_ago_missing: 'un jour manque dans les mêmes 7 jours il y a un an',
  zero_base: 'aucun passage il y a un an : pas de variation sur une base nulle',
};

/** Rythme de publication, rappelé sous chaque lecture. */
export const CP_CADENCE = {
  weekly: 'PortWatch publie par lots hebdomadaires : la dernière date servie peut avoir plus d’une semaine.',
};

/** Ce que mesure la comparaison, dit une fois en tête de tableau. */
export const CP_WINDOW_MEANING = (sumDays, offsetDays) =>
  `Passages comptés sur les ${sumDays ?? '—'} derniers jours publiés, à côté des mêmes ${sumDays ?? '—'} jours ${offsetDays ?? '—'} jours plus tôt (même jour de la semaine). Des comptes de navires, rien de plus.`;

/**
 * Mots que la section ne doit jamais porter. Un passage de navire est une
 * mesure de trafic, pas un signal sur un prix ni un jugement sur une région.
 * `check:macro-chokepoints` les cherche par frontière de mot, dans les trois
 * fichiers ET dans les textes servis.
 */
export const FORBIDDEN_CP_WORDS = [
  'signal',
  'haussier',
  'baissier',
  'alerte',
  'danger',
  'crise',
  'blocage',
  'bloqué',
  'fermé',
  'fermeture',
  'perturbation',
  'inquiétant',
  'rassurant',
  'favorable',
  'défavorable',
  'tension',
  'anormal',
  'effondrement',
  'acheter',
  'vendre',
];
