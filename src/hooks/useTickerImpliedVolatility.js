import { useQuery } from '@tanstack/react-query';
import { fetchTickerImpliedVolatility } from '../lib/api';
import { impliedVolatilityView } from '../utils/impliedVolatility';

/**
 * Volatilité implicite et chaîne d'options — `/ticker/{s}/implied-volatility`.
 *
 * **`staleTime` COURT, et c'est le contraire des deux autres familles de risque
 * de cet onglet.** Le GARCH et `/risk-metrics` ne bougent qu'à la séance close
 * suivante, donc une heure de fraîcheur y rend le même objet. Une chaîne
 * d'options bouge EN SÉANCE : le back lui-même ne met aucune date de séance
 * dans sa clé de cache et laisse le TTL invalider, à l'inverse de
 * `/portfolio/risk`. Demander plus lentement afficherait un prix d'options plus
 * vieux que ce que le back a sous la main.
 *
 * `retry` par défaut (`1`, cf. `lib/queryClient.js`) : le 404 du symbole
 * inconnu arrive en VALEUR et ne provoque donc aucun réessai, et le 503 d'une
 * source d'options injoignable en mérite un.
 */
export function useTickerImpliedVolatility(symbol) {
  return useQuery({
    queryKey: ['ticker', symbol, 'implied-volatility'],
    queryFn: () => fetchTickerImpliedVolatility(symbol),
    enabled: !!symbol,
    select: impliedVolatilityView,
    staleTime: 5 * 60 * 1000,
  });
}
