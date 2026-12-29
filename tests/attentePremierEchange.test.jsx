// F106 : une ligne qui attend son premier échange après une division d'actions
// le dit (back D140, `v19`, `split_scale_unknown`), à l'accueil et en Synthèse.
// Corps des VRAIES routes : `0SZ.F`, divisée le 08/12/2026, sans échange depuis.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import FX from '../scripts/fixtures/attente_premier_echange_2026_12_08.json';
import { normalizePortfolioBenchmark } from '../src/utils/portfolioSeries';
import { formatCurrency } from '../src/utils/format';

const { state, none } = vi.hoisted(() => ({
  state: { summary: null, benchmark: null },
  none: () => ({ default: () => null }),
}));
vi.mock('../src/hooks/usePortfolioSummary', () => ({ usePortfolioSummary: () => state.summary }));
vi.mock('../src/hooks/usePortfolioBenchmark', () => ({ usePortfolioBenchmark: () => state.benchmark }));
vi.mock('../src/components/portfolio/PortfolioValueChart', none);
vi.mock('../src/components/portfolio/UnrecordedDividends', none);
vi.mock('../src/components/portfolio/CloseCheckCard', none);
vi.mock('../src/components/portfolio/SectorExposureCard', none);
vi.mock('../src/components/portfolio/TransactionsTable', none);
vi.mock('../src/components/portfolio/TransactionImport', none);
vi.mock('../src/components/portfolio/EurUsdCard', none);

import DashboardHome from '../src/pages/DashboardHome';
import PortfolioPage from '../src/pages/PortfolioPage';

const flat = (s) => s.replace(/\s+/g, ' ');
const ok = (data) => ({ data, isLoading: false, isError: false });
const serve = (key) => {
  state.summary = ok(FX[key].summary.body);
  state.benchmark = ok(normalizePortfolioBenchmark(FX[key].benchmark.body));
};
const show = (ui) => render(<MemoryRouter>{ui}</MemoryRouter>);
const text = () => flat(document.body.textContent);
const row = (ticker) =>
  flat(screen.getAllByRole('row').find((r) => within(r).queryByText(ticker)).textContent);
const card = (ticker) => flat(screen.getByText(ticker, { selector: 'a *' }).closest('a').textContent);

const SHORT = 'en attente du premier échange après une division';

describe('une division sans échange depuis', () => {
  beforeEach(() => serve('split_scale'));

  it('Synthèse : la raison sur la ligne, jamais « non précisée » ni le code', () => {
    show(<PortfolioPage panel="synthese" />);
    expect(row('0SZ.F')).toContain(SHORT);
    expect(row('AIXA.DE')).not.toContain(SHORT);
    expect(text()).not.toMatch(/split_scale_unknown|non précisée/);
  });

  it('Synthèse : la phrase longue dit que la valeur revient au premier échange', () => {
    show(<PortfolioPage panel="synthese" />);
    expect(text()).toContain('0SZ.F n’est pas valorisée : le titre divise ou vient de diviser ses actions');
    expect(text()).toContain('sa valeur revient au premier échange après la division');
  });

  it('la quantité n’est pas dite « d’après les ordres » : le plan a été lu', () => {
    show(<PortfolioPage panel="synthese" />);
    expect(row('0SZ.F')).not.toContain('d’après les ordres');
  });

  it('accueil : la carte dit la raison et jamais 0,00 €', () => {
    show(<DashboardHome />);
    expect(card('0SZ.F')).toContain(SHORT);
    expect(card('0SZ.F')).not.toContain(flat(formatCurrency(0, 'EUR')));
    expect(flat(screen.getByTestId('portfolio-value').textContent)).toContain('Sans 0SZ.F');
  });
});

it('le témoin seul : rien de plus à l’écran', () => {
  serve('valued');
  show(<PortfolioPage panel="synthese" />);
  expect(text()).not.toMatch(/premier échange|Sans 0SZ|valorisée :/);
});
