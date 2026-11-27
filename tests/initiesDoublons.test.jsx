// F26 : le back ne compte qu'une fois la transaction déclarée par deux dépôts et
// compte les lignes écartées (`signal.n_duplicate_excluded`, D43-1) ; l'écran dit
// le compte sous le tableau. Rendu sur la fixture de la VRAIE route
// (`scripts/fixtures/insiders_doublons_2026_11_27.json`) passée par le vrai
// normaliseur : TTAN en écarte 6, NAVN 18, EOG aucune.
import { describe, it, expect, afterEach, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { render, screen, cleanup } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import SmartMoneyTab from '../src/pages/ticker-tabs/SmartMoneyTab';
import { extractInsiderTransactions } from '../src/utils/tickerData';

let insiders;
vi.mock('../src/hooks/useTickerInsiders', () => ({
  useTickerInsiders: () => ({ isLoading: false, isError: false, data: insiders }),
}));
vi.mock('../src/hooks/useTickerProfile', () => ({
  useTickerProfile: () => ({ data: { currency: 'USD' } }),
}));

const FX = JSON.parse(
  readFileSync(join(__dirname, '..', 'scripts', 'fixtures', 'insiders_doublons_2026_11_27.json'), 'utf8')
);
const clone = (o) => JSON.parse(JSON.stringify(o));

function renderBody(body) {
  insiders = extractInsiderTransactions(body);
  return render(
    <MemoryRouter initialEntries={['/actions/TTAN']}>
      <Routes>
        <Route path="/actions/:symbol" element={<SmartMoneyTab view="inities" />} />
      </Routes>
    </MemoryRouter>
  );
}
const note = () => screen.queryByText(/déjà déclarée par un autre dépôt/);

afterEach(cleanup);

describe('Initiés — lignes en double écartées', () => {
  it('TTAN : le compte servi est dit, sous le tableau, à côté des zéros', () => {
    expect(FX.TTAN.data.signal.n_duplicate_excluded).toBe(6);
    renderBody(FX.TTAN);
    expect(note().textContent).toBe(
      '6 lignes qui répétaient une transaction déjà déclarée par un autre dépôt Form 4 sur la fenêtre : écartées du tableau et des comptes.'
    );
    const table = screen.getByRole('table');
    expect(table.compareDocumentPosition(note()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(table.contains(note())).toBe(false);
    expect(screen.getByText(/à 0 action/)).toBeTruthy();
  });

  it('NAVN : 18 lignes', () => {
    renderBody(FX.NAVN);
    expect(note().textContent.startsWith('18 lignes qui répétaient')).toBe(true);
  });

  it('une seule ligne : au singulier', () => {
    const body = clone(FX.TTAN);
    body.data.signal.n_duplicate_excluded = 1;
    renderBody(body);
    expect(note().textContent).toBe(
      '1 ligne qui répétait une transaction déjà déclarée par un autre dépôt Form 4 sur la fenêtre : écartée du tableau et des comptes.'
    );
  });

  it('EOG, compte à 0 : rien', () => {
    expect(FX.EOG.data.signal.n_duplicate_excluded).toBe(0);
    renderBody(FX.EOG);
    expect(screen.getByRole('table')).toBeTruthy();
    expect(note()).toBeNull();
  });

  it('champ absent (ancien corps) : rien, jamais un 0 inventé', () => {
    const body = clone(FX.TTAN);
    delete body.data.signal.n_duplicate_excluded;
    renderBody(body);
    expect(note()).toBeNull();
  });
});
