/**
 * L'état de séance de yfinance (`marketState`), traduit LITTÉRALEMENT.
 *
 * Une seule table pour les trois écrans qui le montrent : Portefeuille
 * (positions), Watchlist (colonne « État de séance ») et fiche synthèse (note du
 * cours). Avant F96, seul le Portefeuille la lisait ; les deux autres écrivaient
 * le code anglais tel quel (au MCP `watchlist_metrics` le 2026-12-07 : 6 titres
 * sur 7 en `PREPRE`, `6525.T` en `POSTPOST`).
 *
 * Traduire mot pour mot n'est pas juger : aucun code n'est résumé en « ouvert »
 * ou « fermé » (le refus de R21-2 portait sur ce résumé), aucune couleur.
 *
 * Les trois valeurs observées en production sur le portefeuille sont `REGULAR`,
 * `POST` et `POSTPOST` — les autres sont couvertes parce qu'elles arrivent le
 * jour où la page est ouverte à une autre heure, pas par spéculation.
 */
export const MARKET_STATES = {
  PREPRE: 'avant pré-ouverture',
  PRE: 'pré-ouverture',
  REGULAR: 'en séance',
  POST: 'après-bourse',
  POSTPOST: 'hors séance',
  CLOSED: 'place fermée',
};

/** Le libellé d'un code connu, sinon `null` (le Portefeuille n'affiche alors rien). */
export function marketStateLabel(state) {
  if (!state) return null;
  return MARKET_STATES[state] ?? null;
}

/**
 * Le texte d'un état SERVI : son libellé, ou le code tel quel s'il est inconnu.
 * Un état servi n'est jamais effacé ; une absence (`null`, chaîne vide, autre
 * type) rend `null` et garde sa raison chez l'appelant.
 */
export function marketStateText(state) {
  if (typeof state !== 'string' || state === '') return null;
  return MARKET_STATES[state] ?? state;
}
