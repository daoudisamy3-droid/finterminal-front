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
// `ABBV` lisait 100 $, `RS` la paie d'un autre. D213 : `WU` publie la sienne
// sans que le back la lise, `TIPT` rendait la paie d'un dirigeant.
export const MEDIAN_REASON_LABELS = {
  ratio_mismatch:
    'Le montant lu dans le dépôt ne s’accorde ni avec le ratio publié ni avec la paie du dirigeant — chiffre retiré',
  not_read: 'La société le publie dans son dépôt, mais nous n’avons pas su le lire',
  executive_total: 'Le montant lu dans le dépôt était la paie d’un dirigeant — chiffre retiré',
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

// D217 : l'erreur d'échelle est chez l'émetteur, rien n'est recalculé.
// D218 : un rendement publié en pourcentage (WLDN, -15,59) n'est pas à la bonne
// échelle mais dans la mauvaise unité ; une seule formule dit les deux cas.
const WITHHELD_FIELDS = {
  peoTotalComp: 'rémunération attribuée',
  peoActuallyPaidComp: 'rémunération effectivement versée',
  totalShareholderReturn: 'TSR',
};
const enumerate = (items) =>
  items.length > 1 ? `${items.slice(0, -1).join(', ')} et ${items.at(-1)}` : items[0];
export const SCALE_WITHHELD = (groups) =>
  'Montants retirés, la société les a déclarés à une échelle ou dans une unité fausse : ' +
  `${groups
    .map((g) => `${enumerate(g.fields.map((f) => WITHHELD_FIELDS[f]))} (${g.years})`)
    .join(' ; ')}.`;
// D220-2 : la société a balisé une date de fin d'exercice fausse, le back a lu la vraie.
export const DATES_CORRECTED = (items) =>
  'Dates d’exercice corrigées : la société a balisé une autre date que celle de son exercice. ' +
  `${items.map((d) => `exercice clos le ${d.kept} (balisé : ${d.tagged})`).join(' ; ')}.`;
export const PAY_IN_TABLE =
  'La paie attribuée se lit dans le tableau des dirigeants ci-dessous, pour les exercices qu’il couvre.';

// D208-2 : « Equity Awards » chez `ORI` ou `BRKR`, sans dire actions ou options.
// « de plus » n'a de sens qu'à côté de lignes servies (PHM : aucune).
export const PAY_ROWS_NOT_READ = (n, served) =>
  `La société publie ${n} ligne${n > 1 ? 's' : ''} de paie${served > 0 ? ' de plus' : ''} ` +
  'que nous n’avons pas su lire.';

// D210-7 : le back compte les écarts sans dire qui se trompe ; l'écran non plus.
export const PAY_ROWS_OFF_TOTAL = (n) =>
  `Sur ${n} ligne${n > 1 ? 's' : ''}, les montants ne font pas le total publié : ` +
  'l’émetteur additionne mal, ou une colonne n’a pas été lue.';

// D208-4 : PRK, « Annual Incentive Compensation », prime ou intéressement.
export const UNCLASSIFIED_NOTE =
  'Sous certaines lignes, des montants que la société publie sous un intitulé à elle : ils comptent dans le total, sans être rangés dans une colonne.';

export const EQUITY_AWARDS_NOTE =
  'Attributions non précisées : l’émetteur ne dit pas s’il s’agit d’actions ou d’options. Elles sont comptées à part, jamais ajoutées aux actions.';

// La colonne n'existe que si le tableau en porte, juste après les options, avec
// l'intitulé publié sous le nom français.
export function withEquityAwards(columns, rows, titles) {
  if (!rows.some((row) => row.equityAwards != null)) return columns;
  const at = columns.findIndex(({ key }) => key === 'optionAwards') + 1;
  const column = {
    key: 'equityAwards',
    label: 'Attributions non précisées',
    sub: titles?.length ? titles.map((t) => `« ${t} »`).join(', ') : null,
  };
  return [...columns.slice(0, at), column, ...columns.slice(at)];
}
