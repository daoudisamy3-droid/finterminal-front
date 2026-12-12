// Libellés du volume vendu à découvert en séance (F115, FINRA Reg SHO). Un
// volume n'est pas une position : aucun mot de jugement (`check:short-volume`
// les cherche), et la distinction avec la position courte est écrite.

export const TITLE = 'Volume vendu à découvert en séance';
export const INTRO =
  'Chaque jour de bourse, FINRA publie les actions vendues à découvert parmi les échanges hors bourse qui lui sont déclarés, et non dans tout le volume du titre. Ce n’est pas la position courte ci-dessus : ce chiffre compte des ventes du jour, pas des positions encore ouvertes.';
export const LATEST = (date, short, total, ratio) =>
  `Le ${date} : ${short} actions vendues à découvert sur ${total} déclarées, soit ${ratio}.`;
export const DATE_HEADER = 'Séance';
export const SHORT_HEADER = 'Vendu à découvert';
export const TOTAL_HEADER = 'Volume déclaré';
export const RATIO_HEADER = 'Part';
export const ROUNDED = 'Volumes publiés avec des décimales par FINRA, arrondis à l’action à l’écran.';
export const SEE_ALL = (n) => `Voir les ${n} séances`;
export const SEE_RECENT = 'Voir les 10 dernières';
export const GAPS = (list) => `Jours ouvrés sans publication (fêtes de marché comprises) : ${list}.`;
export const AGE = (n) => `Dernière séance publiée il y a ${n} jour${n > 1 ? 's' : ''}`;
export const SOURCE = 'Source : FINRA — volume quotidien Reg SHO';

export const NONE = 'FINRA ne publie aucune ligne pour ce titre sur les dernières séances.';
export const SILENT_REASON = 'FINRA n’a pas répondu';
export const FAILED_REASON = 'Volume à découvert en séance indisponible';
export const MALFORMED_REASON = 'Réponse illisible pour le volume à découvert en séance';
