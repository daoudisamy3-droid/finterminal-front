import { useRef } from 'react';
import { useQueries, useQueryClient } from '@tanstack/react-query';
import { enabledFlags, queryProgressStatus, MAX_PARALLEL } from '../utils/myTickers';

/**
 * Une requête par titre, lancées progressivement : 4 au plus en parallèle, dans
 * l'ordre de `symbols` (positions d'abord, puis liste de suivi). Même règle pour
 * Actualités › Mes titres et Actualités › Dépôts (F2-i).
 *
 * `queryFor(symbol)` rend les options de la fiche (clé, `queryFn`, `select`,
 * `staleTime`) : le cache est partagé, un titre déjà lu par sa fiche et encore
 * frais s'affiche sans appel et ne prend pas de place.
 *
 * L'état de chaque titre est relu dans le cache à chaque rendu : quand une
 * requête aboutit, `useQueries` fait rendre à nouveau, le cache dit `success`,
 * et le titre suivant reçoit sa place. Un titre en erreur libère la sienne de
 * la même façon : il ne bloque personne. Une erreur restée en cache AVANT
 * l'ouverture n'est pas terminée : le montage la relit, donc elle attend sa place.
 *
 * Rend `{ results, loaded, total, errors }` : `results[i]` est le résultat
 * TanStack du titre `symbols[i]`, `loaded` le nombre de titres arrivés (servis
 * ou en erreur), `errors` ceux en erreur.
 */
export function useProgressiveTickerQueries(symbols, queryFor) {
  const queryClient = useQueryClient();
  const openedAt = useRef(Date.now());
  // Clés vues terminées depuis l'ouverture : un titre terminé le RESTE jusqu'au
  // démontage. Sans cela, un titre servi frais par le cache puis devenu périmé
  // reprendrait une place, sans relecture (TanStack ne relit pas une requête
  // restée `enabled`), et quatre d'entre eux bloqueraient la file.
  const doneKeys = useRef(new Set());
  const options = symbols.map((s) => queryFor(s));
  const now = Date.now();
  const statuses = options.map((o) => {
    const key = JSON.stringify(o.queryKey);
    const status = queryProgressStatus(
      queryClient.getQueryState(o.queryKey),
      o.staleTime ?? 0,
      now,
      openedAt.current,
      doneKeys.current.has(key)
    );
    if (status === 'success' || status === 'error') doneKeys.current.add(key);
    return status;
  });
  const flags = enabledFlags(statuses, MAX_PARALLEL);

  const results = useQueries({
    // Pas de relecture à la reconnexion : elle relancerait d'un coup tous les
    // titres terminés et périmés, hors du quota de 4.
    queries: options.map((o, i) => ({ ...o, enabled: flags[i], refetchOnReconnect: false })),
  });

  const loaded = results.filter((r) => r.isSuccess || r.isError).length;
  const errors = results.filter((r) => r.isError).length;
  return { results, loaded, total: symbols.length, errors };
}
