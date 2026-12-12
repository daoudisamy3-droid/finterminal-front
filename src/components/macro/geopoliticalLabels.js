/**
 * Libellés du bloc « Risque géopolitique » (F119) — table-driven : un code
 * servi inconnu reste écrit tel quel, aucune phrase inventée.
 */

/** Les deux fréquences de la route, le quotidien par défaut. */
export const GPR_FREQUENCIES = [
  { key: 'daily', label: 'Quotidien', points: 365 },
  // 1600 = le plafond de la route : tout le mensuel depuis 1900 y tient.
  { key: 'monthly', label: 'Mensuel depuis 1900', points: 1600 },
];

/** Les trois séries d'un indice, dans l'ordre d'affichage. */
export const GPR_SERIES = [
  { suffix: '', label: 'Total' },
  { suffix: '_acts', label: 'Faits' },
  { suffix: '_threats', label: 'Menaces' },
];

export const GPR_INDEXES = {
  gpr: 'Indice actuel',
  gprh: 'Indice historique',
};

export const GPR_UNAVAILABLE = {
  client_missing: 'Le serveur n’a pas de lecteur pour cette source : rien n’a été demandé.',
  network_error: 'Le site des auteurs n’a pas répondu.',
  file_unexpected_shape: 'Le fichier des auteurs a changé de forme : rien n’est lu plutôt que mal lu.',
};

export function gprUnavailableSentence(reason) {
  if (GPR_UNAVAILABLE[reason]) return GPR_UNAVAILABLE[reason];
  const status = /^http_(\d{3})$/.exec(reason ?? '');
  if (status) return `Le site des auteurs a répondu en erreur (${status[1]}).`;
  return reason ? `Source non lue (${reason}).` : 'Source non lue, sans raison servie.';
}

/** Mots interdits dans ce bloc : un indice se lit, il ne se juge pas. */
export const FORBIDDEN_GPR_WORDS = [
  'signal', 'alerte', 'élevé', 'faible', 'danger', 'dangereux', 'calme', 'extrême', 'extreme',
  'haussier', 'baissier', 'opportunité', 'acheter', 'vendre', 'seuil',
];
