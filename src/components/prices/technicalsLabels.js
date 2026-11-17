// Libellés des indicateurs techniques servis par `/technicals` (back #334).
// Une clé du back absente de ces tables ne s'affiche pas brute : la raison
// inconnue garde son code, dit comme tel.

export const INDICATOR_LABELS = {
  sma_50: 'SMA 50',
  sma_200: 'SMA 200',
  bb_upper: 'Bollinger haute (20, 2)',
  bb_lower: 'Bollinger basse (20, 2)',
  rsi_14: 'RSI 14',
  macd: 'MACD (12, 26)',
  macd_signal: 'Signal MACD (9)',
  macd_hist: 'Histogramme MACD',
  atr_14: 'ATR 14',
};

// `insufficient_history` porte son seuil servi (`min_sessions`) : la phrase
// le cite avec le compte servi, jamais un chiffre écrit ici.
export const TECHNICALS_REASONS = {
  insufficient_history: (min, served) =>
    `historique trop court : ${min ?? '—'} séances exigées, ${served ?? '—'} servies`,
  high_low_missing: () => 'plus haut ou plus bas absent de la série : ATR non calculable',
};

export const UNKNOWN_REASON_PREFIX = 'raison servie : ';

export const CLOSE_BASIS_LABELS = {
  source_adj_close:
    'Courbes calculées sur les clôtures ajustées des dividendes (rendement total) : une moyenne mobile y est plus basse que sur le cours affiché.',
};

export const SERVED_BY_BACK =
  'Indicateurs calculés par le serveur sur tout l’historique : changer de fenêtre ne change pas leur valeur.';

export const AS_OF_PREFIX = 'dernière séance complète : ';
export const PARTIAL_EXCLUDED = (date) => `séance du ${date} en cours : exclue du calcul`;
export const DROPPED_NULL_CLOSE = (n) =>
  `${n} séance${n > 1 ? 's' : ''} sans clôture retirée${n > 1 ? 's' : ''} du calcul`;
export const SERIES_STARTS_LATER = (n, date) =>
  `Courbes servies sur les ${n} dernières séances, depuis le ${date} : rien n’est tracé avant.`;

export const TECHNICALS_ERROR = 'Indicateurs techniques indisponibles : le serveur n’a pas répondu.';
export const TECHNICALS_MALFORMED = 'Indicateurs techniques : réponse illisible.';
