// F130 — Marchés › Secteurs : douze industries pendant les récessions. La
// fixture sort de la vraie route (`gen_industry_recessions_2026_12_13.py`).
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

import IndustryRecessions from '../src/components/markets/industryRecessions/IndustryRecessions';
import { industryRecessionsView } from '../src/utils/industryRecessions';
import { fetchMarketsIndustryRecessions } from '../src/lib/api';
import payloads from '../scripts/fixtures/industry_recessions_2026_12_13.json';

vi.mock('../src/lib/api', () => ({ fetchMarketsIndustryRecessions: vi.fn() }));
afterEach(cleanup);

function mount(body) {
  fetchMarketsIndustryRecessions.mockResolvedValue(body);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <IndustryRecessions />
    </QueryClientProvider>
  );
}

const row = (name) => screen.getByRole('button', { name }).closest('tr');

describe('industryRecessionsView', () => {
  it('sert les douze industries dans l’ordre du back, sans les retrier', () => {
    const view = industryRecessionsView(payloads.REEL, 'full');
    expect(view.rows.map((r) => r.code)).toEqual(payloads.REEL.data.industries.map((i) => i.code));
    const health = view.rows.find((r) => r.code === 'Hlth');
    expect(health.subtracted.value).toBe('+8,55 ± 2,54');
    expect(health.model.value).toBe('+6,12 ± 3,43');
  });

  it('dit les récessions non mesurées et leur raison', () => {
    const view = industryRecessionsView(payloads.REEL, 'full');
    expect(view.notMeasured[0]).toEqual({ month: '11/1926', reason: 'pas assez de mois avant pour estimer la sensibilité' });
  });

  it('une moyenne absente dit sa cause, jamais un zéro', () => {
    const body = structuredClone(payloads.REEL);
    body.data.industries[0].windows.full.market_subtracted = {
      recessions: 3, mean_pct: null, standard_error_pct: null, same_sign_as_mean: null,
      beyond_threshold: null, falls_below_without: null, unavailable_reason: 'fewer_than_four_recessions',
    };
    const view = industryRecessionsView(body, 'full');
    expect(view.rows[0].subtracted).toMatchObject({ value: null, reason: 'Moins de quatre récessions mesurées.' });
  });

  it('une mesure du hasard qui ne correspond plus au compte le dit', () => {
    const body = structuredClone(payloads.REEL);
    body.data.beyond_threshold_count.full.market_subtracted = 4;
    const [subtracted] = industryRecessionsView(body, 'full').chance;
    expect(subtracted.outdated).toBe(true);
    expect(subtracted.atLeast).toBeNull();
  });
});

describe('IndustryRecessions', () => {
  it('montre les deux calculs côte à côte et la part du hasard datée', async () => {
    mount(payloads.REEL);
    await screen.findByRole('button', { name: 'Santé' });
    expect(row('Santé').textContent).toContain('+8,55 ± 2,54');
    expect(row('Santé').textContent).toContain('+6,12 ± 3,43');
    expect(document.body.textContent).toContain('13/12/2026');
    expect(document.body.textContent).toContain('0,6 %');
    expect(document.body.textContent).toContain('Ce ne sont pas les onze secteurs');
    // La `note` servie nomme un champ de l'API : elle n'est pas recopiée.
    expect(document.body.textContent).not.toContain('market_sum_pct');
  });

  it('change de fenêtre sans relire la route', async () => {
    fetchMarketsIndustryRecessions.mockClear();
    mount(payloads.REEL);
    await screen.findByRole('button', { name: 'Santé' });
    const before = row('Santé').textContent;
    fireEvent.click(screen.getByRole('button', { name: 'Six premiers mois' }));
    expect(row('Santé').textContent).not.toBe(before);
    expect(fetchMarketsIndustryRecessions).toHaveBeenCalledTimes(1);
  });

  it('un clic ouvre une ligne par récession, avec ce que le marché a fait', async () => {
    mount(payloads.REEL);
    fireEvent.click(await screen.findByRole('button', { name: 'Santé' }));
    const detail = screen.getByRole('table', { name: 'Santé, récession par récession' });
    // En-tête plus une ligne par récession mesurée.
    expect(within(detail).getAllByRole('row')).toHaveLength(
      1 + payloads.REEL.data.industries.find((i) => i.code === 'Hlth').windows.full.recessions.length
    );
    expect(detail.textContent).toContain('06/1937');
    expect(detail.textContent).toContain('Marché sur la période');
  });

  it('une source muette dit laquelle, sans tableau', async () => {
    mount(payloads.SANS_CLE);
    await screen.findByText(/n’est pas configurée/);
    expect(screen.queryByRole('table')).toBeNull();
    cleanup();
    mount(payloads.FRENCH_MUET);
    await screen.findByText(/bibliothèque de French ne répond pas/);
  });

  it('une lecture en échec ne passe pas pour une absence', async () => {
    fetchMarketsIndustryRecessions.mockRejectedValue(new Error('503'));
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <IndustryRecessions />
      </QueryClientProvider>
    );
    await screen.findByText(/n’a pas pu être chargé/);
  });
});
