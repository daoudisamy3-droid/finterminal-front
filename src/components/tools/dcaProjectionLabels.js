/**
 * Libellés de la fourchette d'un plan de versements (F18). Les phrases de
 * méthode (lois, composition, hypothèse, ce qui n'est pas compris, base du
 * départ) sont SERVIES par le back et rendues telles quelles : elles ne sont
 * pas ici.
 */

export const DCA_TITLE = 'Fourchette d’un plan de versements';

export const DCA_WHAT_IT_IS =
  'Ton portefeuille d’aujourd’hui comme départ, un versement chaque fin de mois, un taux que tu saisis : ' +
  'le serveur rejoue les variations passées de ce portefeuille, mois par mois, pour donner une fourchette de la valeur finale. ' +
  'Le taux est le tien, aucun n’est proposé ; seul l’aléa vient de l’historique.';

export const DCA_STATES = {
  idle: 'Rien n’a encore été calculé : remplis le formulaire puis « Calculer la fourchette ».',
  unavailable: 'Aucune position ouverte : il n’y a pas de portefeuille de départ.',
  failed: {
    title: 'Le serveur n’a pas répondu',
    detail: 'Les prix du portefeuille n’ont pas pu être lus. Réessaie dans un instant.',
  },
  malformed: {
    title: 'Réponse illisible',
    detail: 'Le serveur a répondu sous une forme que l’écran ne sait pas lire : aucun chiffre n’est montré plutôt qu’un chiffre faux.',
  },
  refused: 'Paramètres refusés par le serveur',
};

export const DCA_LABELS = {
  band: 'Valeur finale, 8 chemins sur 10 entre',
  p10: '1 chemin sur 10 finit sous',
  p50: 'Médiane',
  p90: '1 chemin sur 10 finit au-dessus de',
  mean: 'Moyenne des chemins',
  below: 'Chemins qui finissent sous le versé',
  paidIn: 'Total versé (départ compris)',
  goalFv: 'Même calcul sans aléa (simulateur d’objectif)',
  witness: 'Témoin : loi normale à la volatilité de la même série',
  witnessGap: 'Écart du témoin à la fourchette servie',
  sensitivity: 'La volatilité n’est pas stable : le témoin aux deux extrêmes',
  sensitivityGap: 'écart au témoin',
  window: 'Historique rejoué',
  inputs: 'Paramètres lus par le serveur',
};
