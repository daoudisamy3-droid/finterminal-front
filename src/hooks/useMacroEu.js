import { useQuery } from '@tanstack/react-query';
import { fetchMacroEu } from '../lib/api';

export function useMacroEu() {
  return useQuery({
    queryKey: ['macro', 'eu'],
    queryFn: fetchMacroEu,
    staleTime: 6 * 60 * 60 * 1000,
  });
}
