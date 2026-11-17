// Libellés du bloc « Consultés aussi par les lecteurs de Yahoo » de
// Valorisation (R37-2, back #345).
//
// Ce n'est PAS une liste de pairs : mesuré au back (R37-0, 18 titres), XOM
// renvoie vers JNJ, WMT, PG — un comportement de lecteurs, pas une industrie.
// Le bloc vit donc à côté de « Comparaison aux pairs », jamais dedans, et ne
// se mêle à aucun de ses calculs.

export const ALSO_VIEWED_TITLE = 'Consultés aussi par les lecteurs de Yahoo';

export const ALSO_VIEWED_SUBTITLE =
  'Ce n’est pas une liste de pairs : ce sont les titres que les lecteurs de cette fiche sur Yahoo ont aussi consultés.';

export const ALSO_VIEWED_UNREACHABLE =
  'Yahoo n’a pas répondu : la liste n’a pas pu être lue pour l’instant.';

// Symbole inconnu de Yahoo (404 `data_unavailable`) : une réponse, pas une panne.
export const ALSO_VIEWED_UNKNOWN = 'Yahoo ne connaît pas ce symbole : aucune liste à montrer.';

// Titre connu, liste vide (jamais observé sur 18 titres, nommé à part).
export const ALSO_VIEWED_REASONS = {
  no_recommendation: 'Yahoo connaît ce titre mais ne sert aucun titre consulté aussi.',
};

export const ALSO_VIEWED_UNKNOWN_REASON = 'Liste vide, raison non traduite :';

export const ALSO_VIEWED_MALFORMED = 'Réponse illisible : la liste n’est pas montrée.';

export const COLUMN_LABELS = {
  rank: 'Rang',
  symbol: 'Symbole',
  name: 'Société',
  sector: 'Secteur',
  industry: 'Industrie',
  country: 'Pays',
};

// `in_universe: false` : le symbole n'est pas dans notre base de titres. Ses
// champs sont `null` et rien n'est deviné à leur place.
export const OUTSIDE_UNIVERSE = 'hors de notre base de titres';

export const RANKING_LABELS = {
  yahoo_order_rank_only:
    'Le rang est l’ordre servi par Yahoo. Le score qui l’accompagne n’est pas relayé : sa signification n’est pas documentée.',
};

export const SOURCE_KIND_LABELS = {
  unofficial_yahoo_internal_api: 'API interne de Yahoo, non documentée',
};

// Mots de jugement interdits dans ce bloc (`check:also-viewed`). « pairs »
// n'y est pas : il n'apparaît que dans la négation du sous-titre, et le check
// l'y épingle.
export const FORBIDDEN_ALSO_VIEWED_WORDS = [
  'concurrent',
  'concurrents',
  'concurrence',
  'rival',
  'rivaux',
  'similaire',
  'similaires',
  'semblable',
  'acheter',
  'vendre',
  'recommandé',
  'recommandés',
  'attractif',
  'favorable',
  'défavorable',
  'meilleur',
  'meilleurs',
  'populaire',
  'tendance',
  'solide',
  'risqué',
  'sûr',
  'bon',
  'mauvais',
  'halal',
  'haram',
];
