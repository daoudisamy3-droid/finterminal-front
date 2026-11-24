import { describe, it, expect } from 'vitest';
import { render, screen, within, fireEvent } from '@testing-library/react';
import DataTable from '../src/components/table/DataTable.jsx';
import summary from '../scripts/fixtures/summary_v11_2026_09_14.json';

// F4-c (tâche 3 de la vague 2 du labo). Le tableau commun passe sur
// TanStack Table v9 : sans option, le DOM reste celui de l'ancien
// `components/ui/DataTable` ; avec `sortable`, l'en-tête devient un bouton.
// Revue du plan, point 3 : une valeur absente reste en fin dans les deux sens.

const columns = [
  { key: 'name', label: 'Nom', align: 'left' },
  { key: 'weight', label: 'Poids', align: 'right', render: (r) => (r.weight == null ? '—' : `${r.weight} %`) },
];
const rows = [
  { id: 'a', name: 'Bravo', weight: 10 },
  { id: 'b', name: 'Alpha', weight: null },
  { id: 'c', name: 'Charlie', weight: 2 },
  { id: 'd', name: 'Delta', weight: 30 },
];
const names = () =>
  within(screen.getAllByRole('rowgroup')[1]).getAllByRole('row').map((tr) => tr.firstChild.textContent);
const poidsTh = () => screen.getByRole('columnheader', { name: /Poids/ });

describe('DataTable sans option', () => {
  it("garde le DOM de l'ancien tableau, classe par classe", () => {
    const { container } = render(<DataTable columns={columns} rows={rows} />);
    expect(container.firstChild.className).toBe('w-full overflow-x-auto');
    expect(container.querySelector('table').className).toBe('w-full border-collapse');
    expect(container.querySelector('thead').getAttribute('class')).toBeNull();
    expect(container.querySelector('thead tr').className).toBe('border-b border-border');
    expect(container.querySelector('th').className).toBe(
      'text-xxs uppercase tracking-wider text-text-tertiary font-medium py-2 px-3 text-left',
    );
    expect(container.querySelector('tbody tr').className).toBe(
      'border-b border-border hover:bg-bg-hover transition-colors',
    );
    expect(container.querySelector('td').className).toBe(
      'font-mono text-[13px] text-text-primary font-tabular py-1.5 px-3 text-left',
    );
    expect(container.querySelectorAll('tbody tr')).toHaveLength(4);
    expect(names()).toEqual(['Bravo', 'Alpha', 'Charlie', 'Delta']);
  });
  it('affiche un tiret pour null sans render, et le mode aéré', () => {
    const { container } = render(<DataTable columns={[{ key: 'weight', label: 'P' }]} rows={rows} denseMode={false} />);
    expect(container.querySelectorAll('tbody td')[1].textContent).toBe('—');
    expect(container.querySelector('td')).toHaveClass('py-2.5', 'text-right');
  });
  it('sans sortable, aucun bouton, aucune icône, aucun aria-sort', () => {
    const { container } = render(<DataTable columns={columns} rows={rows} />);
    expect(screen.queryAllByRole('button')).toHaveLength(0);
    expect(container.querySelector('th svg')).toBeNull();
    expect(poidsTh()).not.toHaveAttribute('aria-sort');
  });
  it('un tableau vide garde son en-tête', () => {
    const { container } = render(<DataTable columns={columns} rows={[]} />);
    expect(container.querySelectorAll('th')).toHaveLength(2);
    expect(container.querySelectorAll('tbody tr')).toHaveLength(0);
  });
});

describe('DataTable compact (F17)', () => {
  // Mesuré dans Chromium à 1 440 px : douze colonnes à `px-3` coupaient
  // « 15,82 % » et « $ 131,87 » sur deux lignes dans les positions ouvertes.
  it('resserre les colonnes et ne coupe pas une valeur', () => {
    const { container } = render(<DataTable columns={columns} rows={rows} compact sortable />);
    for (const td of container.querySelectorAll('td')) {
      expect(td).toHaveClass('px-2', 'whitespace-nowrap');
      expect(td).not.toHaveClass('px-3');
    }
    for (const th of container.querySelectorAll('th')) {
      expect(th).toHaveClass('px-2');
      expect(th).not.toHaveClass('px-3', 'whitespace-nowrap');
    }
  });
});

