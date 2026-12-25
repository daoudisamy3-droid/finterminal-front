import { useTickerProfile } from './useTickerProfile';
import { useTickerRatios } from './useTickerRatios';
import { accountsCurrencyOf } from '../utils/accountsCurrency';

// Devise des COMPTES d'un titre (F163) : profil, puis `/ratios`, sinon `null`.
// Jamais la devise de cotation — la règle et sa mesure sont dans
// `utils/accountsCurrency.js`. Mêmes clés de requête que l'en-tête de la fiche.
export function useAccountsCurrency(symbol) {
  const { data: profile } = useTickerProfile(symbol);
  const { data: ratios } = useTickerRatios(symbol);
  return accountsCurrencyOf(profile, ratios);
}
