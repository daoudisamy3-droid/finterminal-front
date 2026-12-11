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

/**
 * Le même état, dit par les réponses 200 qui croisent un cours (bandes, pairs,
 * rendement, qualité : `price_history_truncated`, back D136, F102). Sans
 * `detail` servi, la division n'est pas établie pour CE titre : la phrase dit
 * quand cela arrive, jamais « ce titre divise ses actions ».
 */
export const TRUNCATED_PRICES =
  'Historique de cours incomplet chez la source, comme la veille et le jour d’une division d’actions. C’est passager, et ce n’est pas une panne.';
export const TRUNCATED_PRICES_SHORT =
  'historique de cours incomplet, comme autour d’une division d’actions (passager)';

/**
 * L'autre refus du jour d'une division (`split_not_yet_in_price_series`, back
 * D144, F108) : la série est complète mais déjà divisée, sans la division. Sur
 * BLNK le 2026-12-11 (30 pour 1), la valeur en bourse sortait 30 fois trop
 * grande. Aucun délai n'est promis : c'est la source qui enregistre.
 */
export const SPLIT_PENDING =
  'Division d’actions en cours : la source a déjà changé l’échelle des cours sans avoir encore enregistré la division. La valeur en bourse serait fausse, elle n’est pas calculée. C’est passager, et ce n’est pas une panne.';
export const SPLIT_PENDING_SHORT =
  'cours déjà divisés par la source sans avoir encore enregistré la division (passager)';

/** La phrase servie, ou `null` pour toute autre erreur. */
export function truncatedDetail(error) {
  const res = error?.response;
  if (res?.status !== 503 || res.data?.error !== HISTORY_TRUNCATED) return null;
  return res.data.detail || TRUNCATED_FALLBACK;
}

/** Une relance, comme avant ; aucune ici, la même réponse reviendrait. */
export const retryUnlessTruncated = (count, error) => count < 1 && truncatedDetail(error) === null;
