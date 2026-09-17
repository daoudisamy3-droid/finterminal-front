import { useQuery } from '@tanstack/react-query';
import { fetchTickerAnalystEstimates } from '../lib/api';
import { extractAnalystEstimatesV2 } from '../utils/tickerData';

// `/analyst-estimates` sert des prévisions de chiffres, FMP puis yfinance
// (back `feat/analysts-yfinance`) ; la source qui a répondu est gardée par le
// normalizer.
//
// `retry: false` : les deux réponses qui signifient « pas d'estimations à
// montrer » — 404 `data_unavailable` et 503 — ne changent pas d'un appel à
// l'autre dans la seconde. Les retenter retarde l'affichage sans changer le
// résultat ; le `staleTime` décide du prochain essai.
//
// `fetchTickerAnalystEstimates` les a déjà traduites en valeur
// (`{unavailable, degraded}`), donc l'absence arrive ici comme une donnée et
// non comme une erreur — l'onglet n'a pas de bandeau d'incident à peindre.
export function useTickerAnalystEstimates(symbol) {
  return useQuery({
    queryKey: ['ticker', symbol, 'analyst-estimates'],
    queryFn: () => fetchTickerAnalystEstimates(symbol),
    enabled: !!symbol,
    select: extractAnalystEstimatesV2,
    retry: false,
    staleTime: 24 * 60 * 60 * 1000,
  });
}
