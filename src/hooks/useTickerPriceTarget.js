import { useQuery } from '@tanstack/react-query';
import { fetchTickerData } from '../lib/api';
import { priceTargetFromResponse } from '../utils/analysts';

// Une seule branche. Le back sert le contrat FMP quelle que soit la source
// (PR back #37) : `[{symbol, targetHigh, targetLow, targetConsensus,
// targetMedian}]`, plus `numberOfAnalystOpinions` en clé additive quand
// yfinance répond.
//
// Avant, ce hook reniflait la source pour deviner ce qu'il tenait :
//
//   if (Array.isArray(d))   -> schéma FMP   {targetConsensus, targetHigh…}
//   else if (typeof object) -> schéma yfinance {targetMeanPrice, targetHighPrice…}
//
// C'était la conséquence visible d'un normalizer manquant côté back : la
// connaissance du format de chaque source avait fui jusqu'ici. Elle est
// retournée d'où elle vient.
//
// `targetMedian` est servi par les DEUX sources depuis le back
// `feat/analysts-yfinance` : le repli yfinance lit `analyst_price_targets`,
// qui publie la médiane (la v1 lisait `.info` sans elle, d'où l'ancienne
// affirmation — fausse — que yfinance n'en avait pas). Mesuré le 2026-09-17 :
// AAPL (FMP) 360, RIO.L 7 489,93, AIXA.DE 44,0. Il reste `null` si la source
// ne le sert pas, et le back n'y recopie jamais la moyenne.
// `numberOfAnalystOpinions` n'existe que côté yfinance (lu dans `.info`, et
// `null` si cette lecture échoue) ; FMP ne le sert pas.
//
// Les objectifs sont en DEVISE DE COTATION (RIO.L : pence, `GBp`), pas en
// devise de publication — c'est la devise du profil qui s'applique ici.
export function useTickerPriceTarget(symbol) {
  return useQuery({
    queryKey: ['ticker', symbol, 'price-target'],
    queryFn: () => fetchTickerData(symbol, 'price-target'),
    enabled: !!symbol,
    select: priceTargetFromResponse,
    staleTime: 24 * 60 * 60 * 1000,
  });
}
