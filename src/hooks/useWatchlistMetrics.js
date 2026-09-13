import { useQuery } from '@tanstack/react-query';
import { fetchWatchlistMetrics } from '../lib/api';

export const WATCHLIST_METRICS_KEY = ['portfolio', 'watchlist', 'metrics'];

/**
 * Les trois colonnes payantes. **Clé distincte, requête distincte.**
 *
 * Elle ne partage rien avec `useWatchlist` : ni clé, ni cache, ni cycle de vie.
 * Son échec, sa lenteur ou son absence ne peuvent donc pas atteindre le
 * tableau déjà affiché — la garantie tient par la structure, pas par une
 * précaution dans le composant.
 *
 * ## `staleTime` de 60 SECONDES, et pas une heure
 *
 * `useWatchlist` est à une heure parce qu'il sert des CLÔTURES, cachées 24 h
 * côté back. Celui-ci sert trois choses aux fraîcheurs différentes :
 *
 * | colonne | TTL back | ce qui la fait bouger |
 * |---|---|---|
 * | PER | **60 s** | le prix — à bilan inchangé |
 * | rendement | **60 s** | le prix, encore (c'est un quotient sur le cours) |
 * | volatilité | 7 j, clé portant `as_of` | une séance close de plus |
 *
 * **On se cale sur la plus courte, 60 s.** Prendre une heure figerait le PER
 * sur la cadence de la volatilité, alors que le back en sert un frais toutes
 * les minutes — c'est exactement l'erreur qu'il a déjà payée en logeant ces
 * mêmes champs sous un TTL de profil de 7 jours, et qui lui a fait servir un
 * prix vieux de six jours.
 *
 * Le coût de ce choix est nommé : une minute d'inactivité sur l'onglet puis un
 * retour relance la requête. À chaud côté back c'est 0,50 s pour 25 titres, et
 * le tableau, lui, ne bouge pas pendant ce temps.
 */
export function useWatchlistMetrics() {
  return useQuery({
    queryKey: WATCHLIST_METRICS_KEY,
    queryFn: fetchWatchlistMetrics,
    staleTime: 60 * 1000,
    // Une seule relance : les colonnes payantes sont un CONFORT. Insister
    // coûterait des appels sortants pour trois colonnes qu'on sait afficher
    // comme indisponibles.
    retry: 1,
  });
}
