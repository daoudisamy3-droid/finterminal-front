// F40 : aucun multiple EV/EBITDA sur un EBITDA négatif (TTAN servait −96,3).
// Corps de la vraie route.
import { describe, it, expect, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import fixture from '../scripts/fixtures/ratios_ev_ebitda_2026_11_28.json';
import { extractRatios } from '../src/utils/tickerData.js';

let corps = null;
vi.mock('react-router-dom', () => ({ useParams: () => ({ symbol: 'TTAN' }) }));
vi.mock('../src/hooks/useTickerProfile', () => ({ useTickerProfile: () => ({ data: { currency: 'USD' } }) }));
vi.mock('../src/hooks/useTickerRatios', () => ({
  useTickerRatios: () => ({ data: extractRatios(corps), isLoading: false, isError: false }),
}));
vi.mock('../src/hooks/useTickerQuote', () => ({ useTickerQuote: () => ({ data: null }) }));
vi.mock('../src/hooks/useTickerDividendStats', () => ({ useTickerDividendStats: () => ({ data: null }) }));
vi.mock('../src/hooks/useTickerQuality', () => ({ useTickerQuality: () => ({}) }));
vi.mock('../src/components/valuation/SolvencyBlock', () => ({ default: () => null }));
vi.mock('../src/components/valuation/InfoAmountsBlock', () => ({ default: () => null }));

const { default: ValuationTab } = await import('../src/pages/ticker-tabs/ValuationTab.jsx');

const NOTE = 'pas de multiple : EBITDA négatif';

// La ligne « EV/EBITDA » de la carte Valorisation, telle qu'affichée.
const ligne = (cle) => {
  corps = fixture[cle];
  render(<ValuationTab view="multiples" />);
  return screen.getByText('EV/EBITDA').parentElement;
};

describe('carte Valorisation : EV/EBITDA sur un EBITDA négatif', () => {
  it('TTAN : « — » et la raison, jamais le multiple négatif', () => {
    const row = ligne('TTAN');
    expect(within(row).getByText('—')).toBeTruthy();
    expect(within(row).getByText(NOTE)).toBeTruthy();
    expect(row.textContent).not.toMatch(/96/);
  });

  it('EOG, EBITDA positif : le multiple servi, sans phrase', () => {
    const row = ligne('EOG');
    expect(row.textContent).toMatch(/EV\/EBITDA\d/);
    expect(screen.queryByText(NOTE)).toBeNull();
  });

  it('valeur d’entreprise négative sur un EBITDA positif : un autre cas, le multiple reste', () => {
    const row = ligne('ev_negative:EOG');
    expect(row.textContent).toMatch(/EV\/EBITDA-\d|EV\/EBITDA−\d/);
    expect(screen.queryByText(NOTE)).toBeNull();
  });

  it('corps sans bloc `amounts` : la base n’est pas connue, rien n’est retiré', () => {
    const row = ligne('no_amounts:TTAN');
    expect(row.textContent).toMatch(/96/);
    expect(screen.queryByText(NOTE)).toBeNull();
  });
});
