import { useQuery } from '@tanstack/react-query';
import { fetchOrderTicket } from '../lib/api';

/**
 * Fiche d'ordre. La clé porte les paramètres SOUMIS, pas la saisie en cours :
 * la requête ne part qu'au clic, jamais à chaque frappe (une lettre du symbole
 * relirait deux ans de cours côté back).
 *
 * `staleTime` 5 min : la fiche relit les transactions et, avec un symbole, la
 * série du jour ; rien de plus lent n'y est caché.
 */
export function useOrderTicket(params, { enabled = true } = {}) {
  return useQuery({
    queryKey: ['portfolio', 'order-ticket', params],
    queryFn: () => fetchOrderTicket(params),
    enabled,
    staleTime: 5 * 60 * 1000,
    retry: 1,
  });
}
