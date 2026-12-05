// Libellés des rapports et communiqués 10-Q / 10-K (F63). Un 2.02 déposé après
// le dernier rapport n'est jamais appelé « communiqué » : mesuré au back (D88),
// 52 sur 61 le sont devenus, 9 non.

export const TITLE = 'Rapports et résultats déposés à la SEC (10-Q, 10-K)';
export const INTRO =
  'Les textes sont lus à la SEC à ta demande, en anglais et tels que déposés, sans résumé. La première lecture peut prendre une vingtaine de secondes.';

export const AFTER_TITLE = 'Déposé après le dernier rapport';
export const AFTER_NOTE =
  'Dépôt sous la rubrique 2.02 (résultats d’exploitation) qui attend encore son rapport. L’index ne dit pas ce qu’il contient : ouvre-le pour le savoir.';
export const OTHERS_TITLE = 'Autres dépôts sous la rubrique 2.02, rattachés à aucun rapport';

export const OTHERS_NOTE =
  'Leur texte ne se lit pas ici : ouvre-les depuis Événements › Dépôts SEC.';

export const ITEM_202= (form, date) => `${form} du ${date} · rubrique 2.02`;
export const NO_EXHIBIT = 'aucune pièce jointe annoncée dans l’index';
export const PERIOD = (date) => `période close le ${date}`;
export const FILED = (date) => `déposé le ${date}`;
export const RELEASE = (form, date) => `communiqué : ${form} du ${date}`;

export const READ_RELEASE = 'Lire le communiqué';
export const READ_MDNA = 'Lire l’analyse de la direction';
export const READ_EXHIBIT = 'Lire la pièce jointe';
export const CLOSE = 'Fermer le texte';
export const EDGAR_LINK = 'Voir le dépôt à la SEC';
export const SOURCE = (form, date, type) => [`${form} déposé le ${date}`, type].filter(Boolean).join(' · ');
export const PART = (part, parts) => `Partie ${part} sur ${parts}`;
export const PREVIOUS = 'Partie précédente';
export const NEXT = 'Partie suivante';
export const RETRY = 'Réessayer';

export const NONE_REASONS = {
  foreign:
    'Aucun 10-Q ni 10-K : société étrangère. Ses publications passent par des 6-K, dans la carte « Communiqués déposés à la SEC » de cette page.',
  no_periodic_report: 'Aucun 10-Q ni 10-K dans l’index de la SEC.',
};
export const NONE_UNKNOWN = (code) => `Aucun rapport servi (${code}).`;

export const RELEASE_REASONS = {
  no_item_202_8k_between_period_end_and_report:
    'aucun communiqué rattaché : pas de 8-K rubrique 2.02 entre la fin de période et le dépôt',
};
export const RELEASE_UNKNOWN = (code) => (code ? `aucun communiqué rattaché (${code})` : 'aucun communiqué rattaché');

export const TEXT_REASONS = {
  mdna_not_extracted: 'L’analyse de la direction n’a pas pu être isolée dans ce rapport.',
  no_press_release_exhibit: 'Ce dépôt ne porte aucune pièce de communiqué.',
  no_item_202_8k_between_period_end_and_report: 'Aucun communiqué n’est rattaché à ce rapport.',
  exceeds_payload_limit: 'Ce texte est trop lourd pour être servi.',
  document_unreadable: 'Le document n’a pas pu être lu par le lecteur de la SEC',
};
export const TEXT_UNKNOWN = (code) => `Texte non servi (${code}).`;
export const TEXT_FAILED = 'La lecture a échoué : la SEC répond lentement ou pas du tout.';
export const TEXT_MALFORMED = 'Réponse du texte illisible.';
export const FAILED_REASON = 'Les rapports n’ont pas pu être lus.';
export const MALFORMED_REASON = 'Réponse des rapports illisible.';
