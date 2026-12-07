// Libellés des bougies d'une semaine et d'un mois (F95).
export const LONG_LABELS = {
  week: 'Semaine',
  month: 'Mois',
  masked:
    'Moyennes mobiles, Bollinger, RSI, MACD et profil de volume sont calculés sur les séances quotidiennes : ils sont masqués sur les bougies',
  adjusted: 'Cours ajustés des dividendes, comme les bougies quotidiennes.',
  adjustmentAbsent: 'Règle d’ajustement des prix non servie : la base des cours n’est pas connue.',
  adjustmentUnknown: 'Règle d’ajustement des prix servie sous un code inconnu :',
  partialMark: 'Bougie grisée : en cours.',
  corrections:
    'avec un prix repris des séances quotidiennes (absent, à 0, ou compté sur un jour férié chez la source)',
  gaps: 'sans tous ses prix, place laissée vide (en ligne ou en aire, la clôture reste tracée si elle est servie)',
};

// Champs de `corrected_fields`, dans l'ordre d'une bougie.
export const PRICE_FIELDS = [
  ['Open', 'ouverture'],
  ['High', 'plus haut'],
  ['Low', 'plus bas'],
  ['Close', 'clôture'],
];
