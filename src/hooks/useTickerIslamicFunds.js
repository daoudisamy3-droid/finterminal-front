import { useQuery } from '@tanstack/react-query';
import { fetchTickerData, TICKER_FAMILIES } from '../lib/api';

// Les N-PORT sont trimestriels et le back garde son résultat réduit un jour :
// redemander plus tôt rendrait le même objet. Aucun `out_of_coverage` ici
// (toujours 200 pour un symbole) ; le 503 (SEC muette) remonte en erreur.
export function useTickerIslamicFunds(symbol) {
  return useQuery({
    queryKey: ['ticker', symbol, 'islamic-funds'],
    queryFn: () => fetchTickerData(symbol, TICKER_FAMILIES.ISLAMIC_FUNDS),
    enabled: !!symbol,
    staleTime: 24 * 60 * 60 * 1000,
  });
}
