import { useQuery } from '@tanstack/react-query';
import { fetchTickerData } from '../lib/api';
import { extractNextEarningsFromSurprises } from '../utils/tickerData';

// F36 : l'historique des résultats n'est lu que si le calendrier a répondu sans
// date à venir (ou n'a pas répondu). Même clé que `useTickerEarningsSurprises`,
// donc un seul appel.
export function useEarningsFallback(symbol, calendar) {
  const needed = calendar.isError || (calendar.isSuccess && !calendar.data);
  const surprises = useQuery({
    queryKey: ['ticker', symbol, 'earnings-surprises'],
    queryFn: () => fetchTickerData(symbol, 'earnings-surprises'),
    enabled: !!symbol && needed,
    select: extractNextEarningsFromSurprises,
    staleTime: 24 * 60 * 60 * 1000,
    retry: 1,
  });

  const data = calendar.data ?? (needed ? surprises.data ?? null : null);
  return {
    data,
    isLoading: calendar.isLoading || (needed && surprises.isLoading),
    // Aucune date ET une des deux lectures en échec : « non lue », pas « aucune ».
    isError: !data && (calendar.isError || (needed && surprises.isError)),
  };
}
