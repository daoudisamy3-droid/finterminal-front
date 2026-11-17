// Libellés du profil de volatilité horaire (Risque, R48-2, back #361).
// Une amplitude par heure locale de la place, jamais un sens : la direction
// par case ne tient pas hors échantillon (back, Phase 0 R48-0 : 1 cotation sur 10).

export const INTRADAY_TITLE = 'Amplitude moyenne par heure de séance';
export const INTRADAY_INTRO =
  'De combien le cours bouge en moyenne pendant chaque heure de la séance, en heure locale de la place. C’est une taille de mouvement, jamais un sens : aucun signe, aucune heure désignée.';
export const INTRADAY_UNREACHABLE =
  'Le profil horaire n’a pas pu être lu (source de prix injoignable). Réessaie plus tard.';
export const INTRADAY_MALFORMED = 'Le profil horaire reçu est illisible : rien n’est affiché.';
export const INTRADAY_UNKNOWN_SHAPE = 'Forme de profil non reconnue :';
export const INTRADAY_UNKNOWN_STATISTIC = 'Statistique non reconnue :';
export const INTRADAY_SYMBOL_UNKNOWN = 'Titre inconnu de la source de prix.';

export const COLUMN_LABELS = {
  start: 'Heure locale',
  n: 'Observations',
  amplitude: 'Amplitude moyenne',
};

export const BADGES = {
  opening: 'ouverture',
  sessionLast: 'dernière case',
};

export const LAST_BUCKET_FALLBACK =
  'La dernière case peut couvrir moins d’une heure ; elle est servie telle quelle.';
export const GAP_LABEL = 'Saut entre deux séances (nuit ou week-end), à part des cases';
export const GAP_NOT_SERVED = 'Saut entre deux séances : non servi.';
export const NO_DROPPED = 'Aucune case retirée.';
export const DROPPED_REASONS = {
  below_min_observations: 'moins d’observations que le minimum',
};

// Mots de jugement ou de sens : la liste vit ici, le check la lit.
export const FORBIDDEN_INTRADAY_WORDS = [
  'meilleur', 'meilleure', 'pire', 'idéal', 'idéale', 'favorable', 'opportunité',
  'achat', 'acheter', 'vente', 'vendre', 'hausse', 'baisse', 'haussier', 'baissier',
  'signal', 'recommand', 'conseil', 'profitable', 'rentable',
];
