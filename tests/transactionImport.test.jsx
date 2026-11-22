// Portefeuille › Transactions : import Excel (F2-g). Le hook de mutation est
// simulé — AUCUN test n'appelle la route (elle peut vider `transactions`) ;
// les réponses rendues sont celles de la VRAIE route sur une base d'exemple
// (fixture du back). Les sections voisines sont des bouchons.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AxiosHeaders } from 'axios';
import FX from '../scripts/fixtures/portfolio_import_2026_11_22.json';

const { state } = vi.hoisted(() => ({ state: { calls: [], data: undefined, isError: false, isPending: false } }));

vi.mock('../src/hooks/useTransactions', async (importOriginal) => ({
  ...(await importOriginal()),
  useImportTransactions: () => ({
    mutate: (vars) => state.calls.push(vars),
    reset: () => {
      state.data = undefined;
    },
    data: state.data,
    isPending: state.isPending,
    isError: state.isError,
  }),
}));
vi.mock('../src/hooks/useEurUsd', () => ({ useEurUsd: () => ({ data: undefined, isLoading: true, isError: false }) }));
vi.mock('../src/hooks/usePortfolioSummary', () => ({
  usePortfolioSummary: () => ({ data: { closed_positions: [] }, isLoading: false, isError: false }),
}));
vi.mock('../src/components/portfolio/TransactionsTable', () => ({ default: () => <div>bouchon registre</div> }));

import PortfolioPage from '../src/pages/PortfolioPage';
import { apiClient, importTransactions } from '../src/lib/api';

const wrap = (ui) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{ui}</QueryClientProvider>
);
const answer = (k) => ({ status: FX[k]._http_status, body: FX[k].body });
const FILE = new File(['x'], 'exemple.xlsx');

function openAndChoose() {
  const utils = render(wrap(<PortfolioPage panel="transactions" />));
  fireEvent.click(screen.getByRole('button', { name: 'Importer un fichier Excel' }));
  fireEvent.change(screen.getByTestId('import-file'), { target: { files: [FILE] } });
  return utils;
}

beforeEach(() => {
  state.calls = [];
  state.data = undefined;
  state.isError = false;
  state.isPending = false;
});

