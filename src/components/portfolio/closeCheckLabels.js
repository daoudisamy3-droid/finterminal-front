// Libellés du bloc « Cours vérifiés » (F176, back 20-2). Même règle que
// `labels.js` : une clé inconnue du back ne s'écrit PAS — la ligne reste
// « Non vérifiée », sans cause inventée.

// `unavailable_reason` d'une ligne `checked: false`. Aucune de ces phrases ne
// dit que le cours est bon : rien n'a été comparé.
export const NOT_CHECKED_REASONS = {
  // Le second fournisseur refuse le symbole (AIXA.DE au plan gratuit, mesuré
  // côté back le 2026-12-27).
  second_source_not_covered: 'la seconde source ne couvre pas ce titre',
  // Rien servi aujourd'hui ; le back ne met pas cette réponse en cache.
  second_source_silent: 'la seconde source n’a rien répondu, elle peut répondre à nouveau',
  second_source_unconfigured: 'la seconde source n’est pas branchée sur le serveur',
  no_reference_close: 'aucun cours de référence à comparer',
};

export const NOT_CHECKED = 'Non vérifiée';

// `reference_source` / `second_source` : le nom du fournisseur, en clair.
export const SOURCE_NAMES = {
  yfinance: 'Yahoo Finance',
  twelvedata: 'Twelve Data',
};

export const EMPTY_PORTFOLIO = 'Aucune ligne ouverte à vérifier.';
