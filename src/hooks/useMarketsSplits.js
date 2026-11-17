import { useQuery } from '@tanstack/react-query';
import { fetchMarketsSplitsCalendar } from '../lib/api';

/**
 * Splits et regroupements à venir. Une requête par fenêtre choisie.
 *
 * `staleTime` d'une heure, par prudence : la source est un calendrier qui
 * bouge au rythme des annonces, pas à la séance, et le back cache lui-même la
 * lecture. Redemander plus souvent relirait la même réponse.
 */
export function useMarketsSplits(days, { enabled = true } = {}) {
  return useQuery({
    queryKey: ['markets', 'splits-calendar', days],
    queryFn: () => fetchMarketsSplitsCalendar(days),
    enabled: enabled && !!days,
    staleTime: 60 * 60 * 1000,
    retry: 1,
  });
}
