import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { searchUniverse } from '../lib/api';

/**
 * Anti-rebond de la saisie, en millisecondes.
 *
 * **300 ms, et le chiffre vient d'une mesure, pas d'une habitude.** La
 * recherche du back est un `ILIKE '%terme%'` sur `name`, qui n'est pas indexé :
 * c'est un parcours séquentiel de 112 611 lignes. Mesuré en production sur
 * cinq passages par requête, avec un témoin sans `q` pour isoler le coût du
 * parcours :
 *
 *     témoin (sans q)   médian 0,347 s
 *     q=AIXA                   0,566 s
 *     q=EOG                    0,606 s
 *     surcoût du ILIKE  : +0,221 s, soit +64 %
 *
 * Sans anti-rebond, taper « AIXTRON » lance SEPT parcours de 112 611 lignes —
 * un par frappe — dont six dont personne ne lira jamais le résultat. À 300 ms,
 * une frappe normale n'en déclenche qu'un, à la pause.
 *
 * Pourquoi pas plus court : 150 ms tombe sous l'intervalle entre deux frappes
 * d'une saisie courante et ne filtrerait presque rien. Pourquoi pas plus long :
 * au-delà de ~400 ms la liste paraît en retard sur ce qu'on a tapé, et à 0,57 s
 * de latence serveur le total dépasserait la seconde.
 */
export const SEARCH_DEBOUNCE_MS = 300;

// En deçà, une recherche rend des centaines de lignes sans rien apprendre :
// une seule lettre matche un dixième de l'univers.
export const SEARCH_MIN_LENGTH = 2;

/**
 * Terme retardé : ne change qu'après `delay` sans nouvelle frappe.
 *
 * Le `clearTimeout` du nettoyage est ce qui fait l'anti-rebond — sans lui,
 * chaque frappe programmerait sa propre mise à jour et les sept partiraient
 * quand même, décalées de 300 ms.
 */
export function useDebounced(value, delay) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

export function useSymbolSearch(term) {
  const debounced = useDebounced(term, SEARCH_DEBOUNCE_MS);
  const cleaned = (debounced ?? '').trim();
  const enabled = cleaned.length >= SEARCH_MIN_LENGTH;

  const query = useQuery({
    queryKey: ['universe', 'search', cleaned],
    queryFn: () => searchUniverse(cleaned),
    enabled,
    // Le passé ne bouge pas : l'univers est un instantané rafraîchi à la main.
    // Retaper un terme déjà cherché ne doit pas relancer un parcours.
    staleTime: 5 * 60_000,
  });

  return {
    ...query,
    // `true` dès la frappe et jusqu'au résultat : sans cela, l'écran paraît
    // inerte pendant les 300 ms d'attente, et l'utilisateur retape.
    isSearching: enabled && (query.isFetching || cleaned !== (term ?? '').trim()),
    enabled,
  };
}
