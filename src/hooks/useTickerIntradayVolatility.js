import { useQuery } from '@tanstack/react-query';
import { fetchTickerData, TICKER_FAMILIES } from '../lib/api';

// Le profil se calcule sur cinq mois de barres horaires : une heure de plus ne
// le change pas d'une case. 1 h côté front, comme la série qu'il relit. Le
// refus de couverture (404 `out_of_coverage`) est déjà traduit en valeur par
// `fetchTickerData` ; un 404 nu (titre inconnu) et un 503 restent des erreurs.
export function useTickerIntradayVolatility(symbol, enabled = true) {
  return useQuery({
    queryKey: ['ticker', symbol, 'intraday-volatility'],
    queryFn: () => fetchTickerData(symbol, TICKER_FAMILIES.INTRADAY_VOLATILITY),
    enabled: !!symbol && enabled,
    staleTime: 60 * 60 * 1000,
  });
}
