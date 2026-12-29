// F98 : l'accueil et la Synthèse montrent le résultat de TOUTES les lignes,
// vendues comprises. `/summary` est simulé sur les corps de la VRAIE route.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import FX from '../scripts/fixtures/summary_toutes_lignes_2026_12_07.json';
import { formatCurrency, formatPercent } from '../src/utils/format';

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
const block = () => flat(screen.getByTestId('all-lines').textContent);
const SCREENS = [
  ['accueil', () => <DashboardHome />],
  ['synthèse', () => <PortfolioPage panel="synthese" />],
];
const show = (ui) => render(<MemoryRouter>{ui()}</MemoryRouter>);

beforeEach(() => serve('sold'));

describe.each(SCREENS)('Performance toutes lignes — %s', (_, ui) => {
  it('le total, sa base, les deux parts et les dividendes manquants', () => {
    show(ui);
    const { all_lines: all, total_pnl_eur: open } = FX.sold.body.totals;
    expect(block()).toContain(flat(`+${formatCurrency(all.pnl_eur, 'EUR')}`));
    expect(block()).toContain(flat(formatPercent(all.pnl_pct)));
    expect(block()).toContain('du total acheté');
    expect(block()).toContain(flat(`Lignes vendues ${formatCurrency(all.closed_lines_eur, 'EUR')}`));
    expect(block()).toContain('AIXA.DE, RIO');
    expect(open).not.toBe(all.pnl_eur);
  });

  it('une ligne sans cours : « — » et la raison', () => {
    serve('no_valuation');
    show(ui);
    expect(block()).toContain('—');
    expect(block()).toContain('une ligne détenue n’est pas valorisée');
    expect(block()).not.toContain('no_valuation');
  });

  it('un serveur d’avant D131 ne montre pas l’ancien chiffre', () => {
    serve('before_v15');
    show(ui);
    expect(block()).toContain('Non servi par cette version du serveur');
    expect(block()).not.toContain(flat(formatCurrency(FX.before_v15.body.totals.total_pnl_eur, 'EUR')));
  });
});

// Les notes `v15` sur le change du réalisé sont parties avec F99 (back D132) :
// `tests/realise.test.jsx` épingle ce qui les remplace.
