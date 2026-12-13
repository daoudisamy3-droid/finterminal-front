/**
 * F129 — ce qu'un titre a fait autour de ses événements.
 * Fixture de la vraie route : `gen_event_study_2026_12_13.py`.
 */
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import CalendarTab from '../src/pages/ticker-tabs/CalendarTab';
import { fetchTickerData } from '../src/lib/api';
import { eventStudyView } from '../src/utils/eventStudy';
import fx from '../scripts/fixtures/event_study_2026_12_13.json';

vi.mock('../src/lib/api', async (importOriginal) => ({
  ...(await importOriginal()),
  fetchTickerData: vi.fn(),
}));

// Comme `fetchTickerData` : le 404 `out_of_coverage` devient une valeur.
const refused = { unavailable: true, detail: fx.HORS_COUVERTURE.detail, symbol: 'AIXA.DE' };

function open(symbol = 'TMDX') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[`/actions/${symbol}/evenements/reactions`]}>
        <Routes>
          <Route path="/actions/:symbol/evenements/reactions" element={<CalendarTab view="reactions" />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

const studyCalls = () => fetchTickerData.mock.calls.filter(([, family]) => family === 'event-study');

beforeEach(() => {
  fetchTickerData.mockImplementation(async (symbol, family, params) => {
    if (family !== 'event-study') return { source: 'yfinance', data: {} };
    return { earnings: fx.TMDX_earnings, dividends: fx.TMDX_dividends, fed: fx.EOG_fed }[params.type];
  });
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('F129 — la vue, sur la réponse de la vraie route', () => {
  it('TMDX, résultats : les chiffres sont ceux servis, sans recalcul', () => {
    const view = eventStudyView(fx.TMDX_earnings);
    expect(view.state).toBe('ready');
    expect(view.summary.mean).toBe('+4,37 %');
    expect(view.summary.error).toBe('3,85 %');
    expect(view.summary.magnitude).toBe('16,59 %');
    expect(view.ordinary.magnitude).toBe('4,51 %');
    expect(view.rows).toHaveLength(29);
    expect(view.without).toBeNull();
    expect(view.benchmark).toBeTruthy();
  });

  it('sous quatre événements : pas de moyenne, la raison en français', () => {
    const view = eventStudyView(fx.TMDX_dividends);
    expect(view.summary.mean).toBe('—');
    expect(view.summary.reason).toMatch(/quatre/);
    expect(view.rows).toHaveLength(0);
  });

  it('RIO : sans date de résultats, ni « oui » ni « non », et pas de jours ordinaires', () => {
    const view = eventStudyView(fx.RIO_dividends);
    expect(view.ordinary.magnitude).toBe('—');
    expect(view.earningsReason).toMatch(/résultats/);
    expect(view.rows.every((r) => r.nearEarnings === '—')).toBe(true);
    expect(view.without.mean).toBe('—');
  });

  it('résultats illisibles : la même chose, avec sa propre phrase', () => {
    const view = eventStudyView(fx.SANS_RESULTATS);
    expect(view.earningsReason).toMatch(/n’ont pas pu être lues/);
    expect(view.rows[0].nearEarnings).toBe('—');
  });

  it('dépôts SEC : la rubrique en français, le lien, et le début de la liste', () => {
    const view = eventStudyView(fx.JPM_filings);
    expect(view.eventsFrom).toBe('12/12/2025');
    expect(view.rows[0].items.length).toBeGreaterThan(0);
    expect(view.rows[0].items[0].url).toMatch(/^https:\/\/www\.sec\.gov/);
    expect(view.rows.flatMap((r) => r.items.map((i) => i.label)).join(' ')).not.toMatch(/_/);
  });

  it('refus, panne et chargement ne se confondent pas', () => {
    expect(eventStudyView(refused)).toEqual({ state: 'refused', reason: fx.HORS_COUVERTURE.detail });
    expect(eventStudyView(undefined, { isError: true }).state).toBe('failed');
    expect(eventStudyView(undefined, { isLoading: true }).state).toBe('pending');
  });
});

describe('F129 — l’écran', () => {
  it('ouvre sur les résultats, et le choix du type relit la route', async () => {
    open();
    expect(await screen.findByText('+4,37 %')).toBeTruthy();
    expect(studyCalls()).toEqual([['TMDX', 'event-study', { type: 'earnings' }]]);
    fireEvent.click(screen.getByRole('button', { name: 'Détachements de dividende' }));
    expect(await screen.findByText(/Aucun événement mesuré/)).toBeTruthy();
    expect(studyCalls()).toHaveLength(2);
  });

  it('la liste longue se déplie', async () => {
    open();
    fireEvent.click(await screen.findByRole('button', { name: 'Tout afficher (29)' }));
    await waitFor(() => expect(screen.getAllByTestId('evenement')).toHaveLength(29));
  });

  it('hors couverture : la raison du serveur, sans phrase maison de cause', async () => {
    fetchTickerData.mockResolvedValue(refused);
    open('AIXA.DE');
    expect(await screen.findByText(fx.HORS_COUVERTURE.detail)).toBeTruthy();
  });
});
