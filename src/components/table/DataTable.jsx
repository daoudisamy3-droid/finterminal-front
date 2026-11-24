import { useMemo } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import {
  createSortedRowModel,
  rowSortingFeature,
  tableFeatures,
  useTable,
} from '@tanstack/react-table';
import VirtualList, { VIRTUAL_THRESHOLD } from '../virtual/VirtualList';

// Le tableau commun (F4-c, tâche 3 de la vague 2 du labo), sur TanStack
// Table v9. Hors de `src/components/ui/`, intouchable ici (le labo l'y
// mettait) : importé par son chemin, comme `Panel` et `BlockGroup`.
// Sans `sortable`, le DOM est celui de l'ancien `ui/DataTable`, classe par
// classe (`tests/dataTable.test.jsx` l'épingle).

const ALIGN_CLASS = {
  left: 'text-left',
  right: 'text-right',
  center: 'text-center',
};

const ARIA_SORT = { asc: 'ascending', desc: 'descending' };

// Déclarées une fois, hors du composant : une référence stable, sinon le
// tableau se reconstruirait à chaque rendu.
const features = tableFeatures({
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
});

// Nombres entre eux : ordre numérique. Le reste : comparaison française.
// Les valeurs absentes n'arrivent jamais ici, `sortUndefined` les range.
function compareValues(a, b) {
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  return String(a).localeCompare(String(b), 'fr');
}

const isAbsent = (v) => v === null || v === undefined || Number.isNaN(v);

export default function DataTable({
  columns,
  rows,
  denseMode = true,
  sortable = false,
  virtual = null,
  compact = false,
}) {
  const cellPaddingY = denseMode ? 'py-1.5' : 'py-2.5';
  // `compact` (F17) : tableau à beaucoup de colonnes. Mesuré à 1 440 px sur les
  // douze colonnes des positions : à `px-3`, « 15,82 % » et « $ 131,87 » se
  // coupaient sur deux lignes. L'en-tête, lui, garde le droit de passer à la ligne.
  const cellPaddingX = compact ? 'px-2' : 'px-3';
  const cellWrap = compact ? ' whitespace-nowrap' : '';

  const columnDefs = useMemo(
    () =>
      columns.map((col) => ({
        id: col.key,
        header: col.label,
        // Une absence devient `undefined` : `sortUndefined: 'last'` la garde
        // en fin dans les deux sens, jamais lue comme 0.
        accessorFn: (row) => {
          const v = col.sortValue ? col.sortValue(row) : row[col.key];
          return isAbsent(v) ? undefined : v;
        },
        sortFn: (rowA, rowB, columnId) =>
          compareValues(rowA.getValue(columnId), rowB.getValue(columnId)),
        sortUndefined: 'last',
        sortDescFirst: false,
        enableSorting: sortable && col.sortable !== false,
      })),
    [columns, sortable],
  );

  const table = useTable({
    features,
    columns: columnDefs,
    data: rows,
    // Troisième clic : retour à l'ordre servi.
    enableSortingRemoval: true,
  });

  const colByKey = (key) => columns.find((c) => c.key === key);
  const modelRows = table.getRowModel().rows;

  // `head(sticky)` : fenêtré, l'en-tête reste en haut du cadre qui défile.
  const head = (sticky) => (
    <thead className={sticky ? 'sticky top-0 z-10 bg-bg-card' : undefined}>
      <tr className="border-b border-border">
        {table.getHeaderGroups()[0].headers.map((header) => {
          const col = colByKey(header.column.id);
          const alignClass = ALIGN_CLASS[col.align] || ALIGN_CLASS.right;
          const canSort = header.column.getCanSort();
          const sorted = canSort ? header.column.getIsSorted() : false;
          return (
            <th
              key={col.key}
              aria-sort={canSort ? ARIA_SORT[sorted] || 'none' : undefined}
              className={`text-xxs uppercase tracking-wider text-text-tertiary font-medium py-2 ${cellPaddingX} ${alignClass}`}
            >
              {canSort ? (
                <button
                  type="button"
                  onClick={header.column.getToggleSortingHandler()}
                  className="inline-flex items-center gap-1 uppercase tracking-wider hover:text-text-primary focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-2"
                >
                  {col.label}
                  {/* Une colonne triable le montre avant tout clic. */}
                  {sorted === 'asc' && <ArrowUp size={12} aria-hidden="true" />}
                  {sorted === 'desc' && <ArrowDown size={12} aria-hidden="true" />}
                  {!sorted && (
                    <ArrowUpDown size={12} aria-hidden="true" data-sort-icon="none" className="opacity-40" />
                  )}
                </button>
              ) : (
                col.label
              )}
            </th>
          );
        })}
      </tr>
    </thead>
  );

  const renderRow = (tRow) => {
    const row = tRow.original;
    return (
      <tr
        key={row.id ?? tRow.index}
        className="border-b border-border hover:bg-bg-hover transition-colors"
      >
        {columns.map((col) => {
          const alignClass = ALIGN_CLASS[col.align] || ALIGN_CLASS.right;
          let content;
          if (col.render) {
            content = col.render(row);
          } else {
            const raw = row[col.key];
            content = raw === null || raw === undefined ? '—' : raw;
          }
          return (
            <td
              key={col.key}
              className={`font-mono text-[13px] text-text-primary font-tabular ${cellPaddingY} ${cellPaddingX} ${alignClass}${cellWrap}`}
            >
              {content}
            </td>
          );
        })}
      </tr>
    );
  };

  // `virtual` (F4-d) : au-delà du seuil, seules les lignes visibles sont
  // montées, dans l'ordre du modèle (le tri éventuel compris). En deçà, ou
  // sans l'option, le DOM est l'ancien.
  const threshold = virtual?.threshold ?? VIRTUAL_THRESHOLD;
  if (virtual && modelRows.length > threshold) {
    return (
      <VirtualList
        as="table"
        items={modelRows}
        threshold={threshold}
        getKey={(tRow) => tRow.original.id ?? tRow.index}
        renderItem={renderRow}
        head={head(true)}
        colSpan={columns.length}
        estimateSize={virtual.estimateSize}
        ariaLabel={virtual.ariaLabel}
        height={virtual.height}
      />
    );
  }

  return (
    <div className="w-full overflow-x-auto">
      <table className="w-full border-collapse">
        {head(false)}
        <tbody>{modelRows.map(renderRow)}</tbody>
      </table>
    </div>
  );
}
