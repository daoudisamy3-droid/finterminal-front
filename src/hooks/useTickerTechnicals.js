import { useQuery } from '@tanstack/react-query';
import { fetchTickerData, TICKER_FAMILIES } from '../lib/api';
import { TECHNICALS_SESSIONS } from '../utils/technicals';

// Un seul appel pour le graphique ET le bloc « Stats techniques » : la même
// clé, donc une requête. Séries demandées sur 504 séances (borne de la route ;
// 45 à 55 Ko mesurés en JSON compact sur RIO, AIXA.DE, RIO.L, TTAN le
// 2026-11-17) : 1M, 3M et 1A y tiennent en entier. Les valeurs portent la
// dernière séance complète ; 1 h suffit, la clôture ne bouge qu'une fois par
// jour et la séance en cours est exclue par le back.
export function useTickerTechnicals(symbol) {
  return useQuery({
    queryKey: ['ticker', symbol, 'technicals', TECHNICALS_SESSIONS],
    queryFn: () =>
      fetchTickerData(symbol, TICKER_FAMILIES.TECHNICALS, {
        series: true,
        sessions: TECHNICALS_SESSIONS,
      }),
    enabled: !!symbol,
    staleTime: 60 * 60 * 1000,
  });
}
