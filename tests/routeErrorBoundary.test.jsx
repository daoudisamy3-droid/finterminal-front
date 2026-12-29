import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import RouteErrorBoundary from '../src/components/layout/RouteErrorBoundary';

const NOUVELLE_VERSION = /nouvelle version de FinTerminal/;

function leve(erreur) {
  return function Boom() {
    throw erreur;
  };
}

function rendre(erreur) {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const Boom = leve(erreur);
  render(
    <RouteErrorBoundary>
      <Boom />
    </RouteErrorBoundary>
  );
}

describe('RouteErrorBoundary', () => {
  it('parle d’une nouvelle version sur un module dynamique introuvable', () => {
    rendre(new TypeError('Failed to fetch dynamically imported module: /assets/x.js'));
    expect(screen.getByText("Cette page n'a pas pu être chargée.")).toBeInTheDocument();
    expect(screen.getByText(NOUVELLE_VERSION)).toBeInTheDocument();
  });

  it('parle d’une nouvelle version sur un ChunkLoadError', () => {
    const chunk = new Error('Loading chunk 3 failed');
    chunk.name = 'ChunkLoadError';
    rendre(chunk);
    expect(screen.getByText(NOUVELLE_VERSION)).toBeInTheDocument();
  });

  it('n’impute pas une erreur de rendu ordinaire à un déploiement', () => {
    rendre(new TypeError("Cannot read properties of undefined (reading 'map')"));
    expect(screen.getByText("Cette page n'a pas pu être affichée.")).toBeInTheDocument();
    expect(screen.getByText("Une erreur s'est produite pendant l'affichage de cette page.")).toBeInTheDocument();
    expect(screen.queryByText(NOUVELLE_VERSION)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Recharger la page' })).toBeInTheDocument();
  });
});
