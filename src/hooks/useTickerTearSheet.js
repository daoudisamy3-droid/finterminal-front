import { useQuery } from '@tanstack/react-query';
import { fetchTickerData, TICKER_FAMILIES } from '../lib/api';

// La fiche relit huit routes dont chacune garde son propre cache côté back :
// du cours (la minute) aux comptes (le jour). 5 min suit la plus rapide sans
// la relire en continu — le cours vivant reste celui de l'en-tête, et celui de
// la fiche porte son heure. Mesuré au back : 7,5 s au pire à froid, d'où
// `retry: 0` (une relance repaierait les huit lectures pour la même question).
export function useTickerTearSheet(symbol) {
  return useQuery({
    queryKey: ['ticker', symbol, 'tear-sheet'],
    queryFn: () => fetchTickerData(symbol, TICKER_FAMILIES.TEAR_SHEET),
    enabled: !!symbol,
    staleTime: 5 * 60 * 1000,
    retry: 0,
  });
}
