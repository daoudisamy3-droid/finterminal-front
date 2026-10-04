/**
 * Logique pure du fil « Actualités générales du marché ».
 *
 * Le dépôt n'a pas de lanceur de tests et aucune dépendance de rendu React
 * n'est installée : la logique vit donc ici, en fonctions PURES, comme
 * `sector.js`, `energy.js` et `benchmarkComposition.js`. Le composant n'est
 * qu'un rendu au-dessus, et `npm run check:news` vérifie CE fichier.
 *
 * ## CE QUE LE BACK SERT, ET LE SEUL CONTRESENS POSSIBLE
 *
 * `GET /api/v1/markets/news` rend `{source, data, cached, unavailable_reason}`.
 * Le back a mesuré (back PR #148, `docs/phase0/market-news.md`) que le fil
 * Finnhub « general » **n'est pas une édition du jour** : un appel rend
 * 100 articles étalés sur près de quatre jours, dont une poignée seulement du
 * jour courant. Toute la mise en forme d'ici en découle :
 *
 * - **aucun filtre « aujourd'hui »** — il viderait la page ;
 * - chaque article porte sa date ABSOLUE autant que son âge relatif. « il y a
 *   3 heures » seul laisse croire à un fil continu ; « 01/10/2026 » dit la
 *   vérité d'un article de trois jours ;
 * - l'amplitude du lot est affichée, lue dans `window` — jamais recalculée en
 *   dur ici, et jamais écrite comme une constante : les chiffres de cette page
 *   viennent du payload, à l'exécution.
 *
 * ## UNE LISTE VIDE N'EXISTE PAS DANS CE CONTRAT
 *
 * Le back ne rend JAMAIS `data: []`. Soit il sert un lot, soit il refuse avec
 * `data: null` et un `unavailable_reason` nommé parmi quatre. C'est
 * `readMarketNews` qui tient cette distinction, et c'est tout son intérêt :
 * confondre « quota dépassé » avec « pas d'actualité » est exactement le faux
 * vert que ce projet démonte partout.
 *
 * ## ZÉRO VERDICT
 *
 * Une actualité est une actualité, pas un signal. Aucun mot de jugement,
 * aucune couleur sémantique, aucune flèche de tendance, aucun classement,
 * aucun regroupement par thème. `check:news` grep les mots interdits dans ce
 * fichier, dans la table de libellés et dans le JSX de la page.
 */

import { format as fnsFormat, parseISO } from 'date-fns';
import { fr } from 'date-fns/locale';

import { formatRelativeTime } from './date.js';

/** Les quatre refus du back, nommés et disjoints. */
export const MARKET_NEWS_REASONS = [
  'finnhub_key_missing',
  'finnhub_rate_limited',
  'finnhub_unavailable',
  'source_returned_empty',
];

/** Les trois états que la vue peut connaître. Aucun autre. */
export const FEED_OK = 'ok';
export const FEED_REFUSED = 'refused';
export const FEED_MALFORMED = 'malformed';

/**
 * Un `unavailable_reason` que le front ne connaît pas.
 *
 * Il ne se confond ni avec un refus connu, ni avec un succès : le back peut
 * gagner une cinquième raison avant que ce fichier ne la traduise, et dans ce
 * cas la page doit dire « refus non traduit » plutôt que d'afficher le code
 * machine comme si c'était une phrase.
 */
export const UNKNOWN_REASON = 'unknown_reason';

/**
 * L'enveloppe du back -> l'état de la vue.
 *
 * Ne JAMAIS déduire l'état de la longueur de `articles` : `data: null` et
 * `articles: []` sont deux choses différentes, et la seconde n'est pas servie.
 */
export function readMarketNews(payload) {
  if (!payload || typeof payload !== 'object') {
    return { status: FEED_MALFORMED, reason: null };
  }

  const reason = payload.unavailable_reason;
  if (reason) {
    return {
      status: FEED_REFUSED,
      reason: MARKET_NEWS_REASONS.includes(reason) ? reason : UNKNOWN_REASON,
      servedReason: reason,
    };
  }

  const data = payload.data;
  if (!data || typeof data !== 'object' || !Array.isArray(data.articles)) {
    // Un payload sans refus ET sans bloc exploitable est MALFORMÉ, pas vide :
    // on ne sait pas ce qui s'est passé, et le dire est plus honnête que
    // d'afficher « aucune actualité ».
    return { status: FEED_MALFORMED, reason: null };
  }

  const articles = data.articles.map(readArticle).filter(Boolean);
  return {
    status: FEED_OK,
    reason: null,
    articles,
    // `count` vient du back, `articles.length` de ce qui a survécu à la
    // lecture. Les DEUX sont exposés : s'ils divergent, la page peut le dire
    // au lieu d'afficher un total qui ne correspond pas à la liste.
    servedCount: typeof data.count === 'number' ? data.count : articles.length,
    returnedBySource:
      typeof data.returned_by_source === 'number' ? data.returned_by_source : null,
    droppedByBack: typeof data.dropped === 'number' ? data.dropped : null,
    duplicatesRemoved:
      typeof data.duplicates_removed === 'number' ? data.duplicates_removed : null,
    window: readWindow(data.window),
    note: typeof data.note === 'string' ? data.note : null,
    cached: payload.cached === true,
    source: typeof payload.source === 'string' ? payload.source : null,
  };
}

