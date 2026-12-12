import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';

import FX from '../scripts/fixtures/research_signals_2026_12_12.json';

const state = vi.hoisted(() => ({ list: null, sheet: null, listCalls: [], sheetCalls: [] }));

vi.mock('../src/lib/api', () => ({
  fetchResearchSignals: vi.fn((params) => {
    state.listCalls.push(params);
    return Promise.resolve(state.list(params));
  }),
  fetchResearchSignal: vi.fn((acronym) => {
    state.sheetCalls.push(acronym);
    return Promise.resolve(state.sheet);
  }),
}));

const { default: ResearchSignalsSection } = await import('../src/components/tools/ResearchSignalsSection');

function show(address = '/outils/signaux') {
  state.listCalls = [];
  state.sheetCalls = [];
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[address]}>
        <ResearchSignalsSection />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

afterEach(cleanup);

describe('Outils › Signaux publiés', () => {
  it('liste les signaux servis, sans lire de fiche', async () => {
    state.list = () => FX.first;
    show();
    const list = await screen.findByRole('list', { name: 'Signaux' });
    expect(within(list).getAllByRole('listitem')).toHaveLength(50);
    expect(screen.getByText('1 à 50 sur 331')).toBeTruthy();
    expect(screen.getByText(/ni une prévision ni le rendement d’aujourd’hui/)).toBeTruthy();
    expect(state.sheetCalls).toEqual([]);
  });

  it('ouvre la fiche au clic et la ferme', async () => {
    state.list = () => FX.first;
    state.sheet = FX.sheet_accruals;
    show();
    fireEvent.click(await screen.findByRole('button', { name: 'Ouvrir la fiche Accruals' }));
    const sheet = await screen.findByRole('article', { name: 'Fiche Accruals' });
    expect(await within(sheet).findByText(FX.sheet_accruals.data.signal.detailed_definition)).toBeTruthy();
    expect(state.sheetCalls).toEqual(['Accruals']);
    fireEvent.click(within(sheet).getByRole('button', { name: 'Fermer' }));
    expect(screen.queryByRole('article')).toBeNull();
  });

  it('filtre par type avec le nom de paramètre de la route', async () => {
    state.list = (p) => (p.kind === 'Placebo' ? FX.placebo : FX.first);
    show();
    fireEvent.change(await screen.findByLabelText('Type'), { target: { value: 'Placebo' } });
    expect(await screen.findByText('1 à 50 sur 114')).toBeTruthy();
    expect(state.listCalls.at(-1)).toEqual({ limit: 50, offset: 0, kind: 'Placebo' });
  });

  it('dit qu’aucun signal ne correspond', async () => {
    state.list = () => FX.none;
    show();
    expect(await screen.findByText('Aucun signal ne correspond à ces filtres.')).toBeTruthy();
  });

  it('source muette : une phrase, pas de formulaire', async () => {
    state.list = () => FX.down;
    show();
    expect(await screen.findByText(/Le catalogue ne répond pas/)).toBeTruthy();
    expect(screen.queryByLabelText('Chercher un signal')).toBeNull();
  });

  it('adresse d’un acronyme inconnu : la fiche le dit', async () => {
    state.list = () => FX.first;
    state.sheet = { notFound: true };
    show('/outils/signaux?signal=PasUnSignal');
    expect(await screen.findByText('Ce signal n’est pas dans le catalogue.')).toBeTruthy();
  });
});
