import { useQuery } from '@tanstack/react-query';
import { fetchTickerData, TICKER_FAMILIES } from '../lib/api';
import { extractPresentedStatements } from '../utils/presentedStatements';

/**
 * États tels que publiés (back `#517`), lus dans le jeu reconstruit chaque
 * dimanche. 24 h : un rapport annuel arrive une fois par an.
 */
export function useTickerPresentedStatements(symbol) {
  return useQuery({
    queryKey: ['ticker', symbol, 'presented-statements'],
    queryFn: () => fetchTickerData(symbol, TICKER_FAMILIES.PRESENTED_STATEMENTS),
    enabled: !!symbol,
    select: extractPresentedStatements,
    staleTime: 24 * 60 * 60 * 1000,
  });
}
