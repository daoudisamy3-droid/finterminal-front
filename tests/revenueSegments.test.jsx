// R35-2 : le chiffre d'affaires par segment et par zone rendu sur la fixture de
// la VRAIE route (`scripts/fixtures/revenue_segments_2026_11_30.json`). Le smoke
// tourne sans back et ne voit que l'état d'erreur ; ici on lit ce que l'écran
// écrit sur des corps servis.
import { describe, it, expect, vi, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';

import RevenueSegmentsSection from '../src/components/fundamentals/RevenueSegmentsSection';
import { extractRevenueSegments } from '../src/utils/revenueSegments';

const FIX = JSON.parse(
  readFileSync(join(__dirname, '..', 'scripts', 'fixtures', 'revenue_segments_2026_11_30.json'), 'utf8')
);
const asFetched = (e) =>
  e._http_status === 404 && e.error === 'out_of_coverage'
    ? { unavailable: true, detail: e.detail, symbol: e.symbol }
    : e;
const served = (key) => ({ data: extractRevenueSegments(asFetched(FIX[key])), isLoading: false, isError: false });
const page = () => document.body.textContent.replace(/[  ]/g, ' ');
const LAST = { fiscalYearEnd: null, all: false };
const show = (result, selection = LAST, onSelect = () => {}) =>
  render(<RevenueSegmentsSection result={result} selection={selection} onSelect={onSelect} />);

afterEach(cleanup);

describe('Segments et zones, sur la vraie route', () => {
  it('TMDX : les deux zones, le montant servi, et aucune somme annoncée comme telle', () => {
    show(served('TMDX'));
    expect(page()).toContain('Par segment et zone');
    expect(page()).toContain('584,70 M $');
    expect(page()).toContain('16,70 M $');
    expect(page()).toContain('All Other Countries');
    expect(page()).toContain('tmdx:OtherCountriesMember');
    expect(page()).toContain('Aucune somme ni part n’est calculée');
    expect(page()).not.toContain('%');
    expect(page()).not.toContain('Total');
  });

  it('un autre exercice et la liste complète se demandent, rien n’est recalculé ici', () => {
    const onSelect = vi.fn();
    show(served('TMDX'), LAST, onSelect);
    expect(screen.getByRole('button', { name: '31/12/2025' }).getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: '31/12/2024' }));
    expect(onSelect).toHaveBeenLastCalledWith({ fiscalYearEnd: '2024-12-31', all: false });
    expect(page()).toContain('6 lignes croisant plus de 2 critères');
    fireEvent.click(screen.getByRole('button', { name: 'Tout afficher' }));
    expect(onSelect).toHaveBeenLastCalledWith({ fiscalYearEnd: null, all: true });
  });

  it('liste complète : le produit est une colonne, et le retour à la liste courte est offert', () => {
    show(served('TMDX_all'), { fiscalYearEnd: null, all: true });
    expect(page()).toContain('Par segment, zone et produit');
    expect(page()).toContain('Liver revenue');
    expect(page()).toContain('459,42 M $');
    expect(screen.getByRole('button', { name: 'Revenir à la liste courte' })).toBeTruthy();
  });

  it('changement en cours : les chiffres d’avant sont dits tels', () => {
    show({ ...served('TMDX'), isPlaceholderData: true }, { fiscalYearEnd: '2024-12-31', all: false });
    expect(screen.getByRole('status').textContent).toContain('encore ceux d’avant');
  });

  it('VOXR : dépôt lu sans découpage, aucun tableau', () => {
    show(served('VOXR'));
    expect(page()).toContain('Dépôt lu, aucun découpage');
    expect(document.querySelector('table')).toBeNull();
  });

  it('hors du jeu, base injoignable et hors SEC : trois phrases différentes', () => {
    show(served('AAPL'));
    expect(page()).toContain('le jeu ne couvre que la watchlist');
    cleanup();
    show(served('store_unreachable'));
    expect(page()).toContain('injoignable pour le moment');
    cleanup();
    show(served('AIXA.DE'));
    expect(page()).toContain('n\'est pas un symbole SEC');
  });

  it('chargement, puis lecture en échec : on peut revenir au dernier exercice', () => {
    show({ isLoading: true, isError: false, data: undefined });
    expect(document.querySelector('table')).toBeNull();
    cleanup();
    const onSelect = vi.fn();
    show({ isLoading: false, isError: true, data: undefined }, { fiscalYearEnd: '2024-12-31', all: false }, onSelect);
    expect(page()).toContain('non lu pour ce ticker');
    fireEvent.click(screen.getByRole('button', { name: 'Revenir au dernier exercice' }));
    expect(onSelect).toHaveBeenCalledWith(LAST);
  });
});
