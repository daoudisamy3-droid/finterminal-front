import { useQuery } from '@tanstack/react-query';
import { fetchTickerData } from '../lib/api';
import { announcedExDividend, extractNextDividend } from '../utils/tickerData';
import { useTickerCalendarDates } from './useTickerCalendarDates';

export function useTickerDividends(symbol) {
  const history = useQuery({
    queryKey: ['ticker', symbol, 'dividends-splits'],
    queryFn: () => fetchTickerData(symbol, 'dividends-splits'),
    enabled: !!symbol,
    select: extractNextDividend,
    staleTime: 24 * 60 * 60 * 1000,
  });
  // F37 : les dates annoncées ne sont lues que si l'historique n'en porte aucune
  // à venir (ou n'a pas répondu).
  const needed = history.isError || (history.isSuccess && !history.data);
  const calendar = useTickerCalendarDates(symbol, needed);

  const data = history.data ?? (needed ? announcedExDividend(calendar.data) : null);
  return {
    data,
    isLoading: history.isLoading || (needed && calendar.isLoading),
    // Aucune date ET une des deux lectures en échec : « non lu », pas « aucun ».
    isError: !data && (history.isError || (needed && calendar.isError)),
  };
}
