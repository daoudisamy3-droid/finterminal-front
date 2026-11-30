import { useQuery } from '@tanstack/react-query';
import { fetchIsinTicker } from '../lib/api';

// Sous `['portfolio']` : une saisie invalide la clé, et le ticker qu'elle vient
// d'inscrire se relit.
export function useIsinTicker(code) {
  return useQuery({
    queryKey: ['portfolio', 'isin', code],
    queryFn: () => fetchIsinTicker(code),
    enabled: !!code,
    staleTime: 60_000,
  });
}
