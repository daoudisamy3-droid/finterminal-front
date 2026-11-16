// R16-2 : les phrases du `status` de `block_changes` (back #298). Une absence
// de comparaison dit sa raison ; aucune ne se lit comme « rien n'a changé ».
// Aucun mot de jugement : un écart daté entre deux dépôts du même détenteur.
export const CHANGE_STATUS_TEXT = {
  no_holder_cik: 'Détenteur sans identifiant SEC : jamais rapproché par son nom',
  no_filed_date: 'Date de dépôt absente : non comparé',
  no_previous_in_window: 'Aucun dépôt précédent dans les lignes servies',
  previous_unreadable: 'Dépôt précédent sans chiffres : non comparé',
  row_unreadable: 'Ce dépôt est sans chiffres : non comparé',
  previous_ambiguous: 'Deux dépôts le même jour précédent : précédent ambigu, non comparé',
};

export const CHANGE_STATUS_UNKNOWN = 'Comparaison non lisible';

export const CHANGE_WINDOW_FULL_NOTE =
  'liste coupée : un dépôt précédent plus ancien peut exister hors des lignes servies';

// Mots que ce bloc ne doit jamais afficher (vérifiés par check:block-changes).
export const FORBIDDEN_CHANGE_WORDS = [
  'activiste',
  'accumul',
  'achat',
  'vente',
  'bullish',
  'haussier',
  'baissier',
  'signal',
];
