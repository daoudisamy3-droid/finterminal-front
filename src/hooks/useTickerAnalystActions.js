import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { fetchTickerData, TICKER_FAMILIES } from '../lib/api';
import { ACTIONS_LIMIT, actionsView } from '../utils/analysts';

/**
 * Historique daté des changements de note et d'objectif (`/analyst-actions`).
 *
 * La période choisie part au back (`months`) plutôt que de filtrer côté
 * client : c'est le back qui dit si la fenêtre est tronquée (`window`), et
 * cette information n'a de sens que pour la fenêtre réellement demandée.
 * `limit` au plafond du back (500) pour que la troncature reste l'exception.
 *
 * `staleTime` de 6 h, calé sur le TTL back de la famille (`upgrades_downgrades_v1`).
 * Pas d'erreur à traduire : le back rend 200 et `source: "none"` quand
 * personne n'a servi. Le brut est caché côté back, la fenêtre appliquée après :
 * changer de période ne relance pas la source.
 *
 * `placeholderData` garde le tableau précédent affiché pendant qu'une autre
 * période charge, au lieu de faire clignoter un squelette.
 */
export function useTickerAnalystActions(symbol, months) {
  return useQuery({
    queryKey: ['ticker', symbol, 'analyst-actions', months, ACTIONS_LIMIT],
    queryFn: () =>
      fetchTickerData(symbol, TICKER_FAMILIES.ANALYST_ACTIONS, {
        months,
        limit: ACTIONS_LIMIT,
      }),
    enabled: !!symbol && !!months,
    select: (response) => actionsView(response, { symbol }),
    placeholderData: keepPreviousData,
    staleTime: 6 * 60 * 60 * 1000,
  });
}
