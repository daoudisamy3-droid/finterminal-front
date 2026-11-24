import DataTable from './DataTable';

// Données de démonstration, intitulées « exemple » : aucun chiffre ci-dessous
// n'est une mesure.

export default { title: 'Tableaux / DataTable' };

const COLUMNS = [
  { key: 'nom', label: 'Ligne', align: 'left' },
  { key: 'quantite', label: 'Quantité' },
  { key: 'poids', label: 'Poids (exemple)' },
];

const ROWS = [
  { id: 'a', nom: 'Ligne exemple A', quantite: 12, poids: 0.3 },
  { id: 'b', nom: 'Ligne exemple B', quantite: 3, poids: 0.1 },
  { id: 'c', nom: 'Ligne exemple C', quantite: 40, poids: 0.6 },
];

// Une valeur absente se lit « — », jamais 0 ; le tri la garde en fin.
const ROWS_ABSENCE = [...ROWS, { id: 'd', nom: 'Ligne exemple D (valeur absente)', quantite: null, poids: null }];

export const Simple = () => <DataTable columns={COLUMNS} rows={ROWS} />;

export const Triable = () => <DataTable columns={COLUMNS} rows={ROWS_ABSENCE} sortable />;

export const Aere = () => <DataTable columns={COLUMNS} rows={ROWS} denseMode={false} />;

export const ValeurAbsente = () => <DataTable columns={COLUMNS} rows={ROWS_ABSENCE} />;
