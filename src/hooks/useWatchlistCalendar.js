import { useQuery } from '@tanstack/react-query';
import { fetchWatchlistCalendar } from '../lib/api';
import { WATCHLIST_KEY } from './useWatchlist';

// Sous le préfixe `WATCHLIST_KEY` : un ajout ou un retrait de favori invalide
// `['portfolio', 'watchlist']`, et React Query invalide aussi les clés qui en
// descendent. Le panneau se relit donc après chaque changement de la liste,
// sans une ligne de plus dans les mutations.
export const WATCHLIST_CALENDAR_KEY = [...WATCHLIST_KEY, 'calendar'];

/**
 * Le panneau calendrier. **Clé distincte, requête distincte, et lancée à la
 * demande** (`enabled`).
 *
 * Le back en fait un panneau et non une colonne, parce que c'est l'appel le
 * plus lent de la famille (1,6-1,9 s à froid) et que le tableau ne doit
 * jamais l'attendre. Côté front, le panneau est replié par défaut et ne lance
 * la requête qu'à l'ouverture : quelqu'un qui ouvre la watchlist pour ses prix
 * ne paie pas deux routes par titre.
 *
 * ## `staleTime` d'une HEURE
 *
 * Les deux routes délèguent à des caches back de 1 h (Finnhub) et 24 h (FMP,
 * yfinance). La plus courte décide du moment où un passage `estimated` →
 * `confirmed` devient visible : redemander plus souvent relirait la même
 * réponse, attendre plus longtemps masquerait ce passage.
 */
export function useWatchlistCalendar({ enabled = true } = {}) {
  return useQuery({
    queryKey: WATCHLIST_CALENDAR_KEY,
    queryFn: fetchWatchlistCalendar,
    enabled,
    staleTime: 60 * 60 * 1000,
    // Une seule relance : un panneau complémentaire, dont l'échec se dit en
    // une phrase sans toucher au tableau.
    retry: 1,
  });
}
