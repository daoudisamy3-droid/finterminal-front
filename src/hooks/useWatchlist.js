import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { addToWatchlist, fetchWatchlist, removeFromWatchlist } from '../lib/api';
import { watchlistView } from '../utils/watchlist';

export const WATCHLIST_KEY = ['portfolio', 'watchlist'];

/**
 * La watchlist enrichie. Un appel `history(1y)` par titre côté back.
 *
 * `staleTime` d'une heure, comme `usePortfolioHistory`, et pour la même raison :
 * les six colonnes sortent d'une série de CLÔTURES, cachée 24 h côté back sous
 * `ohlcv_daily`. Rafraîchir plus vite redemanderait exactement le même objet au
 * rythme d'un prix qui, lui, ne bouge pas ici — la watchlist ne sert pas un
 * prix, elle sert une clôture datée.
 *
 * Aligner sur les 60 s de `usePortfolioSummary` serait l'erreur symétrique de
 * celle que le back a déjà payée en servant un prix sous un TTL de profil.
 */
export function useWatchlist() {
  return useQuery({
    queryKey: WATCHLIST_KEY,
    queryFn: fetchWatchlist,
    staleTime: 60 * 60 * 1000,
    select: watchlistView,
  });
}

/**
 * Ajout d'un favori. **Aucune mise à jour optimiste**, et c'est une décision.
 *
 * Le back refuse un doublon par un 409 et normalise le symbole en majuscules :
 * afficher la ligne avant sa réponse montrerait un favori qui peut ne pas
 * exister, sous une forme qui peut ne pas être la bonne. On invalide après
 * succès, et l'écran ne montre que ce que le serveur a confirmé.
 *
 * Le coût est un aller-retour de latence visible. C'est le prix d'un écran qui
 * ne ment pas, et il est bien plus faible que celui d'une ligne fantôme qu'il
 * faudrait retirer sous les yeux de l'utilisateur.
 */
export function useAddToWatchlist() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: addToWatchlist,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: WATCHLIST_KEY }),
  });
}

/** Retrait d'un favori. Même règle : on relit après la réponse du serveur. */
export function useRemoveFromWatchlist() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: removeFromWatchlist,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: WATCHLIST_KEY }),
  });
}

/**
 * Le message à montrer quand un ajout échoue, en français.
 *
 * **Un doublon n'est pas une panne**, et c'est tout l'objet de cette fonction.
 * Le back rend 409 avec un `detail` déjà rédigé en français (« EOG est déjà
 * suivi (ajouté le 2026-09-13). ») : on le sert tel quel plutôt que de le
 * reformuler, parce qu'il porte la date que nous n'avons pas.
 *
 * Tout le reste reste une erreur technique, et le dit.
 */
export function addErrorMessage(error) {
  if (!error) return null;
  const status = error.response?.status;
  const detail = error.response?.data?.detail;

  if (status === 409) {
    return { tone: 'info', message: detail || 'Ce titre est déjà suivi.' };
  }
  if (status === 422) {
    return { tone: 'info', message: 'Symbole invalide : il ne peut pas être vide.' };
  }
  return {
    tone: 'error',
    message: 'L’ajout a échoué. Le serveur n’a pas répondu comme attendu.',
  };
}
