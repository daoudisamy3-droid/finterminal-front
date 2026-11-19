import { useQuery } from '@tanstack/react-query';
import { fetchMarketsSessions } from '../lib/api';

/**
 * Séances des cinq places servies (F13).
 *
 * Relue chaque minute tant que l'onglet est ouvert : la route ne coûte aucun
 * appel sortant au back (calcul local sur `exchange_calendars`, sans cache), et
 * l'état d'une place change à la minute (ouverture, pause, clôture). Les heures
 * affichées sont celles de la réponse, jamais avancées par le front.
 */
export function useMarketsSessions({ enabled = true } = {}) {
  return useQuery({
    queryKey: ['markets', 'sessions'],
    queryFn: fetchMarketsSessions,
    enabled,
    staleTime: 60 * 1000,
    refetchInterval: 60 * 1000,
    retry: 1,
  });
}
