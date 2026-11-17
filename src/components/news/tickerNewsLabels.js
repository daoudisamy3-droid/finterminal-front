// Libellés du fil d'actualités de la fiche (News & Filings › Actualités, R46-2,
// back #358). Un code servi inconnu n'a PAS de phrase ici : il s'affiche tel
// quel, jamais remplacé par une phrase devinée.

export const TICKER_NEWS_TITLE = 'Actualités récentes';

// Les quatre raisons servies quand aucun article n'est rendu
// (`name_search_unavailable_reason`, avec `source: "none"`). Seule la panne de
// Yahoo se réessaie : les trois autres sont des réponses.
export const NO_SOURCE_REASONS = {
  not_attempted:
    'Ni Finnhub ni FMP n’ont servi d’article pour ce titre. La recherche par le nom de la société ne sert qu’aux cotations hors des États-Unis.',
  name_unavailable:
    'Yahoo ne sert pas le nom de la société : la recherche par le nom n’a pas pu partir. Ce n’est pas une absence d’articles.',
  not_found_by_source:
    'Yahoo ne connaît pas ce symbole : aucune recherche par le nom n’a été faite.',
  source_unavailable:
    'La recherche Yahoo n’a pas répondu : rien n’est affiché, ce qui ne veut pas dire qu’il n’existe pas d’article. Réessayer plus tard.',
};
export const RETRYABLE_REASONS = ['source_unavailable'];

// Corps d'avant #358 (clé absente) : on ne sait pas pourquoi rien n'est venu.
export const NO_SOURCE_UNEXPLAINED = 'Aucune source n’a servi d’article pour ce titre.';

// Le 200 vide de Yahoo : mesuré au back (R46-0b §5.2), la même requête a rendu
// 0 article puis 50 quarante secondes plus tard. Jamais lu comme une absence.
export const EMPTY_READ_TITLE = 'Lecture vide de Yahoo';
export const EMPTY_READ_TEXT =
  'La recherche a répondu sans aucun article. Une lecture vide n’est pas une absence d’articles : la même recherche peut en rendre à la lecture suivante.';

export const NONE_ATTACHED_TEXT =
  'Aucun des articles lus n’est étiqueté à cette cotation ni ne porte le nom de la société dans son titre : ils sont écartés, rien n’est affiché.';

export const SOURCE_EMPTY_TEXT = 'La source a répondu avec une liste vide.';
export const TICKER_NEWS_UNREACHABLE = 'Actualités indisponibles';
export const TICKER_NEWS_MALFORMED =
  'Réponse illisible : on ne sait pas ce que la source a servi, rien n’est affiché.';
export const RETRY_LABEL = 'Relire';
export const UNKNOWN_CODE = 'Code servi :';

export const SOURCE_LABELS = {
  finnhub: 'Finnhub',
  fmp: 'FMP',
  yahoo_search: 'recherche Yahoo par le nom',
};

export const NAME_FIELD_LABELS = {
  longName: 'nom long',
  shortName: 'nom court',
};

// Comment l'article a été rattaché à la cotation. « Rattaché » ne dit jamais
// de quoi parle l'article : seulement où Yahoo l'a rangé, ou ce que dit son titre.
export const ATTACHMENT_LABELS = {
  tag: 'étiqueté à la cotation',
  name: 'nom dans le titre',
  both: 'étiqueté · nom dans le titre',
};

export const ATTACHMENT_EXPLAINED =
  'Un article est rattaché quand Yahoo l’a étiqueté à cette cotation, ou quand le nom de la société figure dans son titre. Ça ne dit pas de quoi parle l’article : une revue de marché étiquetée peut ne citer la société qu’en passant.';

// Mots interdits dans ce qui atteint l'écran (vérifiés par
// `check:ticker-news`, commentaires retirés).
export const FORBIDDEN_TICKER_NEWS_WORDS = [
  'aucune actualité',
  'porte sur',
  'concerne',
  'pertinent',
  'pertinence',
  'sentiment',
  'positif',
  'positive',
  'négatif',
  'négative',
  'haussier',
  'baissier',
  'signal',
  'acheter',
  'vendre',
  'recommandation',
  'favorable',
  'défavorable',
  'alerte',
  'important',
];
