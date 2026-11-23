import { useQuery } from '@tanstack/react-query';
import { fetchTickerData, TICKER_FAMILIES } from '../lib/api';

// Le back lit l'index `submissions` caché 24 h par `/filings` : redemander plus
// tôt rendrait les mêmes lignes. Hors US, `fetchTickerData` rend
// `{unavailable, detail}` au lieu de lever.
export function useTickerCommentLetters(symbol) {
  return useQuery({
    queryKey: ['ticker', symbol, 'comment-letters'],
    queryFn: () => fetchTickerData(symbol, TICKER_FAMILIES.COMMENT_LETTERS),
    enabled: !!symbol,
    staleTime: 24 * 60 * 60 * 1000,
  });
}
