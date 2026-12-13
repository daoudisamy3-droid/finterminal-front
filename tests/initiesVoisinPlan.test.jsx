// F123 : un achat SANS note dont le dépôt attribue un autre achat du même jour à
// un plan reste compté (back D164), mais l'écran le dit et marque la ligne.
// Rendu sur la fixture de la VRAIE route
// (`scripts/fixtures/insiders_voisin_plan_2026_12_13.json`) passée par le vrai
// normaliseur : SPG 17 sur 17, EOG aucun.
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
  readFileSync(join(__dirname, '..', 'scripts', 'fixtures', 'insiders_voisin_plan_2026_12_13.json'), 'utf8')
);
const clone = (o) => JSON.parse(JSON.stringify(o));

function renderBody(body) {
  insiders = extractInsiderTransactions(body);
  return render(
    <MemoryRouter initialEntries={['/actions/SPG']}>
      <Routes>
        <Route path="/actions/:symbol" element={<SmartMoneyTab view="inities" />} />
      </Routes>
    </MemoryRouter>
  );
}
const note = () => screen.queryByText(/attribue un autre achat|n’a pas été relue/);
const marks = () => screen.queryAllByText('à côté d’un plan');

afterEach(cleanup);

describe('Initiés — achats à côté d’un achat de plan', () => {
  it('SPG : le compte est dit sous le tableau, les lignes sont marquées', () => {
    expect(FX.SPG.data.signal.n_purchase_beside_plan).toBe(17);
    renderBody(FX.SPG);
    expect(note().textContent).toBe(
      '17 des 17 achats comptés n’ont aucune note, mais la même déclaration attribue un autre achat du même jour à un plan. Rien ne dit s’ils ont été décidés.'
    );
    const table = screen.getByRole('table');
    expect(table.compareDocumentPosition(note()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(marks()).toHaveLength(17);
  });

  it('un seul achat concerné : au singulier, une seule marque', () => {
    const body = clone(FX.SPG);
    body.data.signal.n_purchase_beside_plan = 1;
    body.data.transactions.forEach((t, i) => { t.beside_plan_purchase = i === 0; });
    renderBody(body);
    expect(note().textContent).toBe(
      '1 des 17 achats comptés n’a aucune note, mais la même déclaration attribue un autre achat du même jour à un plan. Rien ne dit s’il a été décidé.'
    );
    expect(marks()).toHaveLength(1);
  });

  it('le dénominateur compte tous les achats servis, au-delà des 30 lignes affichées', () => {
    const body = clone(FX.SPG);
    body.data.transactions = [...body.data.transactions, ...clone(body.data.transactions)];
    body.data.signal.n_purchase_beside_plan = 34;
    renderBody(body);
    expect(note().textContent.startsWith('34 des 34 achats comptés')).toBe(true);
  });

  it('EOG, compte à 0 : ni phrase ni marque', () => {
    expect(FX.EOG.data.signal.n_purchase_beside_plan).toBe(0);
    renderBody(FX.EOG);
    expect(screen.getByRole('table')).toBeTruthy();
    expect(note()).toBeNull();
    expect(marks()).toHaveLength(0);
  });

  it('null : la déclaration n’a pas été relue, jamais « aucun »', () => {
    const body = clone(FX.SPG);
    body.data.signal.n_purchase_beside_plan = null;
    body.data.transactions.forEach((t) => { t.beside_plan_purchase = null; });
    renderBody(body);
    expect(note().textContent).toBe(
      'Au moins un achat compté vient d’une déclaration qui n’a pas été relue : on ne sait pas s’il voisine un achat fait par un plan.'
    );
    expect(marks()).toHaveLength(0);
  });

  it('champ absent (ancien corps) : rien', () => {
    const body = clone(FX.SPG);
    delete body.data.signal.n_purchase_beside_plan;
    body.data.transactions.forEach((t) => { delete t.beside_plan_purchase; });
    renderBody(body);
    expect(note()).toBeNull();
    expect(marks()).toHaveLength(0);
  });
});
