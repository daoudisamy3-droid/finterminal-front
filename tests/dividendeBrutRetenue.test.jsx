// F177 — saisie d'un dividende : les cases « brut » et « retenue à la source »
// (back 22-3b). Corps et refus de la vraie route (`dividende_brut_retenue_2026_12_29.json`,
// base d'exemple) ; aucune écriture : `createTransaction` et `updateTransaction`
// sont simulés.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import FIX from '../scripts/fixtures/dividende_brut_retenue_2026_12_29.json';
import {
  BASE_RULES,
  baseRuleRefusal,
  fieldErrors,
  globalError,
  transactionPayload,
} from '../src/utils/transactionForm';

const api = vi.hoisted(() => ({
  fetchIsinTicker: vi.fn(),
  createTransaction: vi.fn(),
  updateTransaction: vi.fn(),
}));
vi.mock('../src/lib/api', async (importOriginal) => ({ ...(await importOriginal()), ...api }));
vi.mock('../src/hooks/useSymbolSearch', () => ({
  useSymbolSearch: () => ({ data: null, isSearching: false, enabled: false }),
}));

import TransactionForm from '../src/components/portfolio/TransactionForm';

function mount(initial) {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <TransactionForm initial={initial} />
    </QueryClientProvider>,
  );
}

const refusal = (key) => ({ response: { data: FIX.refusals[key].body } });
const asForm = (row) =>
  Object.fromEntries(Object.entries(row).map(([k, v]) => [k, v ?? '']));
const gross = () => screen.queryByLabelText(/Dividende brut/);
const tax = () => screen.queryByLabelText(/Retenue à la source/);

beforeEach(() => {
  api.fetchIsinTicker.mockReset();
  // L'ISIN d'EOG déclenche la lecture de `/portfolio/isin` : hors du sujet ici.
  api.fetchIsinTicker.mockResolvedValue(null);
  api.createTransaction.mockReset();
  api.updateTransaction.mockReset();
});

describe('Le corps envoyé', () => {
  it('un dividende porte toujours les deux clés, vides en null et jamais 0', () => {
    const body = transactionPayload(asForm(FIX.without_fields));
    expect(body.dividend_gross_amount).toBeNull();
    expect(body.dividend_withholding_tax).toBeNull();
  });

  it('une ligne relue renvoie les valeurs servies (le PUT les garde ainsi)', () => {
    const body = transactionPayload(asForm(FIX.edited));
    expect(body.dividend_gross_amount).toBe(0.38);
    expect(body.dividend_withholding_tax).toBe(0.05);
  });

  it('une retenue de 0 est une valeur, pas une absence', () => {
    const body = transactionPayload({ ...asForm(FIX.created), dividend_withholding_tax: '0' });
    expect(body.dividend_withholding_tax).toBe(0);
  });

  it('aucun autre type ne les porte', () => {
    const achat = { ...asForm(FIX.created), transaction_type: 'BUY' };
    expect(transactionPayload(achat)).not.toHaveProperty('dividend_gross_amount');
    const versement = { ...asForm(FIX.created), transaction_type: 'DEPOSIT' };
    expect(transactionPayload(versement)).not.toHaveProperty('dividend_withholding_tax');
  });

  it('la route sert bien ce que le formulaire relit : gardé sans clé, vidé par null', () => {
    expect(FIX.kept_when_absent.dividend_gross_amount).toBe(0.38);
    expect(FIX.cleared.dividend_gross_amount).toBeNull();
    expect(FIX.cleared.dividend_withholding_tax).toBeNull();
  });
});

describe('Les refus de la base, en français', () => {
  it.each([
    ['gross_only', 'le brut et la retenue à la source se saisissent ensemble (les deux, ou aucun)'],
    ['tax_above_gross', 'la retenue à la source ne peut pas dépasser le brut'],
    ['net_above_gross', 'le montant reçu ne peut pas dépasser le brut'],
  ])('%s', (key, sentence) => {
    expect(FIX.refusals[key].status).toBe(422);
    expect(globalError(refusal(key))).toBe(
      `Refusée par la base : ${sentence}. Rien n’a été écrit.`,
    );
    expect(globalError(refusal(key))).not.toMatch(/ck_transactions/);
  });

  it('une règle inconnue garde le message servi, il ne disparaît jamais', () => {
    const detail = 'Refusée par la base : règle ck_transactions_inconnue. Rien n’a été écrit.';
    expect(baseRuleRefusal(detail)).toBeNull();
    expect(globalError({ response: { data: { detail } } })).toBe(detail);
  });

  it('les six règles du back 22-3a ont leur phrase', () => {
    expect(Object.keys(BASE_RULES)).toHaveLength(6);
  });

  it('un brut négatif est rattaché à sa case', () => {
    expect(FIX.refusals.negative_gross.status).toBe(422);
    expect(Object.keys(fieldErrors(refusal('negative_gross')))).toEqual(['dividend_gross_amount']);
    expect(globalError(refusal('negative_gross'))).toBeNull();
  });
});

describe('L’écran', () => {
  it('les deux cases n’existent que sur un dividende', () => {
    mount();
    expect(gross()).toBeNull();
    fireEvent.change(screen.getByDisplayValue('Achat'), { target: { value: 'DIVIDEND' } });
    expect(gross()).not.toBeNull();
    expect(tax()).not.toBeNull();
    expect(gross().value).toBe('');
    expect(gross().placeholder).toBe('—');
  });

  it('en modification, les valeurs servies sont relues et renvoyées, null pour les vider', async () => {
    api.updateTransaction.mockResolvedValue(FIX.cleared);
    mount(FIX.edited);
    expect(gross().value).toBe('0.38');
    expect(tax().value).toBe('0.05');
    expect(screen.getByText(/Dividende brut \(USD\)/)).toBeTruthy();
    fireEvent.change(gross(), { target: { value: '' } });
    fireEvent.change(tax(), { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    await waitFor(() => expect(api.updateTransaction).toHaveBeenCalled());
    const sent = api.updateTransaction.mock.calls[0][0];
    expect(sent.id).toBe(FIX.edited.id);
    expect(sent.dividend_gross_amount).toBeNull();
    expect(sent.dividend_withholding_tax).toBeNull();
  });

  it('le refus servi s’affiche traduit sous le formulaire', async () => {
    api.createTransaction.mockRejectedValue(refusal('tax_above_gross'));
    mount();
    fireEvent.change(screen.getByDisplayValue('Achat'), { target: { value: 'DIVIDEND' } });
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter' }));
    await screen.findByText(/la retenue à la source ne peut pas dépasser le brut/);
  });
});
