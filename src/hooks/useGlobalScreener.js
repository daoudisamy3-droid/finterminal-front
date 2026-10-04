import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { fetchGlobalScreener, fetchGlobalScreenerOptions } from '../lib/api';

/**
 * LA PRÉSÉLECTION MONDIALE — deux hooks, et aucun ne part tant que la vue est
 * fermée.
 *
 * `enabled` porte sur `enabled && hasScope` : le périmètre est OBLIGATOIRE
 * côté back (sans lui, la source rend son univers actions entier et la route
 * refuse en 422). Appeler sans périmètre ne coûterait donc qu'un 422 — mais le
 * déclencher à l'ouverture de l'onglet transformerait un formulaire vierge en
 * message de refus, ce qui se lirait comme une panne.
 *
 * `staleTime` 1 h : c'est le TTL `yahoo_global_screener` du back, qui le cale
 * sur la fréquence de CHANGEMENT de la donnée — une présélection bouge à la
 * publication des comptes, pas à la minute. Le payload ne porte aucun prix dont
 * on prétende qu'il est frais.
 */
export function useGlobalScreener(params, { enabled = true } = {}) {
  const hasScope = Boolean(params && (params.region || params.exchange));
  return useQuery({
    queryKey: ['screener', 'global', params],
    queryFn: () => fetchGlobalScreener(params),
    enabled: enabled && hasScope,
    staleTime: 60 * 60 * 1000,
    // Garde la page courante affichée pendant le chargement de la suivante,
    // comme `useScreener` : sans ça chaque changement de page repasse par le
    // squelette.
    placeholderData: keepPreviousData,
  });
}

/**
 * LE VOCABULAIRE, ET IL NE COÛTE AUCUN APPEL SORTANT CÔTÉ BACK.
 *
 * `/screener/global/options` est bâti depuis la table de la bibliothèque et
 * les listes mesurées : zéro requête vers la source. C'est ce qui autorise un
 * `staleTime` de 24 h et un chargement dès l'ouverture de la vue — les
 * déroulants ne doivent pas attendre un premier résultat pour exister.
 */
export function useGlobalScreenerOptions({ enabled = true } = {}) {
  return useQuery({
    queryKey: ['screener', 'global', 'options'],
    queryFn: fetchGlobalScreenerOptions,
    enabled,
    staleTime: 24 * 60 * 60 * 1000,
  });
}
