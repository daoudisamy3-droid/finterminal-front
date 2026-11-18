import { useQuery } from '@tanstack/react-query';
import { fetchTickerData } from '../lib/api';
import { extractOHLCV } from '../utils/tickerData';

export function useTickerOHLCV(symbol) {
  return useQuery({
    queryKey: ['ticker', symbol, 'ohlcv'],
    queryFn: () => fetchTickerData(symbol, 'ohlcv'),
    enabled: !!symbol,
    select: extractOHLCV,
    staleTime: 24 * 60 * 60 * 1000,
  });
}

// Même clé, même requête : l'enveloppe brute, pour les blocs que
// `extractOHLCV` ne garde pas (`partial_candles`, `adjustment_rule`). Aucun
// appel de plus — TanStack partage la réponse entre les deux `select`.
export function useTickerOHLCVEnvelope(symbol) {
  return useQuery({
    queryKey: ['ticker', symbol, 'ohlcv'],
    queryFn: () => fetchTickerData(symbol, 'ohlcv'),
    enabled: !!symbol,
    staleTime: 24 * 60 * 60 * 1000,
  });
}
