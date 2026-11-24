import { cloneElement, useRef } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';

// Les listes longues (F4-d, tâche 4 de la vague 2 du labo), sur TanStack
// Virtual. Seul fichier du dépôt qui importe la bibliothèque. Hors de
// `src/components/ui/`, intouchable ici (le labo l'y mettait) : importé par son
// chemin, comme `Panel`, `BlockGroup` et `DataTable`.
//
// Jusqu'à `threshold` éléments, rien ne change : rendu plein, DOM d'avant.
// Au-delà, un cadre à défilement focalisable (flèches, Page suivante au
// clavier) ne monte que les lignes visibles, plus une marge. L'ordre est celui
// reçu : rien n'est trié ni filtré ici.

export const VIRTUAL_THRESHOLD = 50;

const defaultKey = (item, index) => item?.id ?? index;

/**
 * `as="list"` : un `<ul>`, chaque élément dans un `<li>` ; `renderItem` rend le
 * contenu. `className` habille le `<ul>` du rendu plein, `gap` (px) espace les
 * lignes du rendu fenêtré.
 *
 * `as="table"` : un `<table>` valide, `head` est son `<thead>` ; `renderItem`
 * rend une `<tr>`. Fenêtré, deux lignes d'espacement `aria-hidden` (haut et
 * bas) tiennent la hauteur des lignes non montées. Le rendu plein d'un tableau
 * reste à l'appelant (`DataTable`), qui garde son DOM.
 */
export default function VirtualList({ items, threshold = VIRTUAL_THRESHOLD, ...props }) {
  if (items.length <= threshold) {
    return <PlainList items={items} {...props} />;
  }
  return <WindowedList items={items} {...props} />;
}

function PlainList({ items, renderItem, getKey = defaultKey, className = '' }) {
  return (
    <ul className={className}>
      {items.map((item, index) => (
        <li key={getKey(item, index)}>{renderItem(item, index)}</li>
      ))}
    </ul>
  );
}

function WindowedList({
  items,
  renderItem,
  getKey = defaultKey,
  estimateSize,
  ariaLabel,
  as = 'list',
  head = null,
  colSpan = 1,
  height = '70vh',
  gap = 0,
  tableClassName = 'w-full border-collapse',
}) {
  const scrollRef = useRef(null);
  const virtualizer = useVirtualizer({
    count: items.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => estimateSize,
    getItemKey: (index) => getKey(items[index], index),
    overscan: 6,
    gap,
  });

  const rows = virtualizer.getVirtualItems();
  const before = rows.length > 0 ? rows[0].start : 0;
  const after = rows.length > 0 ? virtualizer.getTotalSize() - rows[rows.length - 1].end : 0;

  const frame = (children) => (
    <div
      ref={scrollRef}
      role="region"
      aria-label={ariaLabel}
      tabIndex={0}
      data-virtual-list={items.length}
      className="w-full overflow-auto overscroll-contain focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-2"
      style={{ height }}
    >
      {children}
    </div>
  );

  if (as === 'table') {
    return frame(
      <table className={tableClassName}>
        {head}
        <tbody>
          {before > 0 && <Spacer height={before} colSpan={colSpan} />}
          {rows.map((row) =>
            cloneElement(renderItem(items[row.index], row.index), {
              key: row.key,
              ref: virtualizer.measureElement,
              'data-index': row.index,
            }),
          )}
          {after > 0 && <Spacer height={after} colSpan={colSpan} />}
        </tbody>
      </table>,
    );
  }

  return frame(
    <ul
      className="list-none p-0 m-0 flex flex-col"
      style={{ paddingTop: before, paddingBottom: after, gap }}
    >
      {rows.map((row) => (
        <li key={row.key} ref={virtualizer.measureElement} data-index={row.index}>
          {renderItem(items[row.index], row.index)}
        </li>
      ))}
    </ul>,
  );
}

function Spacer({ height, colSpan }) {
  return (
    <tr aria-hidden="true" data-virtual-spacer="">
      <td colSpan={colSpan} style={{ height, padding: 0, border: 0 }} />
    </tr>
  );
}
