import { useQuery } from '@tanstack/react-query';
import { fetchWatchlistChart } from '../lib/api';

export const WATCHLIST_CHART_KEY = ['portfolio', 'watchlist', 'chart'];

/**
 * La courbe comparative. **Clé distincte, requête distincte.**
 *
 * Elle ne partage rien avec `useWatchlist` ni `useWatchlistMetrics` : son
 * échec, sa lenteur ou son absence ne peuvent pas atteindre le tableau déjà
 * affiché. La garantie tient par la structure, pas par une précaution dans le
 * composant.
 *
 * ## `staleTime` d'UNE HEURE, et pas les 60 s des colonnes payantes
 *
 * Les trois hooks de la famille ont trois cadences, et chacune se cale sur la
 * fréquence de CHANGEMENT de ce qu'elle sert :
 *
 * | hook | staleTime | ce qui le fait bouger |
 * |---|---|---|
 * | `useWatchlist` | 1 h | des clôtures, cachées 24 h côté back |
 * | `useWatchlistMetrics` | **60 s** | le prix — PER et rendement en sont des quotients |
 * | celui-ci | **1 h** | une séance close de plus, une fois par jour |
 *
 * Une série d'un an ne change qu'à la clôture suivante : la redemander toutes
 * les minutes rendrait 258 points identiques pour un aller-retour. Aligner sur
 * les 60 s du hook payant serait l'erreur symétrique de celle que le back a
 * payée en logeant un prix sous un TTL de profil.
 */
export function useWatchlistChart() {
  return useQuery({
    queryKey: WATCHLIST_CHART_KEY,
    queryFn: fetchWatchlistChart,
    staleTime: 60 * 60 * 1000,
    // Une seule relance : le graphe est un COMPLÉMENT du tableau. Insister
    // coûterait des appels pour une courbe dont l'absence se dit en une phrase.
    retry: 1,
  });
}
