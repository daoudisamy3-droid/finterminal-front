import { useQuery } from '@tanstack/react-query';
import { fetchTickerData, TICKER_FAMILIES } from '../lib/api';
import { extractShortInterest } from '../utils/tickerData';

export function useTickerShortInterest(symbol) {
  return useQuery({
    queryKey: ['ticker', symbol, 'short-interest'],
    // Pas de `?years=2` : c'est déjà le défaut du back, et la réponse est
    // identique octet pour octet (vérifié en prod). Le fetcher générique
    // reste donc utilisable tel quel.
    queryFn: () => fetchTickerData(symbol, TICKER_FAMILIES.SHORT_INTEREST),
    enabled: !!symbol,
    select: extractShortInterest,
    // La donnée change 24 fois par an à dates connues, et le back la cache
    // 24 h. Aligner les deux évite de repayer un aller-retour pour une
    // réponse que le back servira depuis son propre cache.
    staleTime: 24 * 60 * 60 * 1000,
  });
}
