/**
 * Libellés de la page « Outils » et du simulateur d'objectif (R64-2).
 * Les phrases de méthode (conventions, hypothèse, ce qui n'est pas compris)
 * sont SERVIES par le back et rendues telles quelles : elles ne sont pas ici.
 */

export const TOOLS_PAGE_TITLE = 'Outils';

export const GOAL_TITLE = 'Simulateur d’objectif';

export const GOAL_WHAT_IT_IS =
  'De l’arithmétique sur des montants que tu saisis : la valeur atteinte, le versement mensuel nécessaire ou la durée. ' +
  'Le taux est le tien, aucun n’est proposé. Ni impôt, ni frais, ni inflation ne sont comptés. Le calcul est fait par le serveur.';

export const GOAL_RATE_HELP =
  'Taux annuel effectif : ce que rapporte une année entière, mois composés compris, versements à part.';

export const GOAL_STATES = {
  idle: 'Rien n’a encore été calculé : remplis le formulaire puis « Calculer ».',
  failed: {
    title: 'Le serveur n’a pas répondu',
    detail: 'Le calcul n’a pas pu être demandé. Réessaie dans un instant.',
  },
  malformed: {
    title: 'Réponse illisible',
    detail: 'Le serveur a répondu sous une forme que l’écran ne sait pas lire : aucun chiffre n’est montré plutôt qu’un chiffre faux.',
  },
  refused: 'Paramètres refusés par le serveur',
};

export const GOAL_RESULT_LABELS = {
  effective: 'Au taux effectif saisi',
  witness: 'Témoin : taux annuel divisé par 12',
  gap: 'Écart du témoin',
  monthlyRate: 'Taux mensuel appliqué',
  inputs: 'Paramètres lus par le serveur',
};
