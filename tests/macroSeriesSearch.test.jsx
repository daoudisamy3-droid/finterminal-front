// F59 : Macro › Séries, chercher une série FRED par mots. Le vrai hook, seul
// l'appel HTTP est remplacé ; les corps viennent de la vraie route
// (`scripts/fixtures/macro_series_search_2026_12_04.json`).
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, cleanup, fireEvent, within, waitFor } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

import FX from '../scripts/fixtures/macro_series_search_2026_12_04.json';
import SERIES from '../scripts/fixtures/macro_series_2026_11_22.json';

// recharts mesure son conteneur : jsdom n'a pas d'observateur de taille.
globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };

const { search, read } = vi.hoisted(() => ({ search: vi.fn(), read: [] }));

vi.mock('../src/lib/api', async (original) => ({ ...(await original()), fetchMacroSeriesSearch: search }));
vi.mock('../src/hooks/useMacroSeries', () => ({
  useMacroSeries: (...args) => {
    read.push(args);
    return { isLoading: false, isError: false, data: SERIES.us_cpi_default, error: null };
  },
}));

import MacroPage from '../src/pages/MacroPage';

function Where() {
  const loc = useLocation();
  return <p data-testid="adresse">{loc.pathname + loc.search}</p>;
}

const open = (address = '/macro/series') =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retryDelay: 0 } } })}>
      <MemoryRouter initialEntries={[address]}>
        <MacroPage panel="series" />
        <Where />
      </MemoryRouter>
    </QueryClientProvider>
  );

const type = (text) => fireEvent.change(screen.getByLabelText('Mots cherchés, en anglais'), { target: { value: text } });
const submit = () => fireEvent.click(screen.getByRole('button', { name: 'Chercher' }));
const ask = async (body, text = 'WTI crude oil price') => {
  search.mockResolvedValue(body);
  type(text);
  submit();
  await waitFor(() => expect(screen.queryByTestId('series-search-loading')).toBeNull());
};
const box = () => screen.getByTestId('series-search');
const rows = () => within(box()).getAllByRole('row').slice(1);

beforeEach(() => {
  cleanup();
  search.mockReset();
  read.length = 0;
});

describe('Macro › Séries — recherche FRED', () => {
  it('n’envoie rien à l’affichage ni à la frappe, une requête à la demande', async () => {
    open();
    type('WTI');
    type('WTI crude');
    expect(search).not.toHaveBeenCalled();
    await ask(FX.wti, '  WTI   crude oil price ');
    expect(search.mock.calls).toEqual([['WTI crude oil price']]);
  });

  it('une saisie vide ne part pas', () => {
    open();
    type('   ');
    submit();
    expect(search).not.toHaveBeenCalled();
  });

  it('rend les lignes dans l’ordre servi, avec fiche et dernière observation', async () => {
    open();
    await ask(FX.wti);
    expect(rows()).toHaveLength(9);
    expect(rows().map((r) => r.querySelector('[data-testid="series-id"]').textContent)).toEqual(FX.wti.data.map((r) => r.id));
    const weekly = rows()[2];
    expect(weekly).toHaveTextContent('Hebdomadaire, fin le vendredi');
    expect(weekly).toHaveTextContent('Dollars per Barrel');
    expect(weekly).toHaveTextContent('Brute');
    expect(weekly).toHaveTextContent('04/09/2026');
  });

  it('seule une série lisible a un lien, et le lien ouvre la série', async () => {
    open();
    await ask(FX.wti);
    expect(within(box()).getAllByRole('link')).toHaveLength(1);
    expect(rows()[1]).toHaveTextContent('Pas servie par le terminal');
    fireEvent.click(within(rows()[0]).getByRole('link', { name: /Ouvrir/ }));
    expect(screen.getByTestId('adresse')).toHaveTextContent('/macro/series?serie=us%3AWTI_SPOT');
    expect(read.at(-1)).toEqual(['us', 'WTI_SPOT', {}]);
    // Les résultats restent à l'écran, rien n'est relu.
    expect(rows()).toHaveLength(9);
    expect(search).toHaveBeenCalledTimes(1);
  });

  it('une clé servie mais absente du menu ne retombe jamais sur le CPI', async () => {
    open();
    await ask({ ...FX.wti, data: [{ ...FX.wti.data[0], series_key: 'NOUVELLE_CLE' }], returned: 1 });
    expect(within(box()).queryByRole('link')).toBeNull();
    expect(rows()[0]).toHaveTextContent('absente du menu de cet écran');
  });

  it('dit combien FRED en trouve, combien sont affichées et combien sont anciennes', async () => {
    open();
    await ask(FX.unemployment, 'unemployment rate');
    expect(box()).toHaveTextContent(/53\s486 séries trouvées chez FRED, 20 affichées/);
    expect(box()).toHaveTextContent('1 des séries affichées n’a aucune observation depuis plus de deux ans');
  });

  it('zéro résultat et source muette sont deux phrases', async () => {
    open();
    await ask(FX.none_found, 'zzqxjwv');
    expect(box()).toHaveTextContent('FRED ne trouve aucune série pour « zzqxjwv »');
    cleanup();
    open();
    await ask(FX.no_client, 'gold price');
    expect(box()).toHaveTextContent('la recherche n’a rien lu');
    expect(box()).not.toHaveTextContent('aucune série pour');
    expect(within(box()).queryByRole('table')).toBeNull();
  });

  it('après une source muette, relancer la même question la repose', async () => {
    open();
    await ask(FX.no_client, 'gold price');
    submit();
    await waitFor(() => expect(search).toHaveBeenCalledTimes(2));
  });

  it('un refus rend le detail du back tel quel', async () => {
    open();
    search.mockRejectedValue({ response: { status: 422, data: { detail: FX.fred_refuses.detail } } });
    type('copper price');
    submit();
    expect(await screen.findByText(FX.fred_refuses.detail)).toBeInTheDocument();
    expect(search).toHaveBeenCalledTimes(1);
  });

  it('chargement : squelette', () => {
    open();
    search.mockReturnValue(new Promise(() => {}));
    type('gold');
    submit();
    expect(screen.getByTestId('series-search-loading')).toBeInTheDocument();
  });

  it('une réponse illisible le dit', async () => {
    open();
    await ask({ source: 'fred' });
    expect(box()).toHaveTextContent('Réponse illisible');
  });
});
