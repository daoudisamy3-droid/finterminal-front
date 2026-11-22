import { useQuery } from '@tanstack/react-query';
import { fetchPortfolioMacroContext } from '../lib/api';

// `enabled` (F2-f) : Portefeuille › Risque monte la carte au défilement. Même
// clé que Marchés › Indices et Matières : une seule requête partagée.
export function usePortfolioMacroContext(enabled = true) {
  return useQuery({
    queryKey: ['portfolio', 'macro-context'],
    queryFn: fetchPortfolioMacroContext,
    staleTime: 5 * 60 * 1000,
    enabled,
  });
}
