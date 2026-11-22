import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  createTransaction,
  deleteTransaction,
  fetchTransactions,
  importTransactions,
  updateTransaction,
} from '../lib/api';

/**
 * Les transactions, et les trois mutations qui les modifient.
 *
 * **Toute mutation invalide `['portfolio']` en entier**, pas seulement la liste
 * des transactions. `/summary` et `/risk` sont RECALCULÉS depuis cette table à
 * chaque appel : ajouter une ligne change les positions, les totaux, les poids
 * et jusqu'à l'empreinte de cache du risque. N'invalider que la liste
 * laisserait la page afficher un portefeuille d'avant la saisie, et le
 * décalage serait invisible — c'est exactement le mode de panne qu'un
 * rafraîchissement manuel finit par masquer.
 *
 * `staleTime: 0` sur la liste : c'est la seule donnée du dépôt que
 * l'utilisateur écrit lui-même. Une minute de cache y ferait douter de sa
 * propre saisie.
 */
const PORTFOLIO_KEY = ['portfolio'];

export function useTransactions() {
  return useQuery({
    queryKey: ['portfolio', 'transactions'],
    queryFn: fetchTransactions,
    staleTime: 0,
  });
}

function usePortfolioMutation(mutationFn) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: PORTFOLIO_KEY }),
  });
}

export function useCreateTransaction() {
  return usePortfolioMutation(createTransaction);
}

export function useUpdateTransaction() {
  return usePortfolioMutation(updateTransaction);
}

export function useDeleteTransaction() {
  return usePortfolioMutation(deleteTransaction);
}

/**
 * L'import Excel (F2-g). Invalide `['portfolio']` quand des lignes sont
 * entrées, ET quand la requête a levé : sans réponse, l'issue est inconnue
 * (le back a pu valider), donc le registre se relit plutôt que de rester
 * figé sur l'avant. Un refus (avertissement, 400, 0 ligne) n'a rien écrit.
 */
export function useImportTransactions() {
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: PORTFOLIO_KEY });
  return useMutation({
    mutationFn: importTransactions,
    onSuccess: ({ status, body }) => {
      if (status === 200 && typeof body?.imported === 'number' && body.imported > 0) refresh();
    },
    onError: refresh,
  });
}
