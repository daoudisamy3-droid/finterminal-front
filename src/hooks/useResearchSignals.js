/**
 * Catalogue des signaux de la littérature. `staleTime` 24 h : le jeu est
 * republié une fois l'an et le back le garde plusieurs jours.
 */
import { keepPreviousData, useQuery } from '@tanstack/react-query';

import { fetchResearchSignal, fetchResearchSignals } from '../lib/api';

const ONE_DAY = 24 * 60 * 60 * 1000;

export function useResearchSignals(params) {
  return useQuery({
    queryKey: ['research', 'signals', params],
    queryFn: () => fetchResearchSignals(params),
    placeholderData: keepPreviousData,
    staleTime: ONE_DAY,
  });
}

/** La fiche ne se lit qu'au clic (ou quand l'adresse nomme un signal). */
export function useResearchSignal(acronym) {
  return useQuery({
    queryKey: ['research', 'signal', acronym],
    queryFn: () => fetchResearchSignal(acronym),
    enabled: !!acronym,
    staleTime: ONE_DAY,
  });
}
