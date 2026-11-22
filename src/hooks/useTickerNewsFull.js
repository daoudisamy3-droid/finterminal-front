import { useQuery } from '@tanstack/react-query';
import { fetchTickerData } from '../lib/api';

// Le corps brut : `tickerNewsView` le lit dans le composant, qui a besoin du
// bloc `name_search` à côté de `data` (R46-2). 10 min : le back cache une
// lecture non vide 1 h et ne cache JAMAIS une lecture vide de Yahoo, qu'un
// « Relire » doit pouvoir redemander.
//
// Options partagées par la fiche (Événements › Actualités) et par
// Actualités › Mes titres (F2-i) : même clé, même `staleTime`, donc un seul
// cache — ouvrir la fiche après Mes titres ne relit rien.
export function tickerNewsFullQuery(symbol) {
  return {
    queryKey: ['ticker', symbol, 'news', 'full'],
    queryFn: () => fetchTickerData(symbol, 'news'),
    staleTime: 10 * 60 * 1000,
  };
}

export function useTickerNewsFull(symbol) {
  return useQuery({ ...tickerNewsFullQuery(symbol), enabled: !!symbol });
}
