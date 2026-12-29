/**
 * Marchés › Devises — une paire en détail (F179), libellés.
 *
 * Une clé inconnue n'a pas de libellé : le code servi reste affiché tel quel.
 */

// Toute la réponse sans chiffre (`source: "none"`, back R89-2d).
export const FX_DETAIL_REASON_LABELS = {
  ecb_not_configured: 'Le service de la BCE n’est pas configuré côté serveur : aucun fixing n’a été lu.',
  ecb_unreachable: 'La BCE n’a pas répondu à la lecture. À relire plus tard.',
  empty_series: 'La BCE n’a rendu aucun fixing pour cette paire.',
};

// Seuil des sauts nommés : `JUMP_PCT` du back (`app/services/fx_detail.py`).
// `tests/deviseDetail.test.jsx` le confronte à la règle servie : un seuil changé
// au back fait rougir le test au lieu de laisser l'écran dire un faux chiffre.
export const JUMP_THRESHOLD_PCT = 5;
