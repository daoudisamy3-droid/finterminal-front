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

// Bougies de 1 h, 4 h (F2-h), une semaine ou un mois (F95) : même route, `timeframe` et `period` dans la
// clé, corps brut (le bloc `partial_candles` et la règle d'ajustement sont
// lus). Ne part que si une granularité autre que le jour est choisie. 15 min : la clé
// de cache de la série tourne à l'heure pleine côté back, et la dernière barre
// peut être en cours.
export function useTickerOHLCVIntraday(symbol, timeframe, period) {
  return useQuery({
    queryKey: ['ticker', symbol, 'ohlcv', timeframe, period],
    queryFn: () => fetchTickerData(symbol, 'ohlcv', { timeframe, period }),
    enabled: !!symbol && !!timeframe,
    staleTime: 15 * 60 * 1000,
  });
}
