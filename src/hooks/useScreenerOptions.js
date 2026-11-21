import { useQuery } from '@tanstack/react-query';
import { fetchScreenerOptions } from '../lib/api';

// `enabled` : faux sur les vues du Screener qui ne lisent pas ces options (F1-f).
export function useScreenerOptions(enabled = true) {
  return useQuery({
    queryKey: ['screener', 'options'],
    queryFn: fetchScreenerOptions,
    enabled,
    staleTime: 24 * 60 * 60 * 1000,
  });
}
