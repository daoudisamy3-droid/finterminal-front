import { useQuery } from '@tanstack/react-query';
import { fetchTickerVolatilityCones } from '../lib/api';
import { volatilityConesView } from '../utils/volatilityCones';

/**
 * Cônes de volatilité réalisée — `/ticker/{s}/volatility-cones`.
 *
 * Même cadence que la carte GARCH voisine, et pour la même raison : le payload
 * est fonction de (`as_of`, historique complet), le back porte `as_of` dans sa
 * clé de cache, donc l'invalidation vient de la CLÉ et pas du TTL. Rafraîchir
 * plus vite qu'une séance rendrait rigoureusement le même objet — sur AAPL,
 * 11 549 séances dont la dernière est close.
 *
 * `retry` par défaut : les deux 404 (aucune fenêtre servable, symbole inconnu)
 * arrivent en VALEUR, donc sans réessai ; un 503 de la source de prix en mérite
 * un.
 */
export function useTickerVolatilityCones(symbol) {
  return useQuery({
    queryKey: ['ticker', symbol, 'volatility-cones'],
    queryFn: () => fetchTickerVolatilityCones(symbol),
    enabled: !!symbol,
    select: volatilityConesView,
    staleTime: 60 * 60 * 1000,
  });
}
