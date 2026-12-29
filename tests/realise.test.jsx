// F99 : le « P&L réalisé » est au change de chaque opération (back D132, `v16`),
// et une ligne encore détenue montre ce que ses ventes ont déjà rapporté.
// `/summary` est simulé sur les corps de la VRAIE route.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import FX from '../scripts/fixtures/summary_realise_2026_12_07.json';
import { formatCurrency } from '../src/utils/format';
import { NO_RATE, RULE_OPERATION, RULE_READING } from '../src/utils/realizedPnl';

const { state, none } = vi.hoisted(() => ({
  state: { query: null },
  none: () => ({ default: () => null }),
}));
vi.mock('../src/hooks/usePortfolioSummary', () => ({ usePortfolioSummary: () => state.query }));
vi.mock('../src/components/portfolio/PerformanceHeader', none);
vi.mock('../src/components/portfolio/PortfolioValueChart', none);
vi.mock('../src/components/portfolio/UnrecordedDividends', none);
vi.mock('../src/components/portfolio/CloseCheckCard', none);
vi.mock('../src/components/portfolio/SectorExposureCard', none);

import DashboardHome from '../src/pages/DashboardHome';
import PortfolioPage from '../src/pages/PortfolioPage';

const flat = (s) => s.replace(/\s+/g, ' ');
const serve = (key) => {
  state.query = { data: FX[key].body, isLoading: false, isError: false };
};
const SCREENS = [
  ['accueil', () => <DashboardHome />],
  ['synthèse', () => <PortfolioPage panel="synthese" />],
];
const show = (ui) => render(<MemoryRouter>{ui()}</MemoryRouter>);
const notes = () => flat(screen.getByTestId('realized-notes').textContent);
const rio = FX.partial.body.open_positions.find((r) => r.ticker === 'RIO');
const signed = (v) => flat(`${v > 0 ? '+' : ''}${formatCurrency(v, 'EUR')}`);

beforeEach(() => serve('partial'));

describe.each(SCREENS)('P&L réalisé — %s', (_, ui) => {
  it('dit sa règle de change, hors dividendes', () => {
    show(ui);
    expect(notes()).toContain(RULE_OPERATION);
    expect(notes()).not.toMatch(/change d’aujourd’hui|jour de la lecture/);
  });

  it('nomme la ligne encore détenue dont il compte une vente', () => {
    show(ui);
    expect(notes()).toContain(`RIO ${signed(rio.realized_pnl_eur)}`);
  });

  it('une vente sans taux : la raison, jamais 0', () => {
    serve('fx_unknown');
    show(ui);
    expect(notes()).toContain(NO_RATE);
  });

  it('un serveur d’avant D132 garde la règle d’avant', () => {
    serve('before_v16');
    show(ui);
    expect(notes()).toContain(RULE_READING);
    expect(notes()).not.toContain('encore détenues');
  });
});

describe('Positions ouvertes de la Synthèse', () => {
  it('la ligne allégée montre son résultat de vente, à part', () => {
    show(SCREENS[1][1]);
    const row = screen.getAllByRole('row').find((r) => within(r).queryByText('RIO'));
    expect(flat(row.textContent)).toContain(`Déjà vendu : ${signed(rio.realized_pnl_eur)}, hors de ce montant`);
  });

  it('une ligne sans vente n’en dit rien', () => {
    show(SCREENS[1][1]);
    const row = screen.getAllByRole('row').find((r) => within(r).queryByText('AIXA.DE'));
    expect(row.textContent).not.toContain('Déjà vendu');
  });
});
