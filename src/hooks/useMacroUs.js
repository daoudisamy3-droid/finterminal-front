import { useQuery } from '@tanstack/react-query';
import { fetchMacroUs } from '../lib/api';

export function useMacroUs() {
  return useQuery({
    queryKey: ['macro', 'us'],
    queryFn: fetchMacroUs,
    staleTime: 6 * 60 * 60 * 1000,
  });
}
