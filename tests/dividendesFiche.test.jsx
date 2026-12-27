// F165 : les dividendes de la fiche (Événements › Calendrier). Corps de la vraie
// route (RIO) et de la production (KO), `scripts/fixtures/dividendes_fiche_2026_12_27.json`.
import { afterEach, describe, it, expect, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import fix from '../scripts/fixtures/dividendes_fiche_2026_12_27.json';

const state = { answer: null };
vi.mock('../src/lib/api', () => ({
  fetchTickerData: async () => state.answer,
}));
vi.mock('../src/hooks/useTickerNextEarnings', () => ({
  useTickerNextEarnings: () => ({ data: null }),
}));

import NextDividendCard from '../src/components/calendar/NextDividendCard.jsx';
import DividendHistoryTable from '../src/components/calendar/DividendHistoryTable.jsx';
import EventsTimeline from '../src/components/calendar/EventsTimeline.jsx';

function monter(Composant, answer, jour) {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(`${jour}T10:00:00`));
  state.answer = answer;
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <Composant symbol="X" currency="USD" />
    </QueryClientProvider>,
  );
}

afterEach(() => vi.useRealTimers());

describe('Historique : « Δ sur un an »', () => {
  it('RIO : le solde d’août 2026 face au solde d’août 2025 (+42,6 %), pas à l’acompte', async () => {
    monter(DividendHistoryTable, fix.RIO, '2026-12-27');
    expect(await screen.findByText('Δ sur un an')).toBeTruthy();
    const ligne = screen.getByText('14/08/2026').closest('tr');
    expect(within(ligne).getByText('+42,6 %')).toBeTruthy();
    expect(within(ligne).queryByText('-16,9 %')).toBeNull();
    expect(screen.queryByText('Δ vs N-1')).toBeNull();
  });
});

describe('Prochain dividende', () => {
  it('KO vu le 10/12 : détaché, pas encore versé', async () => {
    monter(NextDividendCard, fix['prod:KO'], '2026-12-10');
    expect(await screen.findByText('Dernier dividende détaché')).toBeTruthy();
    expect(screen.getByText(/Détaché, versement le 15\/12\/2026/)).toBeTruthy();
    expect(screen.queryByText(/Versé le/)).toBeNull();
    expect(screen.getByText(/Versement trimestriel/)).toBeTruthy();
    expect(screen.queryByText(/Quarterly/)).toBeNull();
  });

  it('KO vu le 27/12 : versé le 15/12', async () => {
    monter(NextDividendCard, fix['prod:KO'], '2026-12-27');
    expect(await screen.findByText(/Versé le 15\/12\/2026/)).toBeTruthy();
  });

  it('KO vu le 01/06 : le plus proche (15/06), pas le plus lointain', async () => {
    monter(NextDividendCard, fix['prod:KO'], '2026-06-01');
    expect(await screen.findByText('Prochain dividende')).toBeTruthy();
    expect(screen.getByText('15/06/2026')).toBeTruthy();
    expect(screen.getByText(/Détachement dans 14 jours/)).toBeTruthy();
  });

  it('KO vu le 15/06 : le détachement du jour', async () => {
    monter(NextDividendCard, fix['prod:KO'], '2026-06-15');
    expect(await screen.findByText(/Détachement aujourd’hui/)).toBeTruthy();
  });

  it('RIO : Yahoo ne sert pas de date de versement, rien d’affirmé', async () => {
    monter(NextDividendCard, fix.RIO, '2026-12-27');
    expect(await screen.findByText(/date de versement non servie/)).toBeTruthy();
    expect(screen.queryByText(/Versé/)).toBeNull();
  });
});

describe('Frise des 90 prochains jours', () => {
  it('KO vu le 05/12 : le versement du 15/12 y est, détachement passé', async () => {
    monter(EventsTimeline, fix['prod:KO'], '2026-12-05');
    expect(await screen.findByText('Versement dividende')).toBeTruthy();
    expect(screen.queryByText('Date ex-dividende')).toBeNull();
  });

  it('KO vu le 01/12 : le détachement du jour y est', async () => {
    monter(EventsTimeline, fix['prod:KO'], '2026-12-01');
    expect(await screen.findByText('Date ex-dividende')).toBeTruthy();
    expect(screen.getByText('(aujourd’hui)')).toBeTruthy();
  });
});
