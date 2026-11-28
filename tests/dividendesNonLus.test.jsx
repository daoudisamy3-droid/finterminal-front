// F38 : une lecture en panne n'est pas « cette société ne verse pas de dividende ».
// Corps des vraies routes : 503 si les deux sources échouent, jambe à null si une seule.
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import pannes from '../scripts/fixtures/dividendes_non_lus_2026_11_28.json';
import servis from '../scripts/fixtures/dividende_annonce_2026_11_28.json';

const state = { answer: null };
vi.mock('../src/lib/api', () => ({
  fetchTickerData: async () => {
    if (state.answer instanceof Error) throw state.answer;
    return state.answer;
  },
}));

import NextDividendCard from '../src/components/calendar/NextDividendCard.jsx';
import DividendHistoryTable from '../src/components/calendar/DividendHistoryTable.jsx';
import SplitsHistoryTable from '../src/components/calendar/SplitsHistoryTable.jsx';

const PANNE = new Error(`HTTP ${pannes.deux_sources_en_panne.status}`);
const VIDE = "Aucun dividende dans l'historique servi";

function monter(Composant, answer) {
  state.answer = answer;
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <Composant symbol="EOG" currency="USD" />
    </QueryClientProvider>,
  );
}

const attendre = (text) => screen.findByText(text, {}, { timeout: 4000 });

describe.each([
  ['Prochain dividende', NextDividendCard],
  ['Historique des dividendes', DividendHistoryTable],
])('%s', (_, Composant) => {
  it.each([
    ['les deux sources en panne', PANNE],
    ['jambe des dividendes absente', pannes.jambe_dividendes_absente.body],
  ])('%s : « Dividendes non lus »', async (_cas, answer) => {
    monter(Composant, answer);
    expect(await attendre('Dividendes non lus')).toBeTruthy();
    expect(screen.queryByText(VIDE)).toBeNull();
    expect(screen.queryByText(/ne verse pas/)).toBeNull();
  });

  it('TTAN : la source a répondu sans aucun dividende', async () => {
    monter(Composant, servis.TTAN['dividends-splits'].body);
    expect(await attendre(VIDE)).toBeTruthy();
    expect(screen.queryByText('Dividendes non lus')).toBeNull();
  });
});

describe('Splits historiques', () => {
  it.each([
    ['les deux sources en panne', PANNE],
    ['jambe des splits absente', pannes.jambe_splits_absente.body],
  ])('%s : « Splits non lus »', async (_cas, answer) => {
    monter(SplitsHistoryTable, answer);
    expect(await attendre('Splits non lus')).toBeTruthy();
    expect(screen.queryByText('Aucun split historique')).toBeNull();
  });

  it('TTAN : la source a répondu sans aucun split', async () => {
    monter(SplitsHistoryTable, servis.TTAN['dividends-splits'].body);
    expect(await attendre('Aucun split historique')).toBeTruthy();
  });
});
