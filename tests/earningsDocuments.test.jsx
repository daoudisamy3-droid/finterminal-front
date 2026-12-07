// F63 : les rapports et communiqués 10-Q / 10-K, rendus sur la fixture de la
// VRAIE route (`scripts/fixtures/earnings_documents_2026_12_05.json`). Le smoke
// tourne sans back et ne voit que l'état d'erreur.
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';

import EarningsDocumentsCard from '../src/components/calendar/EarningsDocumentsCard';
import { useTickerForeignReports } from '../src/hooks/useTickerForeignReports';
import { useTickerEarningsDocument } from '../src/hooks/useTickerEarningsDocument';

vi.mock('../src/hooks/useTickerForeignReports', () => ({ useTickerForeignReports: vi.fn() }));
vi.mock('../src/hooks/useTickerEarningsDocument', () => ({ useTickerEarningsDocument: vi.fn() }));

const FIX = JSON.parse(
  readFileSync(join(__dirname, '..', 'scripts', 'fixtures', 'earnings_documents_2026_12_05.json'), 'utf8')
);
const asFetched = (e) =>
  e._http_status === 404 ? { unavailable: true, detail: e.detail, symbol: e.symbol } : e;
const page = () => document.body.textContent;
const serveList = (key) =>
  useTickerForeignReports.mockReturnValue({ data: asFetched(FIX[key]), isLoading: false, isError: false });
const idle = { data: undefined, isLoading: true, isError: false };
const serveText = (pick) =>
  useTickerEarningsDocument.mockImplementation((_symbol, request) => {
    const key = pick(request);
    return key ? { data: FIX[key], isLoading: false, isError: false } : idle;
  });

// Accolades : une fonction rendue par `beforeEach` serait rappelée en nettoyage.
beforeEach(() => {
  serveText(() => null);
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('Rapports et résultats 10-Q / 10-K, sur la vraie route', () => {
  it('TTAN : huit rapports, le 2.02 du 03/12 à part, sans être appelé « communiqué », rien lu à l’affichage', () => {
    serveList('TTAN');
    render(<EarningsDocumentsCard symbol="TTAN" />);
    expect(screen.getAllByRole('button', { name: 'Lire l’analyse de la direction' })).toHaveLength(8);
    expect(screen.getAllByRole('button', { name: 'Lire le communiqué' })).toHaveLength(8);
    const after = screen.getByTestId('apres-dernier-rapport').textContent;
    expect(after).toContain('03/12/2026');
    expect(after).toContain('rubrique 2.02');
    expect(after.toLowerCase()).not.toContain('communiqué');
    expect(useTickerEarningsDocument).not.toHaveBeenCalled();
  });

  it('TTAN : au clic, le texte du 2.02 tel que servi, avec son lien EDGAR', () => {
    serveList('TTAN');
    serveText((r) => (r.accession === '0001638826-26-000122' && r.document === 'release' ? 'TTAN_pending' : null));
    render(<EarningsDocumentsCard symbol="TTAN" />);
    fireEvent.click(screen.getByRole('button', { name: 'Lire la pièce jointe' }));
    expect(page()).toContain('ServiceTitan Announces Fiscal Third Quarter Financial Results');
    expect(screen.getByRole('link', { name: 'Voir le dépôt à la SEC' }).getAttribute('href')).toBe(
      FIX.TTAN_pending.data.source_document.edgar_url
    );
  });

  it('TTAN : une analyse de la direction illisible dit sa raison et garde le lien', () => {
    serveList('TTAN');
    serveText((r) => (r.document === 'mdna' ? 'TTAN_mdna' : null));
    render(<EarningsDocumentsCard symbol="TTAN" />);
    fireEvent.click(screen.getAllByRole('button', { name: 'Lire l’analyse de la direction' })[0]);
    expect(page()).toContain('n’a pas pu être lu');
    expect(page()).toContain('AttributeError');
    expect(screen.getByRole('link', { name: 'Voir le dépôt à la SEC' })).toBeTruthy();
  });

  it('EOG : un texte en deux parties, la seconde sur demande', () => {
    serveList('EOG');
    serveText((r) => (r.part === 2 ? 'EOG_release_2' : 'EOG_release_1'));
    render(<EarningsDocumentsCard symbol="EOG" />);
    fireEvent.click(screen.getAllByRole('button', { name: 'Lire le communiqué' })[0]);
    expect(page()).toContain('Partie 1 sur 2');
    fireEvent.click(screen.getByRole('button', { name: 'Partie suivante' }));
    expect(page()).toContain('Partie 2 sur 2');
  });

  it('EOG : les 2.02 rattachés à aucun rapport sont datés, sans lecture (la route les refuse)', () => {
    serveList('EOG');
    render(<EarningsDocumentsCard symbol="EOG" />);
    expect(page()).toContain('aucune pièce jointe');
    expect(page()).toContain('Leur texte ne se lit pas ici');
    expect(screen.queryByRole('button', { name: 'Lire la pièce jointe' })).toBeNull();
  });

  it('RIO : société étrangère, une phrase qui renvoie aux 6-K', () => {
    serveList('RIO');
    render(<EarningsDocumentsCard symbol="RIO" />);
    expect(page()).toContain('6-K');
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('chargement, panne de la liste, panne du texte', () => {
    useTickerForeignReports.mockReturnValue({ data: undefined, isLoading: false, isError: true });
    render(<EarningsDocumentsCard symbol="TTAN" />);
    expect(page()).toContain('Les rapports n’ont pas pu être lus.');
    cleanup();
    serveList('TTAN');
    const refetch = vi.fn();
    useTickerEarningsDocument.mockReturnValue({ data: undefined, isLoading: false, isError: true, refetch });
    render(<EarningsDocumentsCard symbol="TTAN" />);
    fireEvent.click(screen.getByRole('button', { name: 'Lire la pièce jointe' }));
    fireEvent.click(screen.getByRole('button', { name: 'Réessayer' }));
    expect(refetch).toHaveBeenCalled();
  });
});
