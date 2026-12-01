// F50 : l'élan 3 mois contre 12 mois sur les tuiles « Cycle et récession » et la
// carte des ventes. Corps des vraies routes (`macro_momentum_2026_12_01.json`).
import { describe, it, expect, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';

import FX from '../scripts/fixtures/macro_momentum_2026_12_01.json';
import IndicatorTile from '../src/components/macro/IndicatorTile';
import { RetailSalesCard } from '../src/components/macro/ActivityCard';
import { groupView } from '../src/utils/macroExtended';

// recharts mesure son conteneur : jsdom n'a pas d'observateur de taille.
globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };

afterEach(cleanup);

const tile = (response, key) => groupView(response, 'cycle').indicators.find((i) => i.key === key);
const TITLE = 'Élan 3 mois contre 12 mois';

describe('élan 3 mois contre 12 mois', () => {
  it('la tuile de la production montre l’écart, les deux rythmes et la fenêtre', () => {
    const { container } = render(<IndicatorTile indicator={tile(FX.cycle, 'industrial_production')} />);
    expect(screen.getByText(TITLE)).toBeTruthy();
    expect(container.textContent).toContain('+0,80 %');
    expect(container.textContent).toContain('3 mois +0,01 % · 12 mois +0,14 %');
    expect(container.textContent).toContain('Fenêtre : oct. 2025 – oct. 2026');
  });

  it('un mois manquant dit sa raison, sans chiffre', () => {
    const { container } = render(<IndicatorTile indicator={tile(FX.month_missing, 'nonfarm_payrolls')} />);
    expect(container.textContent).toContain('Un mois manque dans la fenêtre');
    expect(container.textContent).not.toContain('Rythme mensuel moyen');
  });

  it('la carte des ventes affiche la note servie', () => {
    const { container } = render(<RetailSalesCard entry={FX.retail.data.retail_sales} />);
    expect(container.textContent).toContain('+2,84 %');
    expect(container.textContent).toContain(FX.retail.data.retail_sales.momentum_3m_vs_12m.note);
  });

  it('une série sans élan ne montre pas le bloc', () => {
    render(<IndicatorTile indicator={tile(FX.cycle, 'job_openings')} />);
    expect(screen.queryByText(TITLE)).toBeNull();
  });
});
