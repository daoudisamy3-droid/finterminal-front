// Libellés de la vue « Segments et zones » (R35-2). Les noms des membres sont
// ceux du dépôt, en anglais, recopiés tels quels.

// Classe d'axe servie dans `axes` (tableau du back, jamais le libellé du dépôt).
export const AXIS_CLASS_LABELS = {
  segment: 'segment',
  zone: 'zone',
  produit: 'produit',
  propre: 'axe propre à la société',
};

// `not_in_dataset` arrive avec sa phrase (`detail`), la base injoignable non.
export const UNAVAILABLE_REASONS = {
  store_unreachable: 'La base des chiffres enregistrés est injoignable pour le moment : ce n’est pas une absence, réessaie plus tard.',
  not_in_dataset: 'Ce titre n’est pas dans le jeu des chiffres enregistrés.',
};

export const NO_SUM_NOTE =
  'Aucune somme ni part n’est calculée : les lignes peuvent se recouvrir (une zone peut en contenir une autre, un croisement reprend un total déjà écrit).';

export const LABEL_NOTE =
  'Noms tels que le dépôt les donne, en anglais ; le code technique est écrit dessous, car un nom peut être faux.';
