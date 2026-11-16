import { useQuery } from '@tanstack/react-query';
import { fetchExclusionSources, fetchExclusions, fetchExclusionsCheck } from '../lib/api';

/**
 * Listes d'exclusion publiées : trois hooks pour trois routes, pour qu'une
 * lecture lente ne retienne pas les deux autres.
 *
 * `staleTime` de 6 h : les listes ne bougent qu'au passage HEBDOMADAIRE du job
 * `exclusions` (samedi 04:00 UTC, `cron="0 4 * * 6"` côté back), et la plupart
 * moins souvent encore (AFSC est figée depuis juillet 2025). Redemander plus
 * souvent relirait la même base.
 */
const SIX_HOURS = 6 * 60 * 60 * 1000;

/** Ne part qu'avec au moins un symbole : une saisie vide n'est pas une question. */
export function useExclusionsCheck(symbols) {
  return useQuery({
    queryKey: ['exclusions', 'check', symbols],
    queryFn: () => fetchExclusionsCheck(symbols),
    enabled: symbols.length > 0,
    staleTime: SIX_HOURS,
  });
}

export function useExclusionSources() {
  return useQuery({
    queryKey: ['exclusions', 'sources'],
    queryFn: fetchExclusionSources,
    staleTime: SIX_HOURS,
  });
}

export function useExclusionEntries(source, q) {
  return useQuery({
    queryKey: ['exclusions', 'entries', source ?? null, q ?? null],
    queryFn: () => fetchExclusions({ source, q }),
    staleTime: SIX_HOURS,
  });
}
