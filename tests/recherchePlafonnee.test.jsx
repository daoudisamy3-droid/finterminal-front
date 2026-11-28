// R19-2 : le formulaire de recherche de dépôts. Les hooks sont simulés ICI
// SEULEMENT, et rendent des vues calculées par les vraies fonctions sur les
// corps de la VRAIE route (`filings_search_filtree_2026_11_23.json`,
// `filings_aapl_trimmed_2026_09_16.json`). Ce qui est testé : ce que l'écran
// refuse d'envoyer, ce qu'il envoie, et ce qu'il dit d'une lecture incomplète.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { filingsView, searchView } from '../src/utils/filings';

const load = (f) =>
  JSON.parse(readFileSync(join(__dirname, '..', 'scripts', 'fixtures', f), 'utf8'));
const FILINGS = load('filings_aapl_trimmed_2026_09_16.json');
const FX = load('filings_search_filtree_2026_11_23.json');

const { searchHook, listHook } = vi.hoisted(() => ({ searchHook: vi.fn(), listHook: vi.fn() }));
vi.mock('../src/hooks/useTickerFilings', () => ({ useTickerFilings: listHook }));
vi.mock('../src/hooks/useTickerFilingsSearch', () => ({ useTickerFilingsSearch: searchHook }));
// Le bloc des sections du 10-K (R47-2) a ses propres tests (`tenkSections.test.jsx`).
vi.mock('../src/components/filings/TenkSectionsCard', () => ({ default: () => null }));

import SecFilingsPane from '../src/components/filings/SecFilingsPane';

const ready = (data) => ({ isLoading: false, isError: false, data });
const idle = { isLoading: false, isError: false, data: undefined };

beforeEach(() => {
  cleanup();
  searchHook.mockReset();
  searchHook.mockImplementation(() => idle);
  listHook.mockReset();
  listHook.mockImplementation(() => ready(filingsView(FILINGS)));
});

const fill = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const submit = () => fireEvent.click(screen.getByRole('button', { name: 'Rechercher' }));

describe('formulaire de recherche bornée', () => {
  it('une rubrique sans dates n’envoie rien et dit pourquoi', () => {
    render(<SecFilingsPane symbol="AAPL" />);
    fill('Phrase à chercher', 'dividende');
    fireEvent.change(screen.getByPlaceholderText('ex. 5.02'), { target: { value: '5.02' } });
    submit();
    expect(screen.getByRole('alert').textContent).toMatch(/la SEC ne sait pas filtrer par rubrique/);
    // aucun paramètre n'est parti : le hook n'a jamais reçu de recherche
    expect(searchHook.mock.calls.every(([, s]) => s === null || s === undefined)).toBe(true);
  });

  it('forme, rubrique et deux dates : part avec les paramètres de la vraie route', () => {
    searchHook.mockImplementation((symbol, search) =>
      search ? ready(searchView(FX.EOG_8K_item_502)) : idle);
    render(<SecFilingsPane symbol="AAPL" />);
    fireEvent.change(screen.getAllByRole('combobox').at(-1), { target: { value: '8-K' } });
    fireEvent.change(screen.getByPlaceholderText('ex. 5.02'), { target: { value: '5.02' } });
    fill('Du', FX.EOG_8K_item_502._params.start);
    fill('Au', FX.EOG_8K_item_502._params.end);
    submit();
    const sent = searchHook.mock.calls.map(([, s]) => s).filter(Boolean).at(-1);
    expect(sent).toEqual(FX.EOG_8K_item_502._params);
    expect(screen.getByText(/Période lue en entier/)).toBeTruthy();
    expect(screen.getAllByText(/Rubriques .*5\.02/).length).toBeGreaterThan(0);
  });

  it('lecture incomplète sans résultat : jamais « aucun dépôt »', () => {
    searchHook.mockImplementation((symbol, search) =>
      search ? ready(searchView(FX.JPM_424B2_item_502)) : idle);
    render(<SecFilingsPane symbol="AAPL" />);
    fireEvent.change(screen.getAllByRole('combobox').at(-1), { target: { value: '8-K' } });
    fireEvent.change(screen.getByPlaceholderText('ex. 5.02'), { target: { value: '5.02' } });
    fill('Du', '2023-11-23');
    fill('Au', '2026-11-23');
    submit();
    expect(screen.getByText('Aucun dépôt trouvé dans ce qui a été lu')).toBeTruthy();
    expect(screen.getByText(/Ce n’est pas une absence/)).toBeTruthy();
  });

  it('formulaire seul, sans phrase : part sans `q`', () => {
    searchHook.mockImplementation((symbol, search) =>
      search ? ready(searchView(FX.CRWD_10K_10Q)) : idle);
    render(<SecFilingsPane symbol="AAPL" />);
    fireEvent.change(screen.getAllByRole('combobox').at(-1), { target: { value: '10-K' } });
    submit();
    const sent = searchHook.mock.calls.map(([, s]) => s).filter(Boolean).at(-1);
    expect(sent).toEqual({ forms: '10-K' });
  });

  it('rien de saisi : le bouton reste fermé', () => {
    render(<SecFilingsPane symbol="AAPL" />);
    expect(screen.getByRole('button', { name: 'Rechercher' }).disabled).toBe(true);
  });
});
