import { useQuery } from '@tanstack/react-query';
import { fetchMarketsIpoCalendar } from '../lib/api';

/**
 * Calendrier des IPO (Finnhub, 30 jours). `staleTime` d'une HEURE et non des
 * 5 min des autres sous-onglets Marchés : le back cache cette réponse 1 h
 * (`CACHE_TTL["ipo_calendar"]`), et une annonce d'IPO ne bouge pas à la
 * cadence d'un cours. Redemander toutes les 5 minutes relirait le même objet.
 */
export function useMarketsIpoCalendar() {
  return useQuery({
    queryKey: ['markets', 'ipo-calendar'],
    queryFn: fetchMarketsIpoCalendar,
    staleTime: 60 * 60 * 1000,
  });
}
