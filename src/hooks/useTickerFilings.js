import { useQuery } from '@tanstack/react-query';
import { fetchTickerData, TICKER_FAMILIES } from '../lib/api';
import { filingsView } from '../utils/filings';

/**
 * Index des dépôts SEC (`submissions` brut). Jusqu'à 4,6 Mo et 26 150 lignes
 * (JPM, mesuré le 2026-09-16) : la requête ne part que quand le panneau des
 * dépôts est affiché (`enabled`), jamais avec l'onglet des actualités.
 *
 * `staleTime` de 24 h, calé sur le TTL back de la famille (`filings`, 86 400 s) :
 * redemander plus tôt relirait le même objet en cache côté back.
 *
 * `structuralSharing: false` — le partage structurel compare l'ancienne et la
 * nouvelle réponse champ par champ pour préserver les références. Sur 26 150
 * lignes, ce parcours est un coût pur : la vue est recalculée de toute façon.
 */
export function useTickerFilings(symbol, { enabled = true } = {}) {
  return useQuery({
    queryKey: ['ticker', symbol, 'filings'],
    queryFn: () => fetchTickerData(symbol, TICKER_FAMILIES.FILINGS),
    enabled: !!symbol && enabled,
    select: filingsView,
    structuralSharing: false,
    staleTime: 24 * 60 * 60 * 1000,
  });
}
