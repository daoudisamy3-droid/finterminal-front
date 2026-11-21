import { useDebounced, SEARCH_DEBOUNCE_MS, SEARCH_MIN_LENGTH } from './useSymbolSearch';
import { useSymbolSearchByName } from './useDiscovery';
import { searchView } from '../utils/marketDiscovery';

/**
 * La recherche par NOM de l'ancienne barre du haut (`SymbolSearchBox`, retirée
 * avec elle en F1-d), sortie du composant pour la ligne de commande de la
 * coquille : même anti-rebond, même seuil de deux caractères, même route
 * (`/search`), même lecture groupée par société (`searchView`). Aucune requête
 * ne part tant que `enabled` est faux.
 */
export function useNameSearch(term, { enabled = true } = {}) {
  const debounced = useDebounced(term ?? '', SEARCH_DEBOUNCE_MS);
  const cleaned = debounced.trim();
  const { data, isFetching } = useSymbolSearchByName(cleaned, { enabled });
  const view = searchView(data);
  const active = enabled && cleaned.length >= SEARCH_MIN_LENGTH;
  const searching = active && (isFetching || cleaned !== (term ?? '').trim());
  return { view, cleaned, active, searching };
}
