import { keepPreviousData, useQuery } from '@tanstack/react-query';
import {
  fetchInsiderClusterBuys,
  fetchIndustry,
  fetchMarketValuationHistory,
  fetchSector,
  fetchSectorFundamentals,
  fetchSectors,
  fetchSymbolSearch,
} from '../lib/api';

/**
 * Hooks des six routes de découverte.
 *
 * Les `staleTime` recopient les TTL que le back a choisis, et chacun a sa
 * raison — les copier-coller les rendrait faux au premier chantier suivant :
 *
 *   secteurs et industries   24 h   le coût d'un appel de trop n'est pas un
 *                                   chiffre périmé, c'est un blocage par IP ;
 *                                   les poids bougent de centièmes de point
 *   recherche par nom        7 j    une société change de nom ou de place
 *                                   quelques fois par décennie
 *   valorisation historique  24 h   séries MENSUELLES depuis 1871 ; seule la
 *                                   ligne courante bouge, servie à part
 *   cadres sectoriels        7 j    exactement le TTL du back, qui les
 *                                   partage avec `/relative-valuation`
 *   achats groupés d'initiés 24 h   le jeu SEC est TRIMESTRIEL ; un staleTime
 *                                   court ne le rafraîchirait pas, il ne
 *                                   ferait que repayer la requête Postgres
 */
const DAY = 24 * 60 * 60 * 1000;

export function useInsiderClusterBuys(params, { enabled = true } = {}) {
  return useQuery({
    queryKey: ['discovery', 'insider-cluster', params],
    queryFn: () => fetchInsiderClusterBuys(params),
    enabled,
    staleTime: DAY,
    placeholderData: keepPreviousData,
  });
}

export function useSectors({ enabled = true } = {}) {
  return useQuery({
    queryKey: ['discovery', 'sectors'],
    queryFn: fetchSectors,
    enabled,
    staleTime: DAY,
  });
}

export function useSector(key, { enabled = true } = {}) {
  return useQuery({
    queryKey: ['discovery', 'sector', key],
    queryFn: () => fetchSector(key),
    enabled: enabled && Boolean(key),
    staleTime: DAY,
  });
}

export function useIndustry(key, { enabled = true } = {}) {
  return useQuery({
    queryKey: ['discovery', 'industry', key],
    queryFn: () => fetchIndustry(key),
    enabled: enabled && Boolean(key),
    staleTime: DAY,
  });
}

export function useMarketValuationHistory(startYear, { enabled = true } = {}) {
  return useQuery({
    queryKey: ['discovery', 'valuation-history', startYear ?? 'all'],
    queryFn: () => fetchMarketValuationHistory({ startYear }),
    enabled,
    staleTime: DAY,
  });
}

export function useSymbolSearchByName(term, { enabled = true, limit = 10 } = {}) {
  const cleaned = (term ?? '').trim();
  return useQuery({
    queryKey: ['discovery', 'search', cleaned, limit],
    queryFn: () => fetchSymbolSearch(cleaned, { limit }),
    enabled: enabled && cleaned.length >= 2,
    staleTime: 7 * DAY,
  });
}

export function useSectorFundamentals({ enabled = true, year = null } = {}) {
  return useQuery({
    queryKey: ['discovery', 'sector-fundamentals', year ?? 'default'],
    queryFn: () => fetchSectorFundamentals({ year }),
    enabled,
    staleTime: 7 * DAY,
    // Une seule tentative : cette route peut coûter douze cadres SEC à froid,
    // et une retentative paierait le budget de débit de la SEC une seconde
    // fois pour la même question.
    retry: 0,
  });
}
