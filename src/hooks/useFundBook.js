import { useQuery } from '@tanstack/react-query';
import {
  fetchFundAttribution,
  fetchFundBook,
  fetchFundCommittee,
  fetchFundCommitteeRanking,
  fetchFundCommitteeScores,
  fetchFundProposals,
  fetchFundScorecard,
} from '../lib/api';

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

/**
 * Le comité noté : trois hooks pour trois routes. `/committee` relit la série
 * de cours des affirmations non figées, donc peut être lent ou muet ; les taux
 * et le classement ne lisent que la base. Un seul hook les ferait tomber ensemble.
 * Les verdicts ne se figent qu'une fois par soir : 30 min, comme le livre.
 */
export function useFundCommittee() {
  return useQuery({
    queryKey: ['fund', 'committee'],
    queryFn: fetchFundCommittee,
    staleTime: 30 * 60 * 1000,
  });
}

export function useFundCommitteeScores() {
  return useQuery({
    queryKey: ['fund', 'committee', 'scores'],
    queryFn: fetchFundCommitteeScores,
    staleTime: 30 * 60 * 1000,
  });
}

export function useFundCommitteeRanking() {
  return useQuery({
    queryKey: ['fund', 'committee', 'ranking'],
    queryFn: fetchFundCommitteeRanking,
    staleTime: 30 * 60 * 1000,
  });
}

/**
 * La décomposition prix / change (F172). Son propre hook : elle ne relit que
 * la base, et une panne du tableau de bord (qui relit la référence) ne doit
 * pas la faire tomber. Elle ne bouge qu'avec le job du soir : 30 min.
 */
export function useFundAttribution() {
  return useQuery({
    queryKey: ['fund', 'attribution'],
    queryFn: fetchFundAttribution,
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
