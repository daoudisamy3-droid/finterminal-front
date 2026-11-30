import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { fetchTickerData, TICKER_FAMILIES } from '../lib/api';
import { extractRevenueSegments } from '../utils/revenueSegments';

// Borne haute de la route : toutes les lignes, quel que soit leur croisement.
const ALL_DIMENSIONS = 10;

/**
 * Chiffre d'affaires par segment et par zone, lu dans le jeu reconstruit chaque
 * lundi. Un exercice par appel (`fiscalYearEnd` null = le dernier). 24 h : un
 * rapport annuel arrive une fois par an. La réponse d'avant reste à l'écran
 * pendant qu'on change d'exercice : l'appelant est monté par titre (`key`),
 * elle n'est donc jamais celle d'un autre titre.
 */
export function useTickerRevenueSegments(symbol, { fiscalYearEnd = null, all = false } = {}) {
  const params = {};
  if (fiscalYearEnd) params.fiscal_year_end = fiscalYearEnd;
  if (all) params.max_dimensions = ALL_DIMENSIONS;
  return useQuery({
    queryKey: ['ticker', symbol, 'revenue-segments', fiscalYearEnd, all],
    queryFn: () => fetchTickerData(symbol, TICKER_FAMILIES.REVENUE_SEGMENTS, params),
    enabled: !!symbol,
    select: extractRevenueSegments,
    placeholderData: keepPreviousData,
    staleTime: 24 * 60 * 60 * 1000,
  });
}
