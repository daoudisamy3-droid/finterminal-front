import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { fetchTickerData, TICKER_FAMILIES } from '../lib/api';
import { equityValuationView } from '../utils/equityValuation';

/**
 * DDM et résultat résiduel (`/equity-valuation`, back #342).
 *
 * Les deux paramètres choisis à l'écran sont dans la clé (base de D₀, durée
 * de l'étape 1) ; les autres gardent le défaut SERVI, nommé avec sa source.
 * `staleTime` de 5 min sous les 15 min du back, comme `/dcf` : le corps porte
 * un cours. `enabled` vient de la `LazySection` : rien n'est lu avant que le
 * bloc soit à l'écran.
 */
export function useTickerEquityValuation(symbol, { d0Basis = 'ttm', stageOneYears = 5 } = {}, enabled = true) {
  return useQuery({
    queryKey: ['ticker', symbol, 'equity-valuation', d0Basis, stageOneYears],
    queryFn: () =>
      fetchTickerData(symbol, TICKER_FAMILIES.EQUITY_VALUATION, {
        d0_basis: d0Basis,
        stage_one_years: stageOneYears,
      }),
    enabled: !!symbol && enabled,
    select: equityValuationView,
    placeholderData: keepPreviousData,
    staleTime: 5 * 60 * 1000,
  });
}
