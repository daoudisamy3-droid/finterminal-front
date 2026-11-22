// Libellés des bougies de 1 h et 4 h (F2-h). Ce que l'écran montre change de
// nature en intraday, et il le dit avant les barres : des cours BRUTS, à
// l'heure de la place, sans les indicateurs calculés sur les séances.
export const INTRADAY_LABELS = {
  candle: 'Bougie',
  window: 'Fenêtre',
  daily: '1J',
  hour: '1H',
  fourHours: '4H',
  // Phrase du masquage : moyennes, Bollinger, RSI, MACD et profil de volume
  // sont calculés sur les séances quotidiennes.
  maskedDaily:
    'Moyennes mobiles, Bollinger, RSI, MACD et profil de volume sont calculés sur les séances quotidiennes : ils sont masqués sur les barres de',
  clock: 'Heures de la place, telles que servies par la source (aucune conversion vers ton fuseau).',
  unadjusted:
    'Cours bruts, non ajustés des dividendes (la source les ajuste des divisions d’actions) : les bougies quotidiennes, elles, sont servies dividendes réinvestis. Les deux ne se comparent pas au centime.',
  adjustmentAbsent: 'Règle d’ajustement des prix non servie : la base des cours n’est pas connue.',
  adjustmentUnknown: 'Règle d’ajustement des prix servie sous un code inconnu :',
  adjustmentNotMeasured: 'Règle d’ajustement non établie pour cette source :',
  partialMark: 'Barre grisée : en cours.',
  loading: 'Chargement des barres…',
  error: 'Les barres n’ont pas pu être lues (erreur du serveur ou du réseau).',
  none: 'Aucune source n’a servi de barres pour ce titre à cette granularité.',
  emptyWindow: 'Aucune barre lisible dans la fenêtre.',
};

// Raisons servies quand la dernière barre ne peut pas être jugée (back
// `partial_candles.last_unavailable_reason`). Un code inconnu est rendu tel
// quel, aucune phrase inventée.
export const PARTIAL_REASONS = {
  horodatage_de_ligne_illisible:
    'L’heure de la dernière barre est illisible : impossible de dire si elle est en cours.',
  decalage_de_place_absent_de_la_ligne:
    'La dernière barre ne porte pas le décalage horaire de sa place : impossible de dire si elle est en cours.',
};
