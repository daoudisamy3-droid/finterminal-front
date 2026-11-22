import { useQuery } from '@tanstack/react-query';
import { fetchTickerData, TICKER_FAMILIES } from '../lib/api';
import { filingAlertsView } from '../utils/filingAlerts';

/**
 * Alertes de dépôt SEC (`/filing-alerts?months=&limit=`).
 *
 * `staleTime` de 6 h, calé sur le TTL du back — le jeu complet d'alertes y est
 * caché 6 h et non 24 h, parce que deux caches qui se superposent MULTIPLIENT
 * leurs retards sur une famille dont tout l'intérêt est la fraîcheur.
 * Le retendre ici annulerait ce choix.
 *
 * `months` et `limit` sont dans la clé de requête mais PAS dans celle du back :
 * élargir la fenêtre ne relit rien et ne recalcule rien côté serveur.
 *
 * `enabled` est explicite : le bandeau de la Vue d'ensemble le laisse à `true`
 * (une alerte de dépôt est faite pour être vue à l'ouverture, et l'appel ne
 * coûte aucune requête SEC de plus côté back), l'onglet News le laisse à sa
 * vue.
 *
 * `tickerFilingAlertsQuery` porte ces options seules : Actualités › Dépôts
 * (F2-i) les reprend telles quelles, donc partage le cache de la fiche.
 */
export function tickerFilingAlertsQuery(symbol, { months = 24, limit = 200 } = {}) {
  return {
    queryKey: ['ticker', symbol, 'filing-alerts', months, limit],
    queryFn: () => fetchTickerData(symbol, TICKER_FAMILIES.FILING_ALERTS, { months, limit }),
    select: filingAlertsView,
    staleTime: 6 * 60 * 60 * 1000,
  };
}

export function useTickerFilingAlerts(symbol, { months = 24, limit = 200 } = {}, enabled = true) {
  return useQuery({
    ...tickerFilingAlertsQuery(symbol, { months, limit }),
    enabled: !!symbol && enabled,
  });
}
