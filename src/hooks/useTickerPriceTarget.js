import { useQuery } from '@tanstack/react-query';
import { fetchTickerData } from '../lib/api';

// Une seule branche. Le back sert le contrat FMP quelle que soit la source
// (PR back #37) : `[{symbol, targetHigh, targetLow, targetConsensus,
// targetMedian}]`, plus `numberOfAnalystOpinions` en clé additive quand
// yfinance répond.
//
// Avant, ce hook reniflait la source pour deviner ce qu'il tenait :
//
//   if (Array.isArray(d))   -> schéma FMP   {targetConsensus, targetHigh…}
//   else if (typeof object) -> schéma yfinance {targetMeanPrice, targetHighPrice…}
//
// C'était la conséquence visible d'un normalizer manquant côté back : la
// connaissance du format de chaque source avait fui jusqu'ici. Elle est
// retournée d'où elle vient.
//
// `targetMedian` est `null` quand yfinance répond — il ne publie pas de
// médiane, et le back n'y recopie pas la moyenne. `null` traverse jusqu'à
// `formatNumber`, qui rend « — ». Même chose pour `numberOfAnalystOpinions`,
// absent côté FMP.
export function useTickerPriceTarget(symbol) {
  return useQuery({
    queryKey: ['ticker', symbol, 'price-target'],
    queryFn: () => fetchTickerData(symbol, 'price-target'),
    enabled: !!symbol,
    select: (response) => {
      const rows = response?.data;
      if (!Array.isArray(rows) || rows.length === 0) return null;

      const row = rows[0];
      return {
        priceTargetAvg: row.targetConsensus ?? null,
        priceTargetHigh: row.targetHigh ?? null,
        priceTargetLow: row.targetLow ?? null,
        priceTargetMedian: row.targetMedian ?? null,
        analystCount: row.numberOfAnalystOpinions ?? null,
        source: response.source ?? null,
      };
    },
    staleTime: 24 * 60 * 60 * 1000,
  });
}
