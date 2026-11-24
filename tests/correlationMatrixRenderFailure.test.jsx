import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

// Le module se CHARGE, mais le graphique lève au rendu (ex. option refusée par
// ECharts) : ce n'est pas un échec de chargement, le message le dit autrement.
vi.mock('../src/components/charts/EChart', () => ({
  default: () => {
    throw new Error('Heatmap must use with visualMap');
  },
}));

import CorrelationMatrix, { chartFailureReason } from '../src/components/portfolio/CorrelationMatrix';
import ChartErrorBoundary from '../src/components/charts/ChartErrorBoundary';

// Exemple illustratif — pas des données servies.
const portfolio = {
  tickers: ['AAA', 'BBB'],
  correlation: [
    [1, 0.32],
    [0.32, 1],
  ],
};

const RENDER_MESSAGE =
  "Graphique indisponible : il n'a pas pu être affiché. Les valeurs restent lisibles ci-dessous.";
const LOAD_MESSAGE = 'Graphique indisponible (chargement du module échoué)';

describe('graphique de corrélation en erreur de rendu', () => {
  it('nomme une erreur de rendu, pas un échec de chargement, et montre le tableau', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    render(<CorrelationMatrix portfolio={portfolio} />);
    expect(await screen.findByText(RENDER_MESSAGE)).toBeInTheDocument();
    expect(screen.queryByText(LOAD_MESSAGE)).not.toBeInTheDocument();
    expect(screen.getByRole('table').className).not.toContain('sr-only');
    expect(screen.getByRole('table')).toHaveTextContent('0,32');
  });

  it('chartFailureReason distingue les trois formes d’échec de chargement', () => {
    expect(chartFailureReason(new TypeError('Failed to fetch dynamically imported module: /x.js'))).toBe(
      LOAD_MESSAGE
    );
    const chunk = new Error('Loading chunk 3 failed');
    chunk.name = 'ChunkLoadError';
    expect(chartFailureReason(chunk)).toBe(LOAD_MESSAGE);
    expect(chartFailureReason(new TypeError('Failed to fetch'))).toBe(LOAD_MESSAGE);
    expect(chartFailureReason(new Error('Heatmap must use with visualMap'))).toBe(RENDER_MESSAGE);
    expect(chartFailureReason(undefined)).toBe(RENDER_MESSAGE);
    // Échec ré-emballé : la cause d'origine compte.
    const wrapped = new Error('[vitest] There was an error when mocking a module');
    wrapped.cause = new TypeError('Failed to fetch dynamically imported module');
    expect(chartFailureReason(wrapped)).toBe(LOAD_MESSAGE);
  });
});

describe('ChartErrorBoundary', () => {
  const Boom = () => {
    throw new Error('boum');
  };

  it('accepte un fallback fonction, appelé avec l’erreur', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    render(
      <ChartErrorBoundary fallback={(error) => <p>repli : {error.message}</p>}>
        <Boom />
      </ChartErrorBoundary>
    );
    expect(screen.getByText('repli : boum')).toBeInTheDocument();
  });

  it('garde le fallback nœud', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    render(
      <ChartErrorBoundary fallback={<p>repli fixe</p>}>
        <Boom />
      </ChartErrorBoundary>
    );
    expect(screen.getByText('repli fixe')).toBeInTheDocument();
  });
});
