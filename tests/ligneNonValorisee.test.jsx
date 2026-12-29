// F103 : une ligne non valorisée dit pourquoi (back D137, `v17`), à l'accueil et
// en Synthèse, et rien de partiel ne passe pour un total. Corps des VRAIES routes.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import FX from '../scripts/fixtures/ligne_non_valorisee_2026_12_07.json';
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

beforeEach(() => serve('valued'));

const CASES = [
  ['split_plan', 'divisions d’actions non lues'],
  ['price', 'cours non reçu'],
  ['fx', 'taux de change non reçu'],
];

describe.each(CASES)('ligne non valorisée — %s', (key, short) => {
  beforeEach(() => serve(key));

  it('Synthèse : la raison sur la ligne, pas sur les autres', () => {
    show(<PortfolioPage panel="synthese" />);
    expect(row('NVDA')).toContain(short);
    expect(row('AIXA.DE')).not.toContain(short);
    expect(text()).not.toMatch(/split_plan_unavailable|price_unavailable|fx_unavailable|no_valuation/);
  });

  it('Synthèse et accueil : la valeur totale dit quelle ligne lui manque', () => {
    const { unmount } = show(<PortfolioPage panel="synthese" />);
    expect(flat(screen.getByTestId('portfolio-value').textContent)).toContain('Sans NVDA');
    unmount();
    show(<DashboardHome />);
    expect(flat(screen.getByTestId('portfolio-value').textContent)).toContain('Sans NVDA');
  });

  it('accueil : la carte dit la raison et « — », jamais 0,00 €', () => {
    show(<DashboardHome />);
    expect(card('NVDA')).toContain(short);
    expect(card('NVDA')).not.toContain(flat(formatCurrency(0, 'EUR')));
  });

  it('le taux du portefeuille et l’écart à l’indice ne sont pas servis faux', () => {
    show(<PortfolioPage panel="synthese" />);
    expect(text()).not.toContain('98,80');
    expect(text()).not.toContain('111,40');
    expect(text()).toContain('une ligne détenue n’est pas valorisée');
  });
});

describe('divisions non lues', () => {
  beforeEach(() => serve('split_plan'));

  it('la quantité et le prix de revient sont dits ceux des ordres', () => {
    show(<PortfolioPage panel="synthese" />);
    expect(row('NVDA')).toContain('d’après les ordres');
    expect(text()).toContain('la quantité et le prix de revient affichés sont ceux des ordres saisis');
  });

  it.each([
    ['accueil', () => <DashboardHome />],
    ['transactions', () => <PortfolioPage panel="transactions" />],
  ])('%s : la ligne vendue est « — » et dit pourquoi', (_, ui) => {
    show(ui());
    const line = flat(screen.getByText('KO').closest('[data-testid="closed-line"]').textContent);
    expect(line).toContain('—');
    expect(line).toContain('divisions d’actions non lues');
  });

  it('le total réalisé n’accuse pas un taux de change', () => {
    show(<PortfolioPage panel="synthese" />);
    const notes = flat(screen.getByTestId('realized-notes').textContent);
    expect(notes).toContain('les divisions d’actions de KO n’ont pas été lues');
    expect(notes).not.toContain('taux de change enregistré');
  });
});

it('sans vente, la raison du taux est la ligne non valorisée, pas un signe de flux', () => {
  serve('held_split_plan');
  show(<PortfolioPage panel="synthese" />);
  expect(text()).toContain('une ligne détenue n’est pas valorisée');
});

it('un cours absent ne met pas la quantité « d’après les ordres »', () => {
  serve('price');
  show(<PortfolioPage panel="synthese" />);
  expect(row('NVDA')).not.toContain('d’après les ordres');
});

it('tout est valorisé : rien de plus à l’écran', () => {
  const { unmount } = show(<PortfolioPage panel="synthese" />);
  expect(text()).not.toMatch(/non lues|non reçu|Sans NVDA|valorisée :/);
  expect(text()).toContain('40,70');
  unmount();
  show(<DashboardHome />);
  expect(text()).not.toMatch(/non lues|non reçu|Sans NVDA/);
});

it('un serveur d’avant D137 : la ligne manquante est nommée, aucune raison prêtée', () => {
  serve('before_v17');
  show(<PortfolioPage panel="synthese" />);
  expect(text()).toContain('Sans NVDA');
  expect(row('NVDA')).not.toMatch(/non reçu|non lues|non précisée/);
});

it('chargement et panne de /summary gardent leurs états', () => {
  state.summary = { data: undefined, isLoading: true, isError: false };
  const { unmount } = show(<PortfolioPage panel="synthese" />);
  expect(text()).not.toContain('Positions ouvertes');
  unmount();
  state.summary = { data: undefined, isLoading: false, isError: true };
  show(<PortfolioPage panel="synthese" />);
  expect(text()).toContain('Impossible de charger le portefeuille');
});
