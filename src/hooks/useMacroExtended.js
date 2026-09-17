/**
 * Hooks de la macro étendue.
 *
 * TOUS PORTENT UN `enabled`, ET C'EST LA MOITIÉ DU CHANTIER. Sans lui, monter
 * la page émettrait douze requêtes d'un coup, dont sept groupes étendus : 63
 * appels FRED et 28,7 s d'attente de limiteur mesurés côté back, contre un
 * abandon du front à 20 s. La page passe `enabled` à `true` quand la section
 * entre dans la fenêtre (`LazySection`), et la requête part à ce moment-là.
 *
 * `staleTime` de 6 h : c'est le TTL de la série la plus rapide côté back
 * (`macro`, quotidienne). Le remonter n'apporterait rien — le back rendrait
 * la même entrée cachée ; le descendre ferait repayer les appels FRED.
 *
 * `gcTime` à 6 h aussi : une section quittée par défilement puis revue ne doit
 * pas relancer sa requête, or le défaut de TanStack Query est de 5 minutes.
 */

import { useQuery } from '@tanstack/react-query';

import {
  fetchCftcPositioning,
  fetchMacroCalendar,
  fetchMacroCurve,
  fetchMacroExtendedGroup,
  fetchMacroNetLiquidity,
} from '../lib/api';

const SIX_HOURS = 6 * 60 * 60 * 1000;

/** Un seul groupe. Le pluriel n'est pas exprimable, cf. `lib/api.js`. */
export function useMacroExtendedGroup(group, { enabled = true } = {}) {
  return useQuery({
    queryKey: ['macro', 'extended', group],
    queryFn: () => fetchMacroExtendedGroup(group),
    enabled: Boolean(group) && enabled,
    staleTime: SIX_HOURS,
    gcTime: SIX_HOURS,
  });
}

export function useMacroCurve(date, { enabled = true } = {}) {
  return useQuery({
    queryKey: ['macro', 'curve', date ?? 'latest'],
    queryFn: () => fetchMacroCurve(date),
    enabled,
    staleTime: SIX_HOURS,
    gcTime: SIX_HOURS,
  });
}

// La série longue n'est demandée que si le lecteur l'ouvre : trois appels FRED
// pour un graphique que la section ne montre pas d'emblée.
export function useMacroNetLiquidity(observationStart, { enabled = false } = {}) {
  return useQuery({
    queryKey: ['macro', 'net-liquidity', observationStart ?? 'default'],
    queryFn: () => fetchMacroNetLiquidity(observationStart),
    enabled,
    staleTime: SIX_HOURS,
    gcTime: SIX_HOURS,
  });
}

// Le calendrier bouge une fois par jour ouvré ; le back le cache 12 h.
export function useMacroCalendar(days = 30, { enabled = true } = {}) {
  return useQuery({
    queryKey: ['macro', 'calendar', days],
    queryFn: () => fetchMacroCalendar(days),
    enabled,
    staleTime: SIX_HOURS,
    gcTime: SIX_HOURS,
  });
}

// Le COT paraît le vendredi et le back le cache 6 h — même raisonnement que le
// short interest : un TTL calé sur la fréquence de publication servirait la
// position de la semaine passée le jour de la nouvelle.
export function useCftcPositioning(contracts, { enabled = true } = {}) {
  return useQuery({
    queryKey: ['macro', 'cftc', contracts ?? 'all'],
    queryFn: () => fetchCftcPositioning(contracts),
    enabled,
    staleTime: SIX_HOURS,
    gcTime: SIX_HOURS,
  });
}
