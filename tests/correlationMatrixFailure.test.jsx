import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

// Le module du graphique échoue au chargement (hors ligne après un déploiement).
vi.mock('../src/components/charts/EChart', () => {
  throw new Error('Failed to fetch dynamically imported module');
});

// Exemple illustratif — pas des données servies.
const portfolio = {
  tickers: ['AAA', 'BBB'],
  correlation: [
    [1, 0.32],
    [0.32, 1],
  ],
};
vi.mock('../src/hooks/usePortfolioRisk', () => ({
  usePortfolioRisk: () => ({ data: { as_of: '2026-11-06' }, isLoading: false, isError: false }),
}));
vi.mock('../src/components/portfolio/riskViews', () => ({ accountCurrencyBlock: () => portfolio }));
vi.mock('../src/components/portfolio/RiskVolatilityBanner', () => ({ default: () => <div>BANNIERE</div> }));
vi.mock('../src/components/portfolio/RiskContributionCard', () => ({ default: () => <div>CONTRIBUTION</div> }));
vi.mock('../src/components/portfolio/GarchVolatilityTable', () => ({ default: () => <div>GARCH</div> }));

import RiskSection from '../src/components/portfolio/RiskSection';

describe('module de graphique en échec', () => {
  it('affiche le repli et garde la section Risque montée', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    render(<RiskSection />);
    expect(
      await screen.findByText('Graphique indisponible (chargement du module échoué)')
    ).toBeInTheDocument();
    // Le tableau des valeurs devient visible (plus de sr-only).
    expect(screen.getByRole('table').className).not.toContain('sr-only');
    expect(screen.getByRole('table')).toHaveTextContent('0,32');
    // Le reste de la section vit, et la matrice garde son cadre agrandissable.
    expect(screen.getByText('BANNIERE')).toBeInTheDocument();
    expect(screen.getByText('GARCH')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Agrandir « Matrice de corrélation »' })).toBeInTheDocument();
  });
});
