import { useQuery } from '@tanstack/react-query';
import { fetchPortfolioHistoricalStress } from '../lib/api';
import { historicalStressView } from '../utils/portfolioStress';

/**
 * `/portfolio/stress/historical` — l'exposition d'aujourd'hui passée dans
 * trois épisodes datés sur `^GSPC`.
 *
 * Le payload ne bouge qu'à la séance close suivante, ou à la saisie d'une
 * transaction : les poids sont valorisés à la clôture `as_of`, et le back le
 * cache une semaine sur une clé qui porte `as_of` ET l'empreinte des
 * positions. `staleTime` à une heure récupère la mémoire sans jamais servir
 * un découpage plus vieux que la dernière transaction — toute mutation
 * invalide `['portfolio']` entier.
 *
 * Reconstruire ce payload côté back coûte une série `period="max"` par ligne
 * (9 137 séances sur RIO) plus la série de référence (24 811 séances) : c'est
 * la route la plus chère de la page à froid, et c'est pourquoi elle n'est
 * appelée que quand sa section est montée.
 */
export function usePortfolioHistoricalStress() {
  return useQuery({
    queryKey: ['portfolio', 'stress', 'historical'],
    queryFn: fetchPortfolioHistoricalStress,
    staleTime: 60 * 60 * 1000,
    select: historicalStressView,
  });
}
