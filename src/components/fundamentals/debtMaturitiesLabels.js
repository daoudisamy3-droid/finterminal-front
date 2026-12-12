// Libellés de l'échéancier de la dette (F116).

export const TITLE = 'Quand la dette doit être remboursée';

export const TRANCHES = [
  ['next_12_months', '1re année', 1],
  ['year_2', '2e année', 2],
  ['year_3', '3e année', 3],
  ['year_4', '4e année', 4],
  ['year_5', '5e année', 5],
  ['after_year_5', 'Au-delà de la 5e année', null],
];

export const PERIOD_HEADER = 'Période';
export const UNTIL_HEADER = 'Jusqu’à';
export const AMOUNT_HEADER = 'À rembourser';

export const INTRO = (end) =>
  `Capital de la dette à long terme à rembourser, tel que publié dans les comptes de l’exercice clos le ${end}. ` +
  'Les années se comptent à partir de cette date, pas d’aujourd’hui.';

export const LAG = (lag, latestEnd) =>
  `Cet échéancier a ${lag} exercice${lag > 1 ? 's' : ''} de retard : les derniers comptes annuels sont clos le ${latestEnd}, ` +
  'et ils ne le reprennent pas. La dette a pu être remboursée ou refinancée depuis.';

export const LATEST_DEBT = (latestEnd, amount) =>
  `Au bilan clos le ${latestEnd}, la dette à long terme publiée est de ${amount}.`;

export const FAMILY = {
  fixed: 'La société publie ces montants par exercice.',
  rolling: 'La société publie ces montants par périodes de douze mois à partir de la clôture.',
};

export const FILED = (form, filed) => `Dépôt ${form}, du ${filed}.`;

export const SOURCE = 'Source : comptes déposés à la SEC. « — » : montant non publié, ce n’est pas un zéro. Intérêts non compris.';

export const ABSENT = 'Échéancier non servi pour ce titre.';

export const REASONS = {
  no_schedule_filed: () =>
    'Aucun échéancier n’a été trouvé dans les comptes déposés. Cela ne veut pas dire que la société n’a pas de dette.',
  ifrs_schedule_not_read: () =>
    'Comptes en normes internationales (IFRS) : leur échéancier n’est pas lu. Cela ne veut pas dire que la société n’a pas de dette.',
  source_without_schedule: () =>
    'La source des comptes de ce titre ne publie pas d’échéancier. Cela ne veut pas dire que la société n’a pas de dette.',
  schedule_elapsed: (last) =>
    `Le dernier échéancier publié date de l’exercice clos le ${last} : les années qu’il couvre sont trop anciennes pour être montrées.`,
  long_term_debt_zero_at_latest_close: (last, latestEnd) =>
    `Le dernier échéancier publié date de l’exercice clos le ${last}, et au bilan clos le ${latestEnd}, la dette à long terme publiée est de 0 : ` +
    'il n’est donc pas montré. Ce zéro ne porte que sur la dette à long terme, pas sur les autres engagements de la société.',
  first_year_not_filed: (last) =>
    `L’échéancier de l’exercice clos le ${last} ne donne pas la première année : rien ne permet de vérifier que les montants sont rangés à la bonne année, il n’est donc pas montré.`,
};