describe('Portefeuille › Transactions : import Excel', () => {
  it('fermé à l’ouverture de la page : aucun envoi', () => {
    render(wrap(<PortfolioPage panel="transactions" />));
    expect(screen.getByRole('button', { name: 'Importer un fichier Excel' })).toBeTruthy();
    expect(screen.queryByTestId('transaction-import')).toBeNull();
    expect(state.calls).toEqual([]);
  });

  it('choisir un fichier puis Importer envoie sans remplacement', () => {
    openAndChoose();
    fireEvent.click(screen.getByRole('button', { name: 'Importer' }));
    expect(state.calls).toEqual([{ file: FILE, replace: false }]);
  });

  it('déjà rempli : cocher Remplacer n’envoie rien, seul « Confirmer le remplacement » envoie replace:true', () => {
    const client = new QueryClient();
    const page = () => (
      <QueryClientProvider client={client}>
        <PortfolioPage panel="transactions" />
      </QueryClientProvider>
    );
    const { rerender } = render(page());
    fireEvent.click(screen.getByRole('button', { name: 'Importer un fichier Excel' }));
    fireEvent.change(screen.getByTestId('import-file'), { target: { files: [FILE] } });
    fireEvent.click(screen.getByRole('button', { name: 'Importer' }));
    expect(state.calls).toEqual([{ file: FILE, replace: false }]);
    // la réponse « déjà présentes » de la vraie route arrive
    state.calls = [];
    state.data = answer('already_filled');
    rerender(page());
    const box = screen.getByTestId('import-already-filled');
    expect(within(box).getByText(/2 transactions déjà présentes\. Relancer avec replace=true pour écraser\./)).toBeTruthy();
    expect(screen.queryByTestId('import-replace-banner')).toBeNull();
    fireEvent.click(within(box).getByRole('checkbox', { name: 'Remplacer l’historique existant' }));
    expect(state.calls).toEqual([]);
    const banner = screen.getByTestId('import-replace-banner');
    expect(within(banner).getByText('Cette action efface les 2 transactions existantes.')).toBeTruthy();
    fireEvent.click(within(banner).getByRole('button', { name: 'Confirmer le remplacement' }));
    expect(state.calls).toEqual([{ file: FILE, replace: true }]);
  });

  it('un 200 à 0 ligne avec erreurs s’affiche comme un échec, jamais un succès', () => {
    state.data = answer('unreadable');
    render(wrap(<PortfolioPage panel="transactions" />));
    fireEvent.click(screen.getByRole('button', { name: 'Importer un fichier Excel' }));
    expect(screen.getByText('Aucune transaction importée : le fichier n’a pas pu être lu.')).toBeTruthy();
    expect(screen.queryByTestId('import-success')).toBeNull();
    expect(within(screen.getByTestId('import-errors')).getAllByRole('listitem')).toHaveLength(3);
  });

  it('feuille vide : une phrase, pas un succès', () => {
    state.data = answer('empty_sheet');
    render(wrap(<PortfolioPage panel="transactions" />));
    fireEvent.click(screen.getByRole('button', { name: 'Importer un fichier Excel' }));
    expect(screen.getByText('Aucune ligne dans la feuille « Transactions » : rien n’a été importé.')).toBeTruthy();
  });

  it('400 import_aborted : la phrase du back, qui dit la table intacte', () => {
    state.data = answer('aborted');
    render(wrap(<PortfolioPage panel="transactions" />));
    fireEvent.click(screen.getByRole('button', { name: 'Importer un fichier Excel' }));
    expect(screen.getByText(FX.aborted.body.detail)).toBeTruthy();
  });

  it('remplacement réussi : les lignes écrasées sont proposées au téléchargement', () => {
    state.data = answer('replaced');
    render(wrap(<PortfolioPage panel="transactions" />));
    fireEvent.click(screen.getByRole('button', { name: 'Importer un fichier Excel' }));
    const ok = screen.getByTestId('import-success');
    expect(within(ok).getByText('3 transactions importées.')).toBeTruthy();
    expect(within(ok).getByText('2 transactions écrasées, rendues par le serveur.')).toBeTruthy();
    expect(within(ok).getByRole('button', { name: 'Télécharger les transactions écrasées' })).toBeTruthy();
  });

  it('succès partiel : la ligne refusée est listée avec la note de numérotation', () => {
    state.data = answer('partial');
    render(wrap(<PortfolioPage panel="transactions" />));
    fireEvent.click(screen.getByRole('button', { name: 'Importer un fichier Excel' }));
    expect(screen.getByText('2 transactions importées.')).toBeTruthy();
    expect(screen.getByText("Ligne 2: sens inconnu 'Transfert'")).toBeTruthy();
    expect(screen.getByText(/la ligne 0 est la ligne 2 du classeur/)).toBeTruthy();
  });

  it('aucune réponse : l’issue est dite inconnue, le registre reste', () => {
    state.isError = true;
    render(wrap(<PortfolioPage panel="transactions" />));
    fireEvent.click(screen.getByRole('button', { name: 'Importer un fichier Excel' }));
    expect(screen.getByText(/l’import a pu avoir lieu ou non/)).toBeTruthy();
    expect(screen.getByText('bouchon registre')).toBeTruthy();
  });
});

describe('importTransactions : le fichier part en multipart', () => {
  it('poste un FormData avec replace en paramètre et l’en-tête multipart', async () => {
    const spy = vi.spyOn(apiClient, 'post').mockResolvedValue({ status: 200, data: FX.success.body });
    const out = await importTransactions({ file: FILE });
    const [url, form, config] = spy.mock.calls[0];
    expect(url).toBe('/api/v1/portfolio/import');
    expect(form).toBeInstanceOf(FormData);
    expect(form.get('file')).toBeInstanceOf(File);
    expect(config.params).toEqual({ replace: false });
    expect(config.headers['Content-Type']).toBe('multipart/form-data');
    expect(out).toEqual({ status: 200, body: FX.success.body });
    spy.mockRestore();
  });

  it('le 400 import_aborted et le 422 sont des valeurs ; un 500 lève', async () => {
    const reject = (status, data) => vi.spyOn(apiClient, 'post').mockRejectedValue({ response: { status, data } });
    let spy = reject(400, FX.aborted.body);
    expect(await importTransactions({ file: FILE, replace: true })).toEqual({ status: 400, body: FX.aborted.body });
    spy.mockRestore();
    spy = reject(422, FX.no_file.body);
    expect((await importTransactions({ file: FILE })).status).toBe(422);
    spy.mockRestore();
    spy = reject(500, {});
    await expect(importTransactions({ file: FILE })).rejects.toBeTruthy();
    spy.mockRestore();
  });

  it('mesuré sur axios : en-tête JSON → FormData converti (fichier perdu) ; multipart → passé tel quel', () => {
    const [transform] = apiClient.defaults.transformRequest;
    const form = new FormData();
    form.append('file', FILE);
    const asJson = transform.call({}, form, AxiosHeaders.from({ 'Content-Type': 'application/json' }));
    expect(typeof asJson).toBe('string');
    const asMultipart = transform.call({}, form, AxiosHeaders.from({ 'Content-Type': 'multipart/form-data' }));
    expect(asMultipart).toBe(form);
  });
});
