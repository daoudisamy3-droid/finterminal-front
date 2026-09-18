import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { fetchTickerData, TICKER_FAMILIES } from '../lib/api';
import { valuationBandsView } from '../utils/valuation';

/**
 * Bandes historiques de multiples (`/valuation-bands?years=`).
 *
 * `years` borne l'HISTORIQUE affiché et jamais la distribution : le back
 * calcule les quartiles et le percentile courant sur l'histoire complète et
 * coupe à la sortie. Un percentile qui changerait de sens avec un paramètre
 * d'affichage serait le pire des deux mondes.
 *
 * `staleTime` de 3 h, sous les 24 h du back. Le payload porte un COURS de
 * clôture et un « percentile courant » : gardé une journée, il répondrait à la
 * question de la veille.
 */
export function useTickerValuationBands(symbol, years, enabled = true) {
  return useQuery({
    queryKey: ['ticker', symbol, 'valuation-bands', years],
    queryFn: () => fetchTickerData(symbol, TICKER_FAMILIES.VALUATION_BANDS, { years }),
    enabled: !!symbol && !!years && enabled,
    select: valuationBandsView,
    placeholderData: keepPreviousData,
    staleTime: 3 * 60 * 60 * 1000,
  });
}
