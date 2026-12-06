// F84 : la carte « Dividendes » de la fiche Valorisation sur la forme Yahoo.
// Corps des vraies routes.
import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import fix from '../scripts/fixtures/dividendes_valorisation_2026_12_06.json';
import { computeDividendStats, extractRatios } from '../src/utils/tickerData.js';

let titre = 'EOG';
vi.mock('react-router-dom', () => ({ useParams: () => ({ symbol: titre }) }));
vi.mock('../src/hooks/useTickerProfile', () => ({ useTickerProfile: () => ({ data: { currency: 'USD' } }) }));
vi.mock('../src/hooks/useTickerRatios', () => ({
  useTickerRatios: () => ({ data: extractRatios(fix['ratios:EOG']), isLoading: false, isError: false }),
}));
vi.mock('../src/hooks/useTickerQuote', () => ({ useTickerQuote: () => ({ data: null }) }));
vi.mock('../src/hooks/useTickerDividendStats', () => ({
  useTickerDividendStats: () => ({
    data: computeDividendStats(fix[titre], new Date('2026-12-06T12:00:00Z')),
  }),
}));
vi.mock('../src/hooks/useTickerQuality', () => ({ useTickerQuality: () => ({}) }));
vi.mock('../src/components/valuation/SolvencyBlock', () => ({ default: () => null }));
vi.mock('../src/components/valuation/InfoAmountsBlock', () => ({ default: () => null }));

const { default: ValuationTab } = await import('../src/pages/ticker-tabs/ValuationTab.jsx');

const texte = (symbole) => {
  titre = symbole;
  const { container, unmount } = render(<ValuationTab view="multiples" />);
  const t = container.textContent.replace(/\s+/g, ' ');
  unmount();
  return t;
};

describe('carte Dividendes', () => {
  it('EOG : croissance sur deux années terminées, série, dernier versement et sa date', () => {
    const t = texte('EOG');
    expect(t).toMatch(/\+22,8 ?%\/an/);
    expect(t).toMatch(/en 2020/);
    expect(t).toMatch(/en 2025/);
    expect(t).toMatch(/37 ans/);
    expect(t).toMatch(/1,02/);
    expect(t).toMatch(/16\/10\/2026/);
  });

  it('AIXA.DE : une année de départ sans versement se dit, aucun pourcentage de croissance', () => {
    const t = texte('AIXA.DE');
    expect(t).toMatch(/Pas deux années terminées à comparer/);
    expect(t).not.toMatch(/%\/an/);
    expect(t).toMatch(/14\/05\/2026/);
  });

  it('TTAN : aucun versement, rien d’inventé', () => {
    const t = texte('TTAN');
    expect(t).not.toMatch(/%\/an/);
    expect(t).not.toMatch(/Années civiles avec un versement/);
  });
});
