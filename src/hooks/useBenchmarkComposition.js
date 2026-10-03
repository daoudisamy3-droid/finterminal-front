import { useQuery } from '@tanstack/react-query';
import {
  fetchBenchmarkComposition,
  fetchBenchmarkSectorGaps,
} from '../lib/api';
import {
  compositionView,
  sectorGapsView,
} from '../utils/benchmarkComposition';

// Le TTL du back est de 24 h (`CACHE_TTL["fund_composition"]`), calé sur la
// fréquence de CHANGEMENT : BlackRock publie le portefeuille d'ISDW
// mensuellement, et le ratio de frais change au mieux une fois l'an. Un
// `staleTime` plus court ne ferait que redemander un objet identique derrière
// un cache serveur qui, lui, ne bougerait pas.
const SIX_HOURS = 6 * 60 * 60 * 1000;

/**
 * Le FONDS seul. Ne lit pas la base côté back, donc ce panneau répond même
 * quand la base est absente — et c'est pourquoi il est monté
 * INDÉPENDAMMENT de l'écart sectoriel : deux hooks, deux états, une panne de
 * `/summary` n'emporte pas la description du fonds.
 *
 * `enabled` est passé par l'appelant : les deux requêtes ne partent que quand
 * le sous-onglet est ouvert. Ouvrir la page Portefeuille ne doit pas coûter
 * deux appels qu'on ne regarde pas.
 */
export function useBenchmarkComposition({ enabled = true } = {}) {
  return useQuery({
    queryKey: ['portfolio', 'benchmark', 'composition'],
    queryFn: fetchBenchmarkComposition,
    enabled,
    staleTime: SIX_HOURS,
    select: compositionView,
  });
}

/** Le fonds CONTRE le portefeuille. Lit `/summary` côté back. */
export function useBenchmarkSectorGaps({ enabled = true } = {}) {
  return useQuery({
    queryKey: ['portfolio', 'benchmark', 'sector-gaps'],
    queryFn: fetchBenchmarkSectorGaps,
    enabled,
    staleTime: SIX_HOURS,
    select: sectorGapsView,
  });
}
