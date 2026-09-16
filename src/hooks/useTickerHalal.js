import { useQuery } from '@tanstack/react-query';
import { fetchTickerData, TICKER_FAMILIES } from '../lib/api';

/**
 * Statut halal — saisie manuelle, lue telle quelle.
 *
 * **Le symbole part TEL QU'IL EST DANS L'URL**, sans conversion. Le back clé la
 * table sur la forme PORTEFEUILLE (`AIXA`, pas `AIXA.DE`) et ne fait lui-même
 * aucune correspondance : il se contente de passer le symbole en majuscules.
 * Une fiche ouverte depuis le portefeuille arrive avec cette forme (les cartes
 * de position lient `/ticker/{ticker}`) ; une fiche ouverte depuis le
 * screener ou la recherche arrive avec le symbole de cotation, et interroge
 * donc une autre clé. Retirer un suffixe ici serait une propagation par
 * heuristique de ticker — exactement ce que la doctrine back refuse, AIXTRON
 * occupant 17 lignes de l'univers. L'écran dit quelle clé il a interrogée.
 *
 * `staleTime` d'une heure : aucune source ne bouge ici, la valeur ne change que
 * quand un humain lance le script d'écriture. L'état (`verified` → `expired`)
 * est dérivé par le back au jour près ; une heure ne le décale jamais d'un jour
 * entier pour un onglet laissé ouvert.
 */
export function useTickerHalal(symbol) {
  return useQuery({
    queryKey: ['ticker', symbol, 'halal'],
    queryFn: () => fetchTickerData(symbol, TICKER_FAMILIES.HALAL),
    enabled: !!symbol,
    staleTime: 60 * 60 * 1000,
  });
}
