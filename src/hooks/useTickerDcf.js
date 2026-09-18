import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { fetchTickerData, TICKER_FAMILIES } from '../lib/api';
import { dcfView } from '../utils/valuation';

/**
 * DCF inversé, WACC et DCF direct (`/dcf`).
 *
 * UN SEUL APPEL POUR DEUX ROUTES. Le payload embarque le contenu complet de
 * `/cost-of-capital` sous `data.cost_of_capital` : appeler les deux doublerait
 * la requête pour le même contenu, et ferait surtout courir le risque de deux
 * `price_date` différents de part et d'autre du TTL de 15 minutes du back — un
 * WACC calculé sur un cours et une valeur par action sur un autre.
 *
 * `staleTime` de 5 min, sous les 15 min du back : le payload porte un COURS,
 * et `price_date` vient de `regularMarketTime`. En séance, une valorisation
 * gardée une heure répondrait à la question d'il y a une heure.
 *
 * Les trois paramètres sont dans la clé — c'est la leçon de `benchmark` dans
 * la clé de `risk-metrics`, et le back les met lui aussi dans la sienne.
 * `placeholderData` garde l'écran pendant la bascule d'un sélecteur.
 *
 * `equityRiskPremium` est une FRACTION ou `null`. Le back refuse en 422 une
 * prime écrite en points ; la liste fermée des sélecteurs rend cette erreur
 * inexprimable depuis l'écran.
 */
export function useTickerDcf(
  symbol,
  { horizonYears, terminalGrowth, equityRiskPremium = null } = {},
  enabled = true
) {
  return useQuery({
    queryKey: ['ticker', symbol, 'dcf', horizonYears, terminalGrowth, equityRiskPremium],
    queryFn: () =>
      fetchTickerData(symbol, TICKER_FAMILIES.DCF, {
        horizon_years: horizonYears,
        terminal_growth: terminalGrowth,
        ...(equityRiskPremium !== null ? { equity_risk_premium: equityRiskPremium } : {}),
      }),
    enabled: !!symbol && !!horizonYears && enabled,
    select: dcfView,
    placeholderData: keepPreviousData,
    staleTime: 5 * 60 * 1000,
  });
}
