import VirtualList from './VirtualList';
import DataTable from '../table/DataTable';

// Données de démonstration, intitulées « exemple » : aucun chiffre ci-dessous
// n'est une mesure.

export default { title: 'Tableaux / VirtualList' };

const lignes = (n) => Array.from({ length: n }, (_, i) => ({ id: i, nom: `Ligne exemple ${i + 1}` }));

const Ligne = (item) => <div className="px-3 py-2 text-xs border-b border-border">{item.nom}</div>;

// Jusqu'au seuil (50), le DOM est celui d'une liste ordinaire.
export const SousLeSeuil = () => <VirtualList items={lignes(30)} renderItem={Ligne} />;

// Au-delà : seules les lignes visibles, plus une marge, sont montées.
export const Fenetree = () => (
  <VirtualList
    items={lignes(500)}
    renderItem={Ligne}
    estimateSize={33}
    ariaLabel="Liste d'exemple de 500 lignes"
    height="320px"
  />
);

const COLUMNS = [
  { key: 'nom', label: 'Ligne', align: 'left' },
  { key: 'rang', label: 'Rang (exemple)' },
];

export const TableauFenetre = () => (
  <DataTable
    columns={COLUMNS}
    rows={lignes(500).map((l) => ({ ...l, rang: l.id + 1 }))}
    virtual={{ estimateSize: 33, ariaLabel: "Tableau d'exemple de 500 lignes", height: '320px' }}
  />
);
