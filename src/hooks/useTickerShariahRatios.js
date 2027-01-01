import { useQuery } from '@tanstack/react-query';
import { fetchTickerData, TICKER_FAMILIES } from '../lib/api';

// Ratios MSCI et S&P (F191) : dernier exercice annuel et clôtures mensuelles
// jusqu'au dernier mois clos — rien ne bouge dans la journée. Un 404 (symbole
// inconnu) n'est pas retenté ; un 503 (Yahoo muet) l'est une fois.
export function useTickerShariahRatios(symbol) {
  return useQuery({
    queryKey: ['ticker', symbol, 'shariah-ratios'],
    queryFn: () => fetchTickerData(symbol, TICKER_FAMILIES.SHARIAH_RATIOS),
    enabled: !!symbol,
    staleTime: 6 * 60 * 60 * 1000,
    retry: (count, error) => error?.response?.status !== 404 && count < 1,
  });
}
