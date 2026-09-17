import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { fetchTickerData, TICKER_FAMILIES } from '../lib/api';
import { revisionsView } from '../utils/analysts';

/**
 * Historique de NOS captures quotidiennes du consensus (`/estimate-revisions`).
 *
 * Le back lit sa propre base, sans cache Redis : la capture du jour est écrite
 * à 22:00 UTC et doit apparaître dès qu'elle existe. Une heure de `staleTime`
 * suffit — la donnée change une fois par jour.
 *
 * `days` part tel quel (défaut back 30). ~390 octets par point : un titre FMP
 * à 10 exercices pèse ~40 Ko sur 30 jours, ~140 Ko sur un an.
 *
 * Aucune erreur à traduire : 200 dans tous les cas, `unavailable_reason` dans
 * le payload, rangé en états par `revisionsView` (qui lit le jour courant pour
 * choisir la période affichée par défaut).
 */
export function useTickerEstimateRevisions(symbol, days) {
  return useQuery({
    queryKey: ['ticker', symbol, 'estimate-revisions', days],
    queryFn: () =>
      fetchTickerData(symbol, TICKER_FAMILIES.ESTIMATE_REVISIONS, { days }),
    enabled: !!symbol && !!days,
    select: (response) => revisionsView(response),
    placeholderData: keepPreviousData,
    staleTime: 60 * 60 * 1000,
  });
}
