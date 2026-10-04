/**
 * Libellés du fil « Actualités générales du marché ».
 *
 * Une table à part du composant, comme `energyLabels.js`, `benchmarkLabels.js`
 * et `peers/labels.js` : c'est elle que `check:news` grep pour les mots de
 * jugement, et elle est lisible sans ouvrir le JSX.
 *
 * ## LES QUATRE REFUS SONT TRADUITS, ET ILS NE DISENT PAS LA MÊME CHOSE
 *
 * C'est tout l'intérêt de cette table. Le back les a rendus disjoints
 * (back PR #148) pour qu'un quota dépassé ne se lise pas « pas d'actualité
 * aujourd'hui ». Les aplatir ici sous un « Données indisponibles » unique
 * annulerait ce travail à la dernière étape.
 *
 * `retryable` dit si redemander a un sens, et il ne sert QU'À choisir le
 * libellé — aucun réessai automatique n'est câblé : React Query retenterait
 * une API qui vient de dire « trop d'appels ».
 */

export const MARKET_NEWS_UNAVAILABLE = {
  finnhub_key_missing: {
    title: 'Clé Finnhub absente',
    detail:
      "Le serveur n'a aucune clé Finnhub configurée : aucun appel n'a été " +
      'tenté. Ce fil reste vide jusqu’à ce que la variable soit posée.',
    retryable: false,
  },
  finnhub_rate_limited: {
    title: 'Plafond d’appels Finnhub atteint',
    detail:
      'Le quota par minute de la source est épuisé. Ce n’est pas une absence ' +
      'd’actualité : le compteur se vide en moins d’une minute, et la page ' +
      'se remplira au prochain chargement.',
    retryable: true,
  },
  finnhub_unavailable: {
    title: 'Source injoignable',
    detail:
      'Finnhub n’a pas répondu (réseau, clé refusée ou erreur serveur). Le ' +
      'fil est inconnu, pas vide.',
    retryable: true,
  },
  source_returned_empty: {
    title: 'La source n’a rien renvoyé',
    detail:
      'Finnhub a répondu correctement et n’a servi aucun article exploitable. ' +
      'Cas jamais observé lors des relevés : il est affiché tel quel plutôt ' +
      'que confondu avec une panne.',
    retryable: true,
  },
  unknown_reason: {
    title: 'Refus non traduit',
    detail:
      'Le serveur a refusé en nommant une raison que cette page ne connaît ' +
      'pas encore. Le code servi est affiché tel quel, sans interprétation.',
    retryable: false,
  },
};

/** Le payload n'a ni refus, ni bloc exploitable : on ne sait pas. */
export const MARKET_NEWS_MALFORMED = {
  title: 'Réponse inexploitable',
  detail:
    'Le serveur a répondu sans refus nommé et sans fil lisible. Rien n’est ' +
    'affiché plutôt qu’une liste vide, qui se lirait comme « aucune ' +
    'actualité ».',
  retryable: true,
};

/** La page n'a pas pu joindre le serveur FinTerminal lui-même. */
export const MARKET_NEWS_NETWORK = {
  title: 'Serveur FinTerminal injoignable',
  detail:
    'La requête n’a pas abouti. L’état du fil est inconnu — il n’est pas vide.',
  retryable: true,
};

/**
 * Ce que la page dit de sa source, en une phrase, SANS aucun chiffre écrit en
 * dur : tous les nombres affichés viennent du payload à l'exécution.
 *
 * La règle du projet est qu'un chiffre servi doit avoir sa mesure commitée. Le
 * moyen le plus simple de la tenir sur un front est de n'en écrire aucun.
 */
export const MARKET_NEWS_SOURCE_LINE =
  'Fil « general » de Finnhub, servi sans classement ni résumé reformulé.';

/**
 * L'avertissement de fenêtre, celui qui empêche le seul contresens possible.
 *
 * Il est AFFICHÉ, pas caché dans une infobulle : le back a mesuré que ce fil
 * mélange plusieurs jours d'articles, et une page d'actualités se lit par
 * défaut comme « ce qui vient de se passer ».
 */
export const MARKET_NEWS_WINDOW_WARNING =
  'Ce fil n’est pas une édition du jour : la source mélange plusieurs jours ' +
  'de publications. Chaque article porte sa date.';

export const MARKET_NEWS_TITLE = 'Actualités générales du marché';
