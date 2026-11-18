/**
 * Libellés du bloc « Prime de terme à 10 ans » (R58-2, back `#373` et D21).
 *
 * La série est une ESTIMATION DE MODÈLE (Kim-Wright, `THREEFYTP10`) : le back
 * le dit dans la `note` servie, rendue telle quelle AVANT le chiffre et le
 * graphique. Ce fichier n'écrit que les phrases d'absence ; la phrase sur le
 * modèle et l'écart mesuré n'est JAMAIS recopiée ici — une phrase figée côté
 * front serait la cinquième du dépôt à devenir fausse (la note de `#373`
 * l'était déjà, corrigée par D21).
 */

export const TERM_PREMIUM_KEY = 'term_premium_10y';

export const TERM_PREMIUM_TITLE = 'Prime de terme à 10 ans';

/** Badge rendu seulement quand la note servie est là pour le justifier. */
export const TERM_PREMIUM_BADGE = 'Estimation de modèle';

export const TERM_PREMIUM_STATES = {
  // Le groupe a répondu sans la clé : serveur d'avant `#373`.
  not_served: 'Ce serveur ne sert pas encore la prime de terme.',
  // La clé est là, à `null` : FRED n'a pas rendu la série à cette lecture.
  series_down: 'FRED n’a pas rendu la série de la prime de terme à cette lecture ; les autres taux du groupe restent servis.',
  // Corps sans groupe lisible.
  malformed: 'Réponse illisible : la prime de terme ne peut pas être affichée.',
};

/** Note absente d'un corps qui sert la valeur : on le dit, on n'en écrit pas une. */
export const TERM_PREMIUM_NOTE_MISSING =
  'Le serveur n’a pas joint sa note sur le modèle : la valeur est une estimation, à lire avec la note de la série.';

export const TERM_PREMIUM_HISTORY_TITLE = 'Historique 12 mois';

/**
 * Mots interdits dans les trois fichiers ET dans les textes servis : une
 * estimation de modèle n'est ni un signal ni une prévision de marché.
 */
export const FORBIDDEN_TERM_PREMIUM_WORDS = [
  'signal',
  'alerte',
  'tendu',
  'excessive',
  'excessif',
  'anormal',
  'anormale',
  'cher',
  'chère',
  'haussier',
  'baissier',
  'opportunité',
  'récession',
  'inquiétant',
  'rassurant',
  'favorable',
  'défavorable',
  'prévision',
];
