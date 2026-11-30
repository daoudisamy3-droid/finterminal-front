// F49 — à la saisie, le ticker se remplit depuis l'ISIN. Réponses de la vraie
// route du back (`isin_ticker_2026_11_30.json`), aucune écriture : `createTransaction`
// est simulé.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import FIX from '../scripts/fixtures/isin_ticker_2026_11_30.json';

const api = vi.hoisted(() => ({ fetchIsinTicker: vi.fn(), createTransaction: vi.fn() }));
vi.mock('../src/lib/api', async (importOriginal) => ({ ...(await importOriginal()), ...api }));
vi.mock('../src/hooks/useSymbolSearch', () => ({
  useSymbolSearch: () => ({ data: null, isSearching: false, enabled: false }),
}));

import TransactionForm from '../src/components/portfolio/TransactionForm';

const served = (key) =>
  FIX.cases[key].status === 422
    ? { invalid: true, detail: FIX.cases[key].body.detail }
    : FIX.cases[key].body;

function mount(initial) {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <TransactionForm initial={initial} />
    </QueryClientProvider>,
  );
}

const ticker = () => screen.getByPlaceholderText('AIXA.DE, EOG, Rio Tinto…');
const isin = () => screen.getByPlaceholderText('US7672041008');
const type = (el, value) => fireEvent.change(el, { target: { value } });

beforeEach(() => {
  api.fetchIsinTicker.mockReset();
  api.createTransaction.mockReset();
});

describe('Saisie : le ticker depuis l’ISIN', () => {
  it('un ISIN incomplet ne lit rien', () => {
    mount();
    type(isin(), 'DE000A0WMP');
    expect(api.fetchIsinTicker).not.toHaveBeenCalled();
  });

  it('déjà saisi : le ticker est rempli et nommé, puis retiré si l’ISIN change', async () => {
    api.fetchIsinTicker.mockResolvedValueOnce(served('entered'));
    api.fetchIsinTicker.mockResolvedValueOnce(served('never'));
    mount();
    type(isin(), ' de000a0wmpj6 ');
    await screen.findByText('Déjà saisi sous « AIXA.DE ».');
    expect(ticker().value).toBe('AIXA.DE');
    expect(api.fetchIsinTicker).toHaveBeenCalledWith('DE000A0WMPJ6');
    type(isin(), FIX.cases.never.body.isin);
    await screen.findByText('Cet ISIN n’a encore jamais été saisi.');
    expect(ticker().value).toBe('');
  });

  it('un ticker tapé à la main n’est jamais écrasé, et le refus est dit avant l’envoi', async () => {
    api.fetchIsinTicker.mockResolvedValue(served('entered'));
    mount();
    type(ticker(), 'AIXA');
    type(isin(), FIX.cases.entered.body.isin);
    await screen.findByText(/pas sous « AIXA » : l’envoi sera refusé/);
    expect(ticker().value).toBe('AIXA');
    fireEvent.click(screen.getByRole('button', { name: 'Utiliser AIXA.DE' }));
    expect(ticker().value).toBe('AIXA.DE');
  });

  it('en modification, aucun refus n’est annoncé (le back écarte la ligne modifiée)', async () => {
    api.fetchIsinTicker.mockResolvedValue(served('entered'));
    mount({ id: 7, ticker: 'AIXA', isin: FIX.cases.entered.body.isin, transaction_type: 'BUY' });
    await screen.findByText('Cet ISIN est déjà saisi sous « AIXA.DE ».');
    expect(ticker().value).toBe('AIXA');
    expect(screen.queryByText(/sera refusé/)).toBeNull();
  });

  it('jamais saisi : propositions listées, aucune choisie, phrase servie', async () => {
    api.fetchIsinTicker.mockResolvedValue(served('adr'));
    mount();
    type(isin(), FIX.cases.adr.body.isin);
    await screen.findByText(FIX.cases.adr.body.proposals_note);
    expect(ticker().value).toBe('');
    const proposals = FIX.cases.adr.body.proposals;
    for (const p of proposals) {
      expect(screen.getByRole('button', { name: `${p.symbol} · ${p.exchange}` })).toBeTruthy();
    }
    const first = proposals[0];
    fireEvent.click(screen.getByRole('button', { name: `${first.symbol} · ${first.exchange}` }));
    expect(ticker().value).toBe(first.symbol);
  });

  it('saisi sous deux tickers : les deux sont offerts, aucun rempli', async () => {
    api.fetchIsinTicker.mockResolvedValue(served('several'));
    mount();
    type(isin(), FIX.cases.several.body.isin);
    await screen.findByText(/Saisi sous « EO5\.F » et « EOG » : aucun n’est choisi/);
    expect(ticker().value).toBe('');
    expect(screen.getByRole('button', { name: 'EOG' })).toBeTruthy();
  });

  it('aucune cotation dans la base : dit, sans phrase sur une liste vide', async () => {
    api.fetchIsinTicker.mockResolvedValue(served('empty'));
    mount();
    type(isin(), FIX.cases.empty.body.isin);
    await screen.findByText(/Aucune cotation de la base ne porte cet ISIN/);
    expect(screen.queryByText(FIX.cases.empty.body.proposals_note)).toBeNull();
  });

  it('clé fausse : la phrase du back, avant tout envoi', async () => {
    api.fetchIsinTicker.mockResolvedValue(served('bad_key'));
    mount();
    type(isin(), 'US7672041009');
    await screen.findByText(FIX.cases.bad_key.body.detail);
    expect(api.createTransaction).not.toHaveBeenCalled();
  });

  it('lecture en échec : dit, le ticker reste libre', async () => {
    api.fetchIsinTicker.mockRejectedValue(new Error('503'));
    mount();
    type(isin(), FIX.cases.entered.body.isin);
    await waitFor(() => expect(screen.getByText(/lecture en échec/)).toBeTruthy());
    type(ticker(), 'AIXA.DE');
    expect(ticker().value).toBe('AIXA.DE');
  });

  it('un mouvement de trésorerie ne lit rien', () => {
    mount({ transaction_type: 'DEPOSIT', isin: FIX.cases.entered.body.isin });
    expect(api.fetchIsinTicker).not.toHaveBeenCalled();
  });
});
