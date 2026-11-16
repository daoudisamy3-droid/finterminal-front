import { useQuery } from '@tanstack/react-query';
import { fetchWatchlistFilings } from '../lib/api';
import { WATCHLIST_KEY } from './useWatchlist';

// Sous `WATCHLIST_KEY` : un ajout ou un retrait de favori invalide le panneau.
export const WATCHLIST_FILINGS_KEY = [...WATCHLIST_KEY, 'filings'];

/**
 * Les nouveaux dépôts SEC des titres suivis. Requête distincte, lancée à
 * l'ouverture du panneau seulement (un index SEC par titre côté back).
 *
 * `staleTime` de 15 minutes : c'est le cache de l'index côté back
 * (`freshness.index_cache_seconds` = 900). Redemander plus souvent relirait la
 * même réponse ; attendre plus longtemps ajouterait un retard que la SEC, elle,
 * n'a pas.
 */
export function useWatchlistFilings({ enabled = true } = {}) {
  return useQuery({
    queryKey: WATCHLIST_FILINGS_KEY,
    queryFn: fetchWatchlistFilings,
    enabled,
    staleTime: 15 * 60 * 1000,
    retry: 1,
  });
}
