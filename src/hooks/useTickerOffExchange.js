import { useQuery } from '@tanstack/react-query';
import { fetchTickerData, TICKER_FAMILIES } from '../lib/api';

// FINRA publie une fois par semaine et le back garde sa lecture 24 h
// (`off_exchange`, 86 400 s) : redemander plus tôt rendrait le même objet.
// Sans paramètre : 18 semaines, totaux seuls — le défaut du back. Le refus
// hors US (404 `out_of_coverage`) est déjà traduit en valeur par
// `fetchTickerData`.
export function useTickerOffExchange(symbol, enabled = true) {
  return useQuery({
    queryKey: ['ticker', symbol, 'off-exchange'],
    queryFn: () => fetchTickerData(symbol, TICKER_FAMILIES.OFF_EXCHANGE),
    enabled: !!symbol && enabled,
    staleTime: 24 * 60 * 60 * 1000,
  });
}
