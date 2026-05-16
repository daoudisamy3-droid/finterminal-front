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
