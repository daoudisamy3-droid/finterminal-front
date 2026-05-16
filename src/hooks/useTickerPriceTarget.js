import { useQuery } from '@tanstack/react-query';
import { fetchTickerData } from '../lib/api';

export function useTickerPriceTarget(symbol) {
  return useQuery({
    queryKey: ['ticker', symbol, 'price-target'],
    queryFn: () => fetchTickerData(symbol, 'price-target'),
    enabled: !!symbol,
    select: (response) => {
      if (!response || !response.data) return null;
      const d = response.data;

      if (Array.isArray(d) && d.length > 0) {
        const t = d[0];
        return {
          priceTargetAvg: t.targetConsensus,
          priceTargetHigh: t.targetHigh,
          priceTargetLow: t.targetLow,
          priceTargetMedian: t.targetMedian,
          analystCount: null,
        };
      }

      if (typeof d === 'object') {
        return {
          priceTargetAvg: d.targetMeanPrice,
          priceTargetHigh: d.targetHighPrice,
          priceTargetLow: d.targetLowPrice,
          priceTargetMedian: null,
          analystCount: d.numberOfAnalystOpinions,
        };
      }

      return null;
    },
    staleTime: 24 * 60 * 60 * 1000,
  });
}
