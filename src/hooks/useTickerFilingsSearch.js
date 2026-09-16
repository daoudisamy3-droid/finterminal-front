import { useQuery } from '@tanstack/react-query';
import { fetchTickerData, TICKER_FAMILIES } from '../lib/api';
import { searchView } from '../utils/filings';

/**
 * Recherche plein texte dans les dépôts SEC d'un émetteur.
 *
 * La requête part à la VALIDATION du formulaire, pas à chaque frappe : le
 * composant ne passe `q` qu'une fois soumis. Chaque terme distinct est une clé
 * de cache distincte, et le back cache chaque recherche 24 h — d'où le même
 * `staleTime`.
 */
export function useTickerFilingsSearch(symbol, q) {
  const term = (q ?? '').trim();
  return useQuery({
    queryKey: ['ticker', symbol, 'filings/search', term],
    queryFn: () =>
      fetchTickerData(symbol, TICKER_FAMILIES.FILINGS_SEARCH, { q: term }),
    enabled: !!symbol && term.length > 0,
    select: searchView,
    staleTime: 24 * 60 * 60 * 1000,
  });
}
