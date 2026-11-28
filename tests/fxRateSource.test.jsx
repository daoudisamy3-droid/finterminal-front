// F31 — la colonne Change du registre dit la provenance du taux. Lignes servies
// par les vraies routes sur une base d'exemple.
import { describe, it, expect, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import FX from '../scripts/fixtures/transactions_fx_source_2026_11_28.json';

const tx = vi.hoisted(() => ({ value: { isLoading: false, isError: false, data: [] } }));
vi.mock('../src/hooks/useTransactions', () => ({
  useTransactions: () => tx.value,
  useDeleteTransaction: () => ({ mutate: () => {}, isPending: false }),
}));
vi.mock('../src/components/portfolio/TransactionForm', () => ({ default: () => null }));

import TransactionsTable from '../src/components/portfolio/TransactionsTable';

function rowOf(ticker, rows = FX.rows) {
  tx.value = { isLoading: false, isError: false, data: rows };
  render(
    <QueryClientProvider client={new QueryClient()}>
      <TransactionsTable />
    </QueryClientProvider>,
  );
  return screen.getByText(ticker).closest('tr');
}

describe('Portefeuille › Transactions : la provenance du change', () => {
  it.each([
    ['EOG', 'BCE'],
    ['CRWD', 'cours du moment'],
    ['NVO', 'saisi'],
    ['RIO', 'auto'],
  ])('%s : « %s »', (ticker, label) => {
    expect(within(rowOf(ticker)).getByText(label).title).not.toBe('');
  });

  it('une ligne en euros ne porte ni taux ni provenance', () => {
    expect(within(rowOf('AIXA.DE')).queryByText('auto')).toBeNull();
  });

  it('une source absente laisse le taux seul', () => {
    const rows = [{ ...FX.rows.find((r) => r.ticker === 'EOG'), fx_rate_source: null }];
    const row = within(rowOf('EOG', rows));
    expect(row.queryByText('auto')).toBeNull();
    expect(row.queryByText('BCE')).toBeNull();
  });
});
