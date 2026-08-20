import { useQuery } from '@tanstack/react-query';
import { fetchTickerAnalystEstimates } from '../lib/api';
import { extractAnalystEstimatesV2 } from '../utils/tickerData';

// `/analyst-estimates` ne sert plus que des prévisions FMP (back #38).
//
// `retry: false` : les deux réponses qui signifient « pas d'estimations pour
// ce titre » — 404 `data_unavailable` et 503 — sont stables. Les retenter
// trois fois retarde l'affichage sans jamais changer le résultat. Mesuré en
// prod : EOG et RIO tombent dans ce cas à chaque appel.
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
