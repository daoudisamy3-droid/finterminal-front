/**
 * Hooks des documents du FOMC (`/macro/fomc/meetings`, back `#391`).
 *
 * La liste : `staleTime` 15 min, le cache du FLUX côté back (témoin d'un
 * communiqué du jour de décision) ; la page du calendrier, elle, est cachée
 * 3 h — relire plus vite rendrait le même objet. Les documents d'une réunion
 * ne se lisent qu'à la demande (`meetingDate` choisi), jamais au chargement.
 */

import { useQuery } from '@tanstack/react-query';

import { fetchFomcDocuments, fetchFomcMeetings } from '../lib/api';

const MINUTE = 60 * 1000;

export function useFomcMeetings() {
  return useQuery({
    queryKey: ['macro', 'fomc', 'meetings'],
    queryFn: fetchFomcMeetings,
    staleTime: 15 * MINUTE,
    gcTime: 60 * MINUTE,
  });
}

export function useFomcDocuments(meetingDate) {
  return useQuery({
    queryKey: ['macro', 'fomc', 'documents', meetingDate],
    queryFn: () => fetchFomcDocuments(meetingDate),
    enabled: !!meetingDate,
    staleTime: 15 * MINUTE,
    gcTime: 60 * MINUTE,
  });
}
