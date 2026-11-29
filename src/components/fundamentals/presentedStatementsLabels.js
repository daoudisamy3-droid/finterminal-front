// Libellés de la vue « Tels que publiés » (R34-2). Les libellés de LIGNE sont
// ceux du dépôt, en anglais, recopiés tels quels.

export const STATEMENTS = [
  { key: 'IncomeStatement', label: 'Compte de résultat' },
  { key: 'BalanceSheet', label: 'Bilan' },
  { key: 'CashFlowStatement', label: 'Flux de trésorerie' },
];

// Colonne servie dans `rows[].computed` (D78).
export const COMPUTED_MARK = 'somme calculée';
export const COMPUTED_LEGEND =
  '« Somme calculée » : montant additionné à la lecture du dépôt, qui ne publie pas ce montant tel quel.';

// `not_in_dataset` arrive avec sa phrase (`detail`), la base injoignable non.
export const UNAVAILABLE_REASONS = {
  store_unreachable: 'La base des comptes enregistrés est injoignable pour le moment : ce n’est pas une absence, réessaie plus tard.',
  not_in_dataset: 'Ce titre n’est pas dans le jeu des comptes enregistrés.',
};
