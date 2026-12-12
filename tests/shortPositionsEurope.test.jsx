/**
 * La section des positions vendeuses, montée sur les corps de la vraie route :
 * ce qu'on lit à l'écran, et la requête que la recherche envoie.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const fetch = vi.fn();
vi.mock('../src/lib/api', () => ({ fetchShortPositionsEurope: (p) => fetch(p) }));

import ShortPositionsEuropeSection from '../src/components/macro/ShortPositionsEuropeSection';

const FX = JSON.parse(
  readFileSync(join(process.cwd(), 'scripts/fixtures/short_positions_europe_2026_12_12.json'), 'utf-8')
);

const mount = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <ShortPositionsEuropeSection id="vendeuses-europe" title="Positions vendeuses" visible />
    </QueryClientProvider>
  );

const search = (text) => {
  fireEvent.change(screen.getByLabelText('Société ou code ISIN'), { target: { value: text } });
  fireEvent.click(screen.getByText('Chercher'));
};

// Entre accolades : une fonction rendue par `beforeEach` serait appelée au nettoyage.
beforeEach(() => {
  fetch.mockReset();
});

describe('positions vendeuses au Royaume-Uni et au Danemark', () => {
  it('ouvre sur les 15 plus importantes puis cherche par nom', async () => {
    fetch.mockImplementation((p) => Promise.resolve(p.q ? FX.search_name : FX.top));
    mount();
    expect(await screen.findByText('Les 15 positions les plus importantes sur 479')).toBeTruthy();
    expect(screen.getByText('CERES POWER HOLDINGS PLC')).toBeTruthy();

    search('rio tinto');
    expect(await screen.findByText('RIO TINTO PLC')).toBeTruthy();
    expect(screen.getByText('03/12/2026')).toBeTruthy();
    expect(fetch).toHaveBeenLastCalledWith({ q: 'rio tinto', limit: 50 });
  });

  it('une société absente n’est pas rendue à zéro', async () => {
    fetch.mockImplementation((p) => Promise.resolve(p.q ? FX.search_none : FX.top));
    mount();
    await screen.findByText('CERES POWER HOLDINGS PLC');
    search('aixtron');
    expect(await screen.findByText(/pas une position nulle/)).toBeTruthy();
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('dit que les registres n’ont pas répondu', async () => {
    fetch.mockResolvedValue(FX.all_down);
    mount();
    expect(await screen.findByText(/Les deux registres n’ont pas répondu/)).toBeTruthy();
  });

  it('une requête en échec ne montre aucune ligne', async () => {
    fetch.mockRejectedValue(new Error('réseau'));
    mount();
    expect(await screen.findByText(/La requête n’a pas abouti/)).toBeTruthy();
  });
});
