import { useQuery } from '@tanstack/react-query';
import { fetchPortfolioSizing } from '../lib/api';

/**
 * Taille selon la volatilité. La clé porte les paramètres SOUMIS (le montant
 * validé au clic), jamais la saisie en cours : chaque appel relit le bloc
 * risque côté back.
 *
 * `staleTime` 10 min : les σ et les clôtures sont ceux de l'`as_of` du bloc
 * risque, qui ne bouge qu'à la séance suivante.
 */
export function usePortfolioSizing(params, { enabled = true } = {}) {
  return useQuery({
    queryKey: ['portfolio', 'sizing', params],
    queryFn: () => fetchPortfolioSizing(params),
    enabled,
    staleTime: 10 * 60 * 1000,
    retry: 1,
  });
}
