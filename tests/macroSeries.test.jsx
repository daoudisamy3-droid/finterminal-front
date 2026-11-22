// F2-e (lot 2 du labo, tâche 6) : Macro › Séries. Le sous-onglet monte
// l'explorateur seul, UNE requête pour la série de l'adresse ; un choix écrit
// l'adresse. Le hook est remplacé ; les corps viennent des vraies routes
// (`scripts/fixtures/macro_series_2026_11_22.json`).
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

import FX from '../scripts/fixtures/macro_series_2026_11_22.json';

// recharts mesure son conteneur : jsdom n'a pas d'observateur de taille.
globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };

const { state, calls } = vi.hoisted(() => ({ state: { result: null }, calls: [] }));

vi.mock('../src/hooks/useMacroSeries', () => ({
  useMacroSeries: (...args) => {
    calls.push(args);
    return state.result;
  },
}));
// Aucun tableau de bord ne doit être lu sous Séries.
vi.mock('../src/hooks/useMacroEu', () => ({ useMacroEu: () => { calls.push(['dashboard-eu']); return {}; } }));
vi.mock('../src/hooks/useMacroUs', () => ({ useMacroUs: () => { calls.push(['dashboard-us']); return {}; } }));

import MacroPage from '../src/pages/MacroPage';

function Where() {
  const loc = useLocation();
  return <p data-testid="adresse">{loc.pathname + loc.search}</p>;
}

const open = (address) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={[address]}>
        <MacroPage panel="series" />
        <Where />
      </MemoryRouter>
    </QueryClientProvider>
  );

const ok = (data) => ({ isLoading: false, isError: false, data, error: null });

beforeEach(() => {
  cleanup();
  calls.length = 0;
  state.result = ok(FX.us_cpi_default);
});

describe('Macro › Séries', () => {
  it('ouvre us:CPI par défaut, une seule série demandée, aucun tableau de bord', () => {
    open('/macro/series');
    expect(screen.getByTestId('series-explorer')).toBeInTheDocument();
    expect(calls).toEqual([['us', 'CPI', {}]]);
    expect(screen.queryByRole('navigation', { name: 'Sections de la page macro' })).toBeNull();
  });

  it('lit la série et ses paramètres dans l’adresse', () => {
    state.result = ok(FX.us_unemployment_pc1_q);
    open('/macro/series?serie=us:UNEMPLOYMENT&debut=2024-01-01&unites=pc1&frequence=q&agregation=avg');
    expect(calls[0]).toEqual([
      'us',
      'UNEMPLOYMENT',
      { observation_start: '2024-01-01', units: 'pc1', frequency: 'q', aggregation_method: 'avg' },
    ]);
    expect(screen.getByText('Transformation : Variation sur un an en %')).toBeInTheDocument();
    expect(screen.getByTestId('series-absent')).toHaveTextContent('1 observation servie sans valeur');
  });

  it('choisir une série BCE écrit l’adresse et retire les réglages FRED', () => {
    open('/macro/series?serie=us:CPI&unites=pc1');
    fireEvent.change(screen.getByLabelText('Série'), { target: { value: 'eu:HICP' } });
    expect(screen.getByTestId('adresse')).toHaveTextContent('/macro/series?serie=eu%3AHICP');
    expect(calls.at(-1)).toEqual(['eu', 'HICP', {}]);
    expect(screen.queryByLabelText('Unités')).toBeNull();
  });

  it('le menu porte les 82 séries servies, en deux groupes', () => {
    open('/macro/series');
    const select = screen.getByLabelText('Série');
    expect(select.querySelectorAll('option')).toHaveLength(82);
    expect([...select.querySelectorAll('optgroup')].map((g) => g.label)).toEqual(['États-Unis (FRED)', 'Zone euro (BCE)']);
  });

  it('les « . » de FRED sont retirés et comptés, jamais des zéros', () => {
    state.result = ok(FX.us_breakeven_10y);
    open('/macro/series?serie=us:BREAKEVEN_10Y&debut=2026-10-01');
    expect(screen.getByText('35 observations du 01/10/2026 au 20/11/2026')).toBeInTheDocument();
    expect(screen.getByTestId('series-absent')).toHaveTextContent('2 observations servies sans valeur');
    expect(screen.queryByText('0')).toBeNull();
  });

  it('la note servie est rendue telle quelle', () => {
    state.result = ok(FX.us_ccc_oas);
    open('/macro/series?serie=us:CCC_OAS');
    expect(screen.getByText(FX.us_ccc_oas.note)).toBeInTheDocument();
  });

  it('sans source : une phrase, pas de graphique', () => {
    state.result = ok(FX.eu_no_client);
    open('/macro/series?serie=eu:HICP');
    expect(screen.getByText(/Source non configurée ou injoignable/)).toBeInTheDocument();
    expect(screen.queryByText(/dernières observations/)).toBeNull();
  });

  it('un refus rend le detail du back tel quel', () => {
    const fx = FX.us_aggregation_without_frequency;
    state.result = { isLoading: false, isError: true, data: undefined, error: { response: { status: fx.status_code, data: fx.body } } };
    open('/macro/series');
    expect(screen.getByTestId('series-error')).toHaveTextContent("aggregation_method n'a d'effet qu'avec frequency");
  });

  it('chargement : squelette', () => {
    state.result = { isLoading: true, isError: false, data: undefined };
    open('/macro/series');
    expect(screen.queryByText(/dernières observations/)).toBeNull();
  });
});
