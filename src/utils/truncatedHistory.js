/**
 * Historique amputé par la source (F101, back D134) : la veille et le jour
 * d'une division d'actions, Yahoo ne rend plus qu'une poignée de bougies. Le
 * back refuse alors la série en 503 `history_truncated`, et son `detail` cite
 * la division quand le calendrier la porte : il est rendu tel quel.
 *
 * Reste une ERREUR, contrairement à `out_of_coverage` : l'état passe en un ou
 * deux jours, et une valeur serait gardée 24 h par `useTickerOHLCV`.
 */
export const HISTORY_TRUNCATED = 'history_truncated';

// Seulement si le serveur ne dit rien de plus : aucune cause n'est nommée.
export const TRUNCATED_FALLBACK = 'Historique de cours incomplet chez la source.';

/** La phrase servie, ou `null` pour toute autre erreur. */
export function truncatedDetail(error) {
  const res = error?.response;
  if (res?.status !== 503 || res.data?.error !== HISTORY_TRUNCATED) return null;
  return res.data.detail || TRUNCATED_FALLBACK;
}

/** Une relance, comme avant ; aucune ici, la même réponse reviendrait. */
export const retryUnlessTruncated = (count, error) => count < 1 && truncatedDetail(error) === null;
