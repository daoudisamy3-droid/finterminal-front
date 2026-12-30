import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { fetchTickerData, TICKER_FAMILIES } from '../lib/api';
import { isIsoDate } from '../utils/fundamentalsAsOf';

/**
 * Comptes annuels tels que connus à `date` (F188). Aucune requête tant
 * qu'aucune date lisible n'est choisie. 24 h : ce qui était déposé à une date
 * passée ne change plus, seule la colonne « aujourd'hui » bouge, au rythme
 * d'un rapport annuel. Le refus 422 ne se retente pas.
 */
export function useTickerFundamentalsAsOf(symbol, date) {
  const valid = isIsoDate(date);
  return useQuery({
    queryKey: ['ticker', symbol, 'fundamentals-as-of', valid ? date : null],
    queryFn: () => fetchTickerData(symbol, TICKER_FAMILIES.FUNDAMENTALS_AS_OF, { date }),
    enabled: !!symbol && valid,
    placeholderData: keepPreviousData,
    retry: (count, error) => error?.response?.status !== 422 && count < 1,
    staleTime: 24 * 60 * 60 * 1000,
  });
}
