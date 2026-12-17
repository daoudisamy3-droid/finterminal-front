import { useQuery } from '@tanstack/react-query';
import { fetchTickerData, TICKER_FAMILIES } from '../lib/api';
import { industryReferenceView } from '../utils/industryReference';

/** Repères Damodaran (`/industry-reference`, back #1196) : jeu figé, lu une fois par jour. */
export function useTickerIndustryReference(symbol, enabled = true) {
  return useQuery({
    queryKey: ['ticker', symbol, 'industry-reference'],
    queryFn: () => fetchTickerData(symbol, TICKER_FAMILIES.INDUSTRY_REFERENCE),
    enabled: !!symbol && enabled,
    select: industryReferenceView,
    staleTime: 24 * 60 * 60 * 1000,
  });
}
