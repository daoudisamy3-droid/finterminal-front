/**
 * F186 — une maturité de la courbe zone euro en détail, au clic dans Macro ›
 * Courbe zone euro. Fixture de la vraie route : `gen_macro_courbe_euro_detail_2026_12_30.py`
 * (`/macro/eu/curve/{variante}/{clé}/detail`, back #1515, vrai `EcbClient` sur
 * le flux YC de la BCE) ; la courbe est le corps de production déjà gelé de
 * `macro_eu_curve`.
 */
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import EuCurveSection from '../src/components/macro/EuCurveSection';
import { fetchMacroEuCurve, fetchMacroEuCurveDetail } from '../src/lib/api';
import { detailKeysFor, euCurveDetailView, parseOpenCurve } from '../src/utils/macroEuCurveDetail';
import detail from '../scripts/fixtures/macro_courbe_euro_detail_2026_12_30.json';
import euAll from '../scripts/fixtures/macro_eu_curve_2026_11_16.json';
const eu = euAll.latest;

vi.mock('../src/lib/api', async (importOriginal) => ({
  ...(await importOriginal()),
  fetchMacroEuCurve: vi.fn(),
  fetchMacroEuCurveDetail: vi.fn(),
}));

globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

function Address() {
  return <output data-testid="adresse">{useLocation().search}</output>;
}

function open(address = '/macro/courbe-euro') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[address]}>
        <EuCurveSection id="courbe-euro" title="Courbe des taux zone euro" visible />
        <Address />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

beforeEach(() => {
  fetchMacroEuCurve.mockResolvedValue(eu);
  fetchMacroEuCurveDetail.mockImplementation(async (variant, key) => detail[`${variant}/${key}`]);
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('F186 — la vue, sur la réponse de la vraie route', () => {
  it('10 ans AAA : un seul rang, la variante dite, des variations en points', () => {
    const view = euCurveDetailView(detail['aaa/10Y']);
    expect(view.state).toBe('ready');
    expect(view.variant).toBe('aaa');
    expect(view.keyLabel).toBe('10 ans');
    expect(view.rank.text).toBe('72,7ᵉ centile');
    expect(view.rank.base).toContain('depuis le 06/09/2004');
    expect(view.rankNote).toContain('97,6e sur dix ans');
    expect(view.changes.map((c) => c.key)).toEqual(['1m', '3m', '1y', '5y', '10y']);
    for (const c of view.changes) {
      expect(c.text).toMatch(/pt$/);
      expect(c.text).not.toContain('%');
    }
    expect(view.lastValue).toBe('3,31 %');
    expect(view.episodes).toBeNull();
    expect(view.methodSentence).toContain('AJUSTÉE');
  });

  it('les deux variantes du 10 ans ne se confondent pas', () => {
    const aaa = euCurveDetailView(detail['aaa/10Y']);
    const all = euCurveDetailView(detail['all_ratings/10Y']);
    expect(aaa.lastValue).not.toBe(all.lastValue);
    expect(all.lastValue).toBe('3,92 %');
    expect(all.label).not.toBe(aaa.label);
  });

  it('un écart : épisodes sous zéro datés et comptés, aucune récession datée', () => {
    const view = euCurveDetailView(detail['aaa/10Y_2Y']);
    expect(view.keyLabel).toBe('Écart 10 ans − 2 ans');
    expect(view.lastValue).toBe('0,30 pt');
    expect(view.episodes.items).toEqual([
      { key: '2022-11-23', start: '23/11/2022', end: '04/09/2024', endNote: null, sessions: '447' },
    ]);
    expect(view.episodes.rule).toContain('5 suites');
    expect(view.episodes.note).toContain('AUCUNE');
    expect(detail['aaa/10Y_2Y'].data.episodes_below_zero.recessions_dated).toBe(false);
  });

  it('un épisode qui dure encore est « en cours », avec sa dernière séance', () => {
    const body = structuredClone(detail['aaa/10Y_2Y']);
    body.data.episodes_below_zero.episodes[0].ongoing = true;
    const item = euCurveDetailView(body).episodes.items[0];
    expect(item.end).toBe('en cours');
    expect(item.endNote).toContain('04/09/2024');
  });

  it('une maturité sous zéro : la variation reste signée en points', () => {
    const view = euCurveDetailView(detail['aaa/3M']);
    const spread = euCurveDetailView(detail['aaa/10Y_2Y']);
    expect(view.extremes.min.value.startsWith('-')).toBe(true);
    expect(spread.changes.map((c) => c.text)).toEqual(['+0,02 pt', '-0,09 pt', '-0,54 pt', '-0,16 pt', '-0,78 pt']);
  });

  it('BCE muette, client absent, 422 : trois états distincts, jamais un zéro', () => {
    expect(euCurveDetailView(detail.BCE_MUETTE)).toMatchObject({ state: 'none', reason: 'source_unavailable' });
    expect(euCurveDetailView(detail.BCE_MUETTE).reasonLabel).toContain('La BCE n’a pas répondu');
    expect(euCurveDetailView(detail.SANS_CLIENT)).toMatchObject({ state: 'none', reason: 'ecb_unavailable' });
    expect(euCurveDetailView(null, { isError: true }).state).toBe('failed');
    expect(euCurveDetailView(undefined, { isLoading: true }).state).toBe('pending');
    expect(detail.HORS_PANNEAU.detail.error).toBe('unknown_series');
  });

  it('seule une paire servie s’ouvre', () => {
    const keys = detailKeysFor(eu.data.tenors);
    expect(keys).toContain('10Y');
    expect(keys.slice(-2)).toEqual(['10Y_2Y', '10Y_3M']);
    expect(parseOpenCurve('aaa:10Y', keys)).toEqual({ variant: 'aaa', key: '10Y' });
    expect(parseOpenCurve('all_ratings:10Y_2Y', keys)).toEqual({ variant: 'all_ratings', key: '10Y_2Y' });
    expect(parseOpenCurve('aaa:VIX', keys)).toBeNull();
    expect(parseOpenCurve('toutes:10Y', keys)).toBeNull();
    expect(parseOpenCurve(null, keys)).toBeNull();
  });
});

describe('F186 — l’écran', () => {
  it('rien ne part au back tant qu’on n’a pas cliqué', async () => {
    open();
    await screen.findByText(/Séance du/);
    expect(fetchMacroEuCurveDetail).not.toHaveBeenCalled();
  });

  it('un clic ouvre la maturité DANS la variante cliquée, et l’adresse la garde', async () => {
    open();
    const group = (await screen.findAllByRole('group', { name: 'Séries à ouvrir en détail' }))[1];
    fireEvent.click(within(group).getByRole('button', { name: '10 ans' }));
    await screen.findByRole('region', { name: /Détail de la courbe zone euro 10 ans · Toutes notations/ });
    expect(fetchMacroEuCurveDetail).toHaveBeenCalledWith('all_ratings', '10Y');
  });
});
