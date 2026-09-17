import { useQuery } from '@tanstack/react-query';
import { fetchTickerData, TICKER_FAMILIES } from '../lib/api';
import { riskMetricsView } from '../utils/riskMetrics';

/**
 * Drawdown, VaR, bêta et rendements glissants d'un titre (`/risk-metrics`).
 *
 * Le back cache le payload sur une clé qui porte la dernière séance close
 * (TTL 7 j) : rien ne bouge avant la séance suivante. `staleTime` d'une heure,
 * comme `/volatility`, qui obéit à la même règle.
 */
export function useTickerRiskMetrics(symbol) {
  return useQuery({
    queryKey: ['ticker', symbol, 'risk-metrics'],
    queryFn: () => fetchTickerData(symbol, TICKER_FAMILIES.RISK_METRICS),
    enabled: !!symbol,
    select: riskMetricsView,
    staleTime: 60 * 60 * 1000,
  });
}
