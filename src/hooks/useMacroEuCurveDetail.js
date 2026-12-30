import { useQuery } from '@tanstack/react-query';
import { fetchMacroEuCurveDetail } from '../lib/api';

/**
 * Une maturité de la courbe zone euro en détail (F186) : ne part qu'au clic
 * (variante ET clé non nulles). La variante fait partie de la clé de requête :
 * 10 ans AAA et 10 ans toutes notations sont deux réponses, jamais l'une pour
 * l'autre.
 */
export function useMacroEuCurveDetail(variant, key) {
  return useQuery({
    queryKey: ['macro', 'eu-curve-detail', variant, key],
    queryFn: () => fetchMacroEuCurveDetail(variant, key),
    enabled: !!variant && !!key,
    staleTime: 6 * 60 * 60 * 1000,
    retry: 1,
  });
}
