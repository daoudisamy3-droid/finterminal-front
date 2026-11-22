import { useQuery } from '@tanstack/react-query';
import { fetchDividendsCalendar } from '../lib/api';

/**
 * Dividendes à venir des lignes ouvertes. `staleTime` 1 h : une date annoncée
 * ne bouge pas à la minute, et chaque appel relit la source titre par titre
 * côté back (un appel par cotation).
 */
export function useDividendsCalendar({ enabled = true } = {}) {
  return useQuery({
    queryKey: ['portfolio', 'dividends', 'calendar'],
    queryFn: fetchDividendsCalendar,
    enabled,
    staleTime: 60 * 60 * 1000,
  });
}
