// Libellés des plus-values au format 2074 (F52). Un code du back ne doit jamais
// arriver à l'écran tel quel.

// Les colonnes du cadre 510, dans l'ordre du formulaire.
export const COLUMNS_2074 = [
  { key: 'l512', label: '512 · Date' },
  { key: 'l514', label: '514 · Prix de vente unitaire' },
  { key: 'l515', label: '515 · Quantité' },
  { key: 'l516', label: '516 · Vente brute' },
  { key: 'l517', label: '517 · Frais de vente' },
  { key: 'l518', label: '518 · Vente nette' },
  { key: 'l520', label: '520 · Prix d’achat moyen' },
  { key: 'l521', label: '521 · Prix d’acquisition' },
  { key: 'l522', label: '522 · Frais d’acquisition' },
  { key: 'l523', label: '523 · Prix de revient' },
  { key: 'l524', label: '524 · Résultat' },
];

export const UNAVAILABLE_REASONS = {
  no_isin: 'Non calculé : vente saisie sans code ISIN',
  operation_without_isin: 'Non calculé : une opération de ce titre n’a pas de code ISIN',
  sale_exceeds_stock: 'Non calculé : vente supérieure aux titres achetés dans le carnet',
  earlier_sale_exceeds_stock:
    'Non calculé : une vente précédente dépasse les titres achetés, le carnet est incomplet',
  no_ecb_fixing_on_acquisition: 'Non calculé : pas de cours de change BCE le jour d’un achat',
  no_ecb_fixing_on_sale: 'Non calculé : pas de cours de change BCE le jour de la vente',
  ecb_unavailable: 'Non calculé : la BCE n’a pas répondu, réessayer plus tard',
};

export const GENERIC_UNAVAILABLE = 'Non calculé';

export const LINE_CAVEATS = {
  negative_net_sale:
    'À vérifier : les frais dépassent la vente, la ligne 518 est négative et le formulaire n’en dit rien',
  same_day_buy_before_sale:
    'À vérifier : achat et vente le même jour, l’achat est compté avant la vente',
  splits_unavailable:
    'À vérifier : les divisions d’actions n’ont pas pu être lues, les quantités peuvent être fausses',
};

export const GENERIC_CAVEAT = 'Un point à vérifier sur cette ligne';

export const SOURCE_FILES = {
  'impots-notice-2074-2026.md': 'Notice de la 2074 (2026)',
  'bofip-plus-values-pmp-2026-12-01.md': 'BOFiP, plus-values',
};
