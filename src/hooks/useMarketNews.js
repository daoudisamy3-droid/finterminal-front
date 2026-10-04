import { useQuery } from '@tanstack/react-query';
import { fetchMarketNews } from '../lib/api';

/**
 * Fil d'actualités générales de marché (back PR #148).
 *
 * `staleTime` de **15 minutes**, et il est calé sur le back, pas choisi : la
 * route cache sa réponse `CACHE_TTL["market_news"] = 900 s`, valeur fixée par
 * la cadence mesurée du fil (écart médian de quelques dizaines de minutes
 * entre deux publications). Redemander plus souvent relirait le même objet —
 * c'est le raisonnement de `useMarketsIpoCalendar`, avec l'autre TTL.
 *
 * **Aucun réessai.** Les trois refus réessayables du back
 * (`finnhub_rate_limited`, `finnhub_unavailable`, `source_returned_empty`)
 * arrivent en **200**, donc React Query ne les voit même pas comme des
 * erreurs : il n'y a rien à désactiver de ce côté. `retry: false` ne couvre
 * donc que la panne de transport vers notre propre API — et là non plus
 * retenter trois fois n'aide pas, puisque la page sait dire « serveur
 * injoignable ».
 *
 * Et surtout : **pas de `refetchInterval`**. Une page d'actualités invite à
 * poser un rafraîchissement automatique ; sur un plafond de 60 appels par
 * minute partagé avec les autres panneaux de la source, un onglet laissé
 * ouvert consommerait le quota pour un fil qui publie à l'heure.
 */
export function useMarketNews() {
  return useQuery({
    queryKey: ['markets', 'news'],
    queryFn: fetchMarketNews,
    staleTime: 15 * 60 * 1000,
    retry: false,
  });
}
