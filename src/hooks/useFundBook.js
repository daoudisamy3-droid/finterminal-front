import { useQuery } from '@tanstack/react-query';
import { fetchFundBook, fetchFundProposals, fetchFundScorecard } from '../lib/api';

/**
 * Livre fictif et tableau de bord de l'équipe du fonds.
 *
 * Deux hooks, pas un : le tableau de bord relit en plus la série de la
 * référence chez la source de cours, donc il peut être lent ou muet sans que
 * le livre le soit. Un seul hook ferait tomber le livre avec lui.
 *
 * `staleTime` de 30 min : le livre ne bouge qu'une fois par soir (job
 * `fund_valuation`, 23:30 UTC) ou quand une proposition est inscrite à la main.
 * Le back ne cache pas ces routes ; redemander plus souvent relirait la même
 * base pour rien.
 */
export function useFundBook() {
  return useQuery({
    queryKey: ['fund', 'book'],
    queryFn: fetchFundBook,
    staleTime: 30 * 60 * 1000,
  });
}

/** Le journal ne relit que la base : son propre hook, pour qu'un tableau de bord lent ne le retienne pas. */
export function useFundProposals() {
  return useQuery({
    queryKey: ['fund', 'proposals'],
    queryFn: fetchFundProposals,
    staleTime: 30 * 60 * 1000,
  });
}

export function useFundScorecard() {
  return useQuery({
    queryKey: ['fund', 'scorecard'],
    queryFn: fetchFundScorecard,
    staleTime: 30 * 60 * 1000,
  });
}
