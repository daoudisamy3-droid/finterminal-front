// F85 : la variation des positions courtes ne prend ni teinte de gain ni de
// perte. Corps de la vraie route.
import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import corps from '../scripts/fixtures/short_interest_teintes_2026_12_06.json';
import { extractShortInterest } from '../src/utils/tickerData.js';
import ShortInterestCard from '../src/components/smart-money/ShortInterestCard.jsx';
import ShortInterestChart from '../src/components/smart-money/ShortInterestChart.jsx';

const TEINTES = /semantic-(positive|negative)/;

// jsdom ne mesure rien : recharts exige seulement que l'observateur existe.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

const carte = (symbole) => {
  const vue = extractShortInterest(corps[symbole]);
  return render(<ShortInterestCard latest={vue.latest} coverage={vue.coverage} />).container;
};

describe('positions courtes : la variation garde la couleur du texte', () => {
  // TMDX +6,89 % sortait en rouge, EOG -0,62 % en vert.
  it.each([
    ['TMDX', '+6,89 %', '▲'],
    ['EOG', '-0,62 %', '▼'],
  ])('%s : le chiffre, sa flèche et son signe, sans teinte', (symbole, chiffre, fleche) => {
    const container = carte(symbole);
    expect(container.textContent).toContain(chiffre);
    expect(container.textContent).toContain(fleche);
    expect(container.innerHTML).not.toMatch(TEINTES);
  });

  it('une rupture de série est un avertissement, pas une perte', () => {
    const vue = extractShortInterest(corps.GORO);
    const { container } = render(<ShortInterestChart axis={vue.axis} coverage={vue.coverage} />);
    // Le libellé « ancien → nouveau » est coupé à 34 signes : l'ancien nom y tient.
    expect(container.textContent).toContain(vue.coverage.seriesBreaks[0].previousIssueName);
    expect(container.innerHTML).toMatch(/semantic-warning/);
    expect(container.innerHTML).not.toMatch(TEINTES);
  });
});
