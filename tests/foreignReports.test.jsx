// R45-2 : la carte des 6-K rendue sur la fixture de la VRAIE route. Le smoke
// tourne sans back et ne voit que l'état d'erreur.
import { describe, it, expect, vi, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';

import ForeignReportsCard from '../src/components/calendar/ForeignReportsCard';
import { useTickerForeignReports } from '../src/hooks/useTickerForeignReports';

vi.mock('../src/hooks/useTickerForeignReports', () => ({ useTickerForeignReports: vi.fn() }));

const FIX = JSON.parse(
  readFileSync(join(__dirname, '..', 'scripts', 'fixtures', 'foreign_reports_2026_12_01.json'), 'utf8')
);
const page = () => document.body.textContent;
const serve = (key, allKey = key) =>
  useTickerForeignReports.mockImplementation((_symbol, all) => ({
    data: FIX[all ? allKey : key],
    isLoading: false,
    isError: false,
  }));

afterEach(cleanup);

describe('Communiqués 6-K, sur la vraie route', () => {
  it('RIO : cinq dépôts, le sujet jamais écrit, un lien vers chaque document', () => {
    serve('RIO', 'RIO_all');
    render(<ForeignReportsCard symbol="RIO" />);
    expect(page()).toContain('25 dépôts depuis le');
    expect(page()).toContain('5 affichés sur 25');
    expect(screen.getAllByText('sujet non extrait')).toHaveLength(5);
    expect(screen.getAllByRole('link', { name: 'Lire le document' })).toHaveLength(5);
    expect(page()).not.toContain('Phase 0');
    fireEvent.click(screen.getByRole('button', { name: 'Voir les 25' }));
    expect(screen.getAllByText('sujet non extrait')).toHaveLength(25);
    expect(page()).not.toContain('affichés sur');
  });

  it('EOG : un zéro lu se dit « Aucun 6-K déposé depuis »', () => {
    serve('EOG');
    render(<ForeignReportsCard symbol="EOG" />);
    expect(page()).toContain('Aucun 6-K déposé depuis le');
    expect(page()).not.toContain('Non relu');
  });

  it('CRWD : un titre hors du jeu se dit « Non relu », jamais « aucun 6-K »', () => {
    serve('CRWD');
    render(<ForeignReportsCard symbol="CRWD" />);
    expect(page()).toContain('Non relu');
    expect(page()).toContain(FIX.CRWD.foreign_reports_detail);
    expect(page()).not.toContain('Aucun 6-K déposé');
  });

  it('chargement et panne', () => {
    useTickerForeignReports.mockReturnValue({ data: undefined, isLoading: false, isError: true });
    render(<ForeignReportsCard symbol="RIO" />);
    expect(page()).toContain('Les 6-K n’ont pas pu être lus.');
  });
});