describe('DataTable sortable', () => {
  it('cycle croissant, décroissant, puis ordre servi', () => {
    render(<DataTable columns={columns} rows={rows} sortable />);
    const btn = screen.getByRole('button', { name: /Poids/ });
    expect(btn).toHaveAttribute('type', 'button');
    expect(poidsTh()).toHaveAttribute('aria-sort', 'none');
    fireEvent.click(btn);
    expect(poidsTh()).toHaveAttribute('aria-sort', 'ascending');
    expect(names()).toEqual(['Charlie', 'Bravo', 'Delta', 'Alpha']);
    fireEvent.click(btn);
    expect(poidsTh()).toHaveAttribute('aria-sort', 'descending');
    expect(names()).toEqual(['Delta', 'Bravo', 'Charlie', 'Alpha']);
    fireEvent.click(btn);
    expect(poidsTh()).toHaveAttribute('aria-sort', 'none');
    expect(names()).toEqual(['Bravo', 'Alpha', 'Charlie', 'Delta']);
  });
  it('trier une colonne remet les autres à « none »', () => {
    render(<DataTable columns={columns} rows={rows} sortable />);
    fireEvent.click(screen.getByRole('button', { name: /Poids/ }));
    fireEvent.click(screen.getByRole('button', { name: /Nom/ }));
    expect(poidsTh()).toHaveAttribute('aria-sort', 'none');
    expect(screen.getByRole('columnheader', { name: /Nom/ })).toHaveAttribute('aria-sort', 'ascending');
    expect(names()).toEqual(['Alpha', 'Bravo', 'Charlie', 'Delta']);
  });
  it('null, undefined et NaN restent en fin dans les deux sens, jamais lus comme 0', () => {
    const r = [...rows, { id: 'e', name: 'Echo' }, { id: 'f', name: 'Fox', weight: NaN }, { id: 'g', name: 'Golf', weight: 0 }];
    render(<DataTable columns={columns} rows={r} sortable />);
    const btn = screen.getByRole('button', { name: /Poids/ });
    fireEvent.click(btn);
    expect(names().slice(0, 4)).toEqual(['Golf', 'Charlie', 'Bravo', 'Delta']);
    expect(names().slice(-3).sort()).toEqual(['Alpha', 'Echo', 'Fox']);
    fireEvent.click(btn);
    expect(names().slice(0, 4)).toEqual(['Delta', 'Bravo', 'Charlie', 'Golf']);
    expect(names().slice(-3).sort()).toEqual(['Alpha', 'Echo', 'Fox']);
  });
  it('sortValue trie sur la valeur brute, pas sur le texte rendu', () => {
    const cols = [
      { key: 'name', label: 'Nom', align: 'left' },
      { key: 'v', label: 'Valeur', render: (r) => `${r.v} €`, sortValue: (r) => r.v },
    ];
    const data = [{ id: 1, name: 'x', v: 9 }, { id: 2, name: 'y', v: 100 }];
    render(<DataTable columns={cols} rows={data} sortable />);
    fireEvent.click(screen.getByRole('button', { name: /Valeur/ }));
    expect(names()).toEqual(['x', 'y']);
  });
  it('chaînes comparées en français', () => {
    const data = [{ id: 1, name: 'zèbre' }, { id: 2, name: 'Éclair' }, { id: 3, name: 'abc' }];
    render(<DataTable columns={[{ key: 'name', label: 'Nom', align: 'left' }]} rows={data} sortable />);
    fireEvent.click(screen.getByRole('button', { name: /Nom/ }));
    expect(names()).toEqual(['abc', 'Éclair', 'zèbre']);
  });
  it('une colonne `sortable: false` reste un simple titre', () => {
    const cols = [columns[0], { ...columns[1], sortable: false }];
    render(<DataTable columns={cols} rows={rows} sortable />);
    expect(screen.queryByRole('button', { name: /Poids/ })).toBeNull();
    expect(poidsTh()).not.toHaveAttribute('aria-sort');
    expect(screen.getByRole('button', { name: /Nom/ })).toBeInTheDocument();
  });
  it('icône atténuée avant tout clic, direction ensuite, toujours masquée aux lecteurs', () => {
    render(<DataTable columns={columns} rows={rows} sortable />);
    const icon = () => screen.getByRole('button', { name: /Poids/ }).querySelector('svg');
    expect(icon()).toHaveAttribute('aria-hidden', 'true');
    expect(icon()).toHaveAttribute('data-sort-icon', 'none');
    expect(icon()).toHaveClass('opacity-40');
    fireEvent.click(screen.getByRole('button', { name: /Poids/ }));
    expect(icon()).toHaveAttribute('aria-hidden', 'true');
    expect(icon()).not.toHaveAttribute('data-sort-icon');
  });
  it('sur les positions servies par /portfolio/summary : poids décroissant, et un effet de change nul reste une valeur', () => {
    // `summary_v11_2026_09_14.json` : corps servi par la route, six positions.
    const positions = summary.open_positions.map((p) => ({ ...p, id: p.ticker }));
    const cols = [
      { key: 'ticker', label: 'Position', align: 'left' },
      { key: 'weight', label: 'Poids' },
      { key: 'fx_effect_eur', label: 'Effet devise €' },
    ];
    render(<DataTable columns={cols} rows={positions} sortable />);
    const poids = screen.getByRole('button', { name: /Poids/ });
    fireEvent.click(poids);
    fireEvent.click(poids);
    expect(names()).toEqual(['TMDX', 'TTAN', 'EOG', 'RIO', 'AIXA', 'AIXA.DE']);
    fireEvent.click(screen.getByRole('button', { name: /Effet devise/ }));
    // Les deux lignes en euros ont un effet de change MESURÉ à 0 : rangées
    // entre −0,37 et +0,12, pas en fin comme une absence.
    expect(names()).toEqual(['TMDX', 'AIXA', 'AIXA.DE', 'RIO', 'TTAN', 'EOG']);
  });
  it('des lignes neuves servies gardent le tri choisi', () => {
    const { rerender } = render(<DataTable columns={columns} rows={rows} sortable />);
    fireEvent.click(screen.getByRole('button', { name: /Poids/ }));
    rerender(<DataTable columns={columns} rows={[...rows, { id: 'z', name: 'Zoulou', weight: 5 }]} sortable />);
    expect(names()).toEqual(['Charlie', 'Zoulou', 'Bravo', 'Delta', 'Alpha']);
  });
});
