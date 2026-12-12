import { useQuery } from '@tanstack/react-query';
import { fetchMorningNote } from '../lib/api';

// Aucun nouvel essai : la route compose six panneaux, un refus coûte jusqu'à une
// minute et un bloc muet est déjà nommé dans la réponse.
export function useMorningNote() {
  return useQuery({
    queryKey: ['morning-note'],
    queryFn: fetchMorningNote,
    staleTime: 15 * 60 * 1000,
    retry: false,
  });
}
