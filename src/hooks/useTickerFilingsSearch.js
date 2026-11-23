import { useQuery } from '@tanstack/react-query';
import { fetchTickerData, TICKER_FAMILIES } from '../lib/api';
import { searchView } from '../utils/filings';
import { searchKey } from '../utils/filingsFiltre';

/**
 * Recherche dans les dépôts SEC d'un émetteur.
 *
 * `search` est l'objet de paramètres déjà validé par `buildSearch`
 * (`q`, `forms`, `items`, `start`, `end`, `offset`). La requête part à la
 * VALIDATION du formulaire, pas à chaque frappe : le composant ne passe `search`
 * qu'une fois soumis. Chaque combinaison distincte est une clé de cache
 * distincte, et le back cache chaque recherche 24 h — d'où le même `staleTime`.
 */
export function useTickerFilingsSearch(symbol, search) {
  const params = search && Object.keys(search).length > 0 ? search : null;
  return useQuery({
    queryKey: ['ticker', symbol, 'filings/search', params ? searchKey(params) : ''],
    queryFn: () => fetchTickerData(symbol, TICKER_FAMILIES.FILINGS_SEARCH, params),
    enabled: !!symbol && params !== null,
    select: searchView,
    staleTime: 24 * 60 * 60 * 1000,
  });
}
