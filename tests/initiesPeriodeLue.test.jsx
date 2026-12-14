// F131 : « Fenêtre : X → Y » montrait les dates de la première et de la dernière
// transaction comptée, pas la période lue. La carte écrit désormais les deux à
// part. Rendu sur les fixtures de la VRAIE route (SPG, EOG, TSM) passées par le
// vrai normaliseur ; les cas sans transaction et sans durée en sont DÉRIVÉS.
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

const fixture = (name) =>
  JSON.parse(readFileSync(join(__dirname, '..', 'scripts', 'fixtures', name), 'utf8'));
const VOISIN = fixture('insiders_voisin_plan_2026_12_13.json'); // SPG, EOG
const PLAN = fixture('insiders_plan_2026_12_06.json'); // TSM (tronquée)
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
const period = () => screen.getByTestId('insider-window').textContent;

afterEach(cleanup);

describe('Initiés — la période lue, à part des dates des transactions', () => {
  it('SPG : toutes le même jour, une seule date et 180 jours lus', () => {
    expect([VOISIN.SPG.data.signal.window_start, VOISIN.SPG.data.signal.window_end])
      .toEqual(['2026-06-30', '2026-06-30']);
    renderBody(VOISIN.SPG);
    expect(period()).toContain('Période lue : les 180 derniers jours de déclarations');
    expect(period()).toContain('Transactions comptées : le 30/06/2026');
    expect(period()).not.toContain('→');
  });

  it('EOG : deux dates différentes', () => {
    renderBody(VOISIN.EOG);
    expect(period()).toContain('Transactions comptées : du 24/08/2026 au 25/09/2026');
  });

  it('TSM : lecture tronquée, la durée réellement lue et le bandeau', () => {
    renderBody(PLAN.TSM);
    expect(period()).toContain('Période lue : les 59 derniers jours de déclarations');
    expect(period()).toContain('Tronquée · dépôts très nombreux');
  });

  it('aucune transaction comptée : la période seule, aucune date', () => {
    const body = clone(VOISIN.EOG);
    body.data.signal.window_start = null;
    body.data.signal.window_end = null;
    renderBody(body);
    expect(period()).toContain('les 180 derniers jours');
    expect(period()).not.toContain('Transactions comptées');
  });

  it('durée non servie : « — », jamais la durée demandée', () => {
    const body = clone(VOISIN.EOG);
    delete body.data.signal.window_days_effective;
    renderBody(body);
    expect(period()).toContain('Période lue : —');
  });
});
