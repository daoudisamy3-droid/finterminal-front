import { useQuery } from '@tanstack/react-query';
import { fetchAgenda } from '../lib/api';

// Aucun nouvel essai : la route compose six calendriers et un calendrier muet
// est déjà nommé dans la réponse.
export function useAgenda() {
  return useQuery({
    queryKey: ['agenda'],
    queryFn: fetchAgenda,
    staleTime: 15 * 60 * 1000,
    retry: false,
  });
}