/**
 * Un article servi -> un article affichable, ou `null`.
 *
 * Les trois champs obligatoires sont les mêmes que côté back (`url`,
 * `headline`, `published_at`) : la garde est répétée ici parce qu'un front qui
 * fait confiance au back sur ce point affiche une carte sans lien le jour où le
 * contrat bouge.
 */
export function readArticle(item) {
  if (!item || typeof item !== 'object') return null;
  const { url, headline, published_at: publishedAt } = item;
  if (!url || !headline || !publishedAt) return null;
  const date = parseISO(publishedAt);
  if (Number.isNaN(date.getTime())) return null;

  return {
    id: item.id ?? url,
    headline,
    url,
    publishedAt,
    date,
    sourceName: item.source_name || null,
    category: item.category || null,
    summary: item.summary || null,
    image: item.image || null,
    host: articleHost(url),
  };
}

/** `window` du back -> bornes lisibles, ou des `null` qui subsistent. */
export function readWindow(window) {
  const empty = { oldest: null, newest: null, spanHours: null };
  if (!window || typeof window !== 'object') return empty;
  const { oldest_published_at: oldest, newest_published_at: newest } = window;
  return {
    oldest: oldest || null,
    newest: newest || null,
    spanHours:
      typeof window.span_hours === 'number' && Number.isFinite(window.span_hours)
        ? window.span_hours
        : null,
  };
}

/** Le domaine du lien, sans `www.`. Jamais une exception sur une URL tordue. */
export function articleHost(url) {
  if (!url || typeof url !== 'string') return null;
  try {
    return new URL(url).hostname.replace(/^www\./, '') || null;
  } catch {
    return null;
  }
}

/**
 * Date FR complète : `04/10/2026 17:53`.
 *
 * La minute est affichée, et ce n'est pas un détail : sur un fil dont l'écart
 * médian entre deux publications se compte en minutes, deux articles du même
 * jour ne se distinguent que par elle.
 */
export function formatArticleDate(value) {
  if (!value) return null;
  const d = typeof value === 'string' ? parseISO(value) : value;
  if (!d || Number.isNaN(d.getTime())) return null;
  return fnsFormat(d, 'dd/MM/yyyy HH:mm', { locale: fr });
}

/** `04/10/2026`, pour les bornes de la fenêtre. */
export function formatArticleDay(value) {
  if (!value) return null;
  const d = typeof value === 'string' ? parseISO(value) : value;
  if (!d || Number.isNaN(d.getTime())) return null;
  return fnsFormat(d, 'dd/MM/yyyy', { locale: fr });
}

/** L'âge relatif, par la convention FR déjà dans le dépôt (`utils/date.js`). */
export function formatArticleAge(value) {
  if (!value) return null;
  const age = formatRelativeTime(value);
  return age === '—' ? null : age;
}

/**
 * L'amplitude du lot, en français, lue dans `window`.
 *
 * Rend `null` quand la fenêtre n'est pas servie — la page omet alors la phrase
 * au lieu d'écrire « amplitude inconnue », qui occupe une ligne pour ne rien
 * dire.
 */
export function describeWindow(window) {
  if (!window || window.spanHours === null) return null;
  const oldest = formatArticleDay(window.oldest);
  const newest = formatArticleDay(window.newest);
  if (!oldest || !newest) return null;
  return {
    oldest,
    newest,
    span: formatSpanHours(window.spanHours),
    sameDay: oldest === newest,
  };
}

/**
 * Durée en heures -> texte FR. Au-delà de 48 h, les jours parlent mieux : une
 * amplitude de « 92,6 heures » demande une division mentale pour comprendre
 * qu'il s'agit de presque quatre jours, et c'est précisément le fait que la
 * page doit rendre évident.
 */
export function formatSpanHours(hours) {
  if (typeof hours !== 'number' || !Number.isFinite(hours) || hours < 0) return null;
  if (hours < 1) {
    const minutes = Math.round(hours * 60);
    return `${minutes} min`;
  }
  if (hours < 48) return `${frNumber(hours, 1)} h`;
  return `${frNumber(hours / 24, 1)} jours`;
}

/** Nombre à la française : séparateur décimal virgule, pas de point. */
export function frNumber(value, digits = 1) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  return value.toFixed(digits).replace('.', ',');
}

/**
 * Le lot est-il dominé par des articles qui ne sont pas du jour ?
 *
 * Mesuré côté back : 3 articles sur 100 avaient moins de 24 heures. La page ne
 * CALCULE donc pas une fraîcheur qu'elle afficherait comme une qualité — elle
 * compte, et laisse le lecteur conclure. Aucune couleur, aucun seuil, aucun
 * jugement : un entier et une date.
 *
 * `now` est injecté pour que le contrôle soit reproductible : une fonction qui
 * lit l'horloge n'est pas testable.
 */
export function countPublishedSince(articles, now, hours = 24) {
  if (!Array.isArray(articles) || !(now instanceof Date)) return null;
  const floor = now.getTime() - hours * 3600 * 1000;
  return articles.filter(
    (a) => a && a.date instanceof Date && a.date.getTime() >= floor
  ).length;
}
