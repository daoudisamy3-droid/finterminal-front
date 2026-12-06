// F92 : le back écarte les achats faits par un plan (salariés, dividendes
// réinvestis) et les compte (`signal.n_plan_purchase_excluded`, D117) ; l'écran
// dit le compte sous le tableau. Rendu sur la fixture de la VRAIE route
// (`scripts/fixtures/insiders_plan_2026_12_06.json`) passée par le vrai
// normaliseur : TSM en écarte 48, EOG aucun.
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
  readFileSync(join(__dirname, '..', 'scripts', 'fixtures', 'insiders_plan_2026_12_06.json'), 'utf8')
);
const clone = (o) => JSON.parse(JSON.stringify(o));

function renderBody(body) {
  insiders = extractInsiderTransactions(body);
  return render(
    <MemoryRouter initialEntries={['/actions/TSM']}>
      <Routes>
        <Route path="/actions/:symbol" element={<SmartMoneyTab view="inities" />} />
      </Routes>
    </MemoryRouter>
  );
}
const note = () => screen.queryByText(/faits? par un plan/);

afterEach(cleanup);

describe('Initiés — achats par un plan écartés', () => {
  it('TSM : le compte servi est dit, sous le tableau', () => {
    expect(FX.TSM.data.signal.n_plan_purchase_excluded).toBe(48);
    renderBody(FX.TSM);
    expect(note().textContent).toBe(
      '48 achats faits par un plan (achat des salariés, dividendes réinvestis) sur la fenêtre : écartés du tableau et des comptes.'
    );
    const table = screen.getByRole('table');
    expect(table.compareDocumentPosition(note()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(table.contains(note())).toBe(false);
  });

  it('un seul achat : au singulier', () => {
    const body = clone(FX.TSM);
    body.data.signal.n_plan_purchase_excluded = 1;
    renderBody(body);
    expect(note().textContent).toBe(
      '1 achat fait par un plan (achat des salariés, dividendes réinvestis) sur la fenêtre : écarté du tableau et des comptes.'
    );
  });

  it('EOG, compte à 0 : rien', () => {
    expect(FX.EOG.data.signal.n_plan_purchase_excluded).toBe(0);
    renderBody(FX.EOG);
    expect(screen.getByRole('table')).toBeTruthy();
    expect(note()).toBeNull();
  });

  it('champ absent (ancien corps) : rien, jamais un 0 inventé', () => {
    const body = clone(FX.TSM);
    delete body.data.signal.n_plan_purchase_excluded;
    renderBody(body);
    expect(note()).toBeNull();
  });
});
