// F83 : aucune couleur à seuil sur les cartes de valorisation ni sur la barre de
// position. Corps des vraies routes.
import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import ratios from '../scripts/fixtures/ratios_dette_2026_12_06.json';
import forex from '../scripts/fixtures/forex_base_2026_12_05.json';
import { extractRatios } from '../src/utils/tickerData.js';
import PositionBar from '../src/components/markets/shared/PositionBar.jsx';

let corps = null;
vi.mock('react-router-dom', () => ({ useParams: () => ({ symbol: 'EOG' }) }));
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

const TEINTES = /semantic-(positive|negative|warning)/;

const positions = (node, out = []) => {
  if (Array.isArray(node)) node.forEach((n) => positions(n, out));
  else if (node && typeof node === 'object') {
    if (typeof node.position_in_52w_pct === 'number') out.push(node.position_in_52w_pct);
    Object.values(node).forEach((n) => positions(n, out));
  }
  return out;
};

describe('carte Valorisation : les ratios gardent la couleur du texte', () => {
  // EOG servait vert sur le PEG, le ROE, la marge nette, la dette et le current
  // ratio ; TTAN rouge sur le ROE et la marge nette.
  it.each(['EOG', 'TTAN', 'negative:EOG'])('%s : aucune teinte de gain ni de perte', (cle) => {
    corps = ratios[cle];
    const { container } = render(<ValuationTab view="multiples" />);
    expect(container.textContent).toMatch(/Marge nette/);
    expect(container.innerHTML).not.toMatch(TEINTES);
  });
});

describe('barre de position sur 52 semaines : une seule teinte', () => {
  const servies = positions(forex);

  it('la fixture couvre les quatre anciennes tranches', () => {
    expect(servies.some((p) => p >= 80)).toBe(true);
    expect(servies.some((p) => p >= 50 && p < 80)).toBe(true);
    expect(servies.some((p) => p >= 20 && p < 50)).toBe(true);
    expect(servies.some((p) => p < 20)).toBe(true);
  });

  it('même classe de remplissage du bas au haut de la fourchette', () => {
    const classes = new Set(
      servies.map((p) => {
        const { container, unmount } = render(<PositionBar positionPct={p} />);
        const fill = container.querySelector('[style*="width"] > div').className;
        unmount();
        return fill;
      })
    );
    expect(classes.size).toBe(1);
    expect([...classes][0]).not.toMatch(TEINTES);
  });
});
