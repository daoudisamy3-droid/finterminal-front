// Libellés FR des clés machine servies par /governance.
// Aucune clé du back ne doit atteindre l'écran : une clé inconnue rend `null`
// et le composant n'affiche rien, plutôt que de laisser fuiter `say_on_pay`.

// Pourquoi un chiffre a été retiré du bloc pay ratio. Le back ne relaie jamais
// une valeur qu'il sait contredite par un autre champ ; il dit laquelle et
// pourquoi. On traduit sa raison plutôt que d'écrire « indisponible ».
export const DEGRADED_REASON_LABELS = {
  ceo_comp_mismatch:
    'Le dépôt donne deux montants différents pour la rémunération du dirigeant — chiffre retiré',
};

// Même règle pour le salaire médian (`median_unavailable_reason`, back D173) :
// `ABBV` lisait 100 $, `RS` la paie d'un autre.
export const MEDIAN_REASON_LABELS = {
  ratio_mismatch:
    'Le montant lu dans le dépôt ne s’accorde ni avec le ratio publié ni avec la paie du dirigeant — chiffre retiré',
};

// Nature de la résolution soumise au vote.
export const PROPOSAL_TYPE_LABELS = {
  director_election: 'Élection des administrateurs',
  auditor_ratification: 'Ratification des commissaires aux comptes',
  say_on_pay: 'Vote consultatif sur les rémunérations',
  company_proposal: 'Résolution de la société',
  shareholder_proposal: "Résolution d'actionnaire",
  equity_plan: "Plan d'actionnariat",
};

// Recommandation du conseil. Deux valeurs seulement dans le contrat back, et
// leur contraste doit se lire d'un coup d'oeil : un conseil qui recommande de
// voter CONTRE une résolution d'actionnaire est exactement l'information de
// gouvernance qu'on vient chercher (JPM : 4 résolutions sur 7).
export const BOARD_RECOMMENDATION_MAP = {
  FOR: {
    label: 'POUR',
    color: 'text-semantic-positive',
    bg: 'bg-semantic-positive-bg',
    title: 'Le conseil recommande de voter POUR',
  },
  AGAINST: {
    label: 'CONTRE',
    color: 'text-semantic-negative',
    bg: 'bg-semantic-negative-bg',
    title: 'Le conseil recommande de voter CONTRE',
  },
};

// Colonnes du tableau de rémunération nominative, dans l'ordre de lecture du
// proxy : fixe, puis variable, puis total.
export const COMPENSATION_COLUMNS = [
  { key: 'salary', label: 'Salaire' },
  { key: 'bonus', label: 'Bonus' },
  { key: 'stockAwards', label: 'Actions' },
  { key: 'optionAwards', label: 'Options' },
  { key: 'nonEquityIncentive', label: 'Incitatifs' },
  { key: 'otherCompensation', label: 'Autres' },
  { key: 'total', label: 'Total' },
];

export const DIRECTOR_COLUMNS = [
  { key: 'feesEarned', label: 'Jetons de présence' },
  { key: 'stockAwards', label: 'Actions' },
  { key: 'optionAwards', label: 'Options' },
  { key: 'otherCompensation', label: 'Autres' },
  { key: 'total', label: 'Total' },
];
