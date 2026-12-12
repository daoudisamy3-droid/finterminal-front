import { ExternalLink, Newspaper } from 'lucide-react';

import { LoadingSkeleton } from '../components/ui';
import FomcSection from '../components/news/FomcSection';
import VirtualList from '../components/virtual/VirtualList';
import MyTickersFilings from '../components/news/MyTickersFilings';
import MyTickersNews from '../components/news/MyTickersNews';
import MorningNote from '../components/news/MorningNote';
import Agenda from '../components/news/Agenda';
import {
  MARKET_NEWS_MALFORMED,
  MARKET_NEWS_NETWORK,
  MARKET_NEWS_SOURCE_LINE,
  MARKET_NEWS_TITLE,
  MARKET_NEWS_UNAVAILABLE,
  MARKET_NEWS_WINDOW_WARNING,
} from '../components/news/marketNewsLabels';
import { useMarketNews } from '../hooks/useMarketNews';
import {
  FEED_MALFORMED,
  FEED_OK,
  FEED_REFUSED,
  describeWindow,
  formatArticleAge,
  formatArticleDate,
  readMarketNews,
} from '../utils/marketNews';

/**
 * Page « Actualités générales du marché ».
 *
 * Le terminal n'avait aucun flux de marché général : toutes ses vues
 * d'actualité partaient d'un symbole. Celle-ci part du marché (back PR #148,
 * Finnhub « general »).
 *
 * ## CE QUE LA MESURE A DICTÉ DANS CETTE MISE EN PAGE
 *
 * Le back a mesuré que ce fil **n'est pas une édition du jour** : un appel
 * rend une centaine d'articles étalés sur près de quatre jours, dont une
 * poignée du jour courant. Trois conséquences visibles :
 *
 * 1. **Le bandeau de fenêtre est AFFICHÉ, pas caché.** Il nomme les deux
 *    bornes réelles du lot et son amplitude, lues dans `window`. Sans lui, une
 *    page d'actualités se lit comme « ce qui vient de se passer ».
 * 2. **Chaque carte porte sa date absolue autant que son âge.** « il y a
 *    3 heures » seul laisse croire à un fil continu ; « 01/10/2026 14:02 » dit
 *    la vérité d'un article de trois jours.
 * 3. **Aucun filtre « aujourd'hui », aucun regroupement, aucun classement.**
 *    Filtrer sur le jour viderait la page ; regrouper demanderait un axe que
 *    le payload ne porte pas.
 *
 * ## AUCUN CHIFFRE ÉCRIT EN DUR
 *
 * Tous les nombres de cet écran viennent du payload, à l'exécution. La règle
 * du projet veut qu'un chiffre servi ait sa mesure commitée ; le moyen le plus
 * simple de la tenir sur un front est de n'en écrire aucun.
 *
 * ## ZÉRO VERDICT
 *
 * Une actualité est une actualité. Aucun mot de jugement, aucune couleur
 * sémantique (ni `semantic-positive`, ni `semantic-negative`), aucune flèche,
 * aucun score. `npm run check:news` le vérifie mécaniquement sur ce fichier.
 *
 * ## DEUX SOUS-ONGLETS, DEUX REQUÊTES SÉPARÉES (F1-f-3)
 *
 * C'est l'ADRESSE qui choisit le bloc (`/actualites/fomc` → `panel: 'fomc'`,
 * manifest.js). Avant, les deux sous-onglets montaient la page entière : ouvrir
 * « Réunions du FOMC » lisait aussi le fil Finnhub, dont le quota est de 60
 * appels par minute. Le fil n'est plus demandé que sous « Marché ».
 * `check:route-coverage` lit les clés ci-dessous.
 *
 * ## MES TITRES ET DÉPÔTS (F2-i)
 *
 * Deux sous-onglets de plus, qui ne lisent ni le fil Finnhub ni les réunions :
 * le fil de chaque titre du lecteur, et les alertes de dépôt de ses positions
 * (`MyTickersNews`, `MyTickersFilings`). Ils ont leur propre titre : le bandeau
 * « fil général de Finnhub » serait faux au-dessus d'eux.
 */
const PANELS = [
  { key: 'marche', Panel: MarketFeed },
  { key: 'fomc', Panel: FomcSection },
  { key: 'mes-titres', Panel: MyTickersNews, title: 'Mes titres' },
  { key: 'depots', Panel: MyTickersFilings, title: 'Dépôts de mes positions' },
  { key: 'note', Panel: MorningNote, title: 'Note du matin' },
  { key: 'agenda', Panel: Agenda, title: 'Agenda' },
];

// `panel` : le bloc qu'ouvre l'adresse ; absent ou inconnu, le fil du marché.
export default function NewsPage({ panel = 'marche' }) {
  const { Panel, title } = PANELS.find((p) => p.key === panel) ?? PANELS[0];

  return (
    <div className="px-4 py-6 sm:p-6">
      <div className="max-w-4xl mx-auto">
        <header className="mb-4">
          <h1 className="text-[24px] font-semibold tracking-tight">
            {title ?? MARKET_NEWS_TITLE}
          </h1>
          {!title && (
            <p className="text-sm text-text-secondary mt-1">
              {MARKET_NEWS_SOURCE_LINE}
            </p>
          )}
        </header>

        <Panel />
      </div>
    </div>
  );
}

/** Le fil Finnhub et ses quatre états : sa seule requête vit ici. */
function MarketFeed() {
  const { data, isLoading, isError } = useMarketNews();
  const feed = isError ? null : readMarketNews(data);

  return (
    <>
      {isLoading && <FeedSkeleton />}

      {!isLoading && isError && <Refusal {...MARKET_NEWS_NETWORK} />}

      {!isLoading && !isError && feed.status === FEED_MALFORMED && (
        <Refusal {...MARKET_NEWS_MALFORMED} />
      )}

      {!isLoading && !isError && feed.status === FEED_REFUSED && (
        <Refusal
          {...(MARKET_NEWS_UNAVAILABLE[feed.reason] ||
            MARKET_NEWS_UNAVAILABLE.unknown_reason)}
          code={feed.servedReason}
        />
      )}

      {!isLoading && !isError && feed.status === FEED_OK && (
        <Feed feed={feed} />
      )}
    </>
  );
}

function FeedSkeleton() {
  return (
    <div className="space-y-3">
      {[1, 2, 3, 4, 5].map((i) => (
        <LoadingSkeleton key={i} className="h-24" />
      ))}
    </div>
  );
}

/**
 * Un refus NOMMÉ, jamais un « données indisponibles » générique.
 *
 * Le back a rendu ses quatre raisons disjointes exprès ; les aplatir ici sous
 * un libellé unique annulerait ce travail à la dernière étape. Le code servi
 * est affiché en petit, pour qu'un refus non traduit reste diagnosticable.
 */
function Refusal({ title, detail, code }) {
  return (
    <div className="border border-dashed border-border rounded-card p-6 text-center">
      <Newspaper
        size={24}
        strokeWidth={1.2}
        className="text-text-tertiary mx-auto mb-2"
      />
      <p className="text-base font-semibold text-text-primary">{title}</p>
      <p className="text-sm text-text-secondary mt-1 max-w-prose mx-auto">
        {detail}
      </p>
      {code && (
        <p className="text-xxs font-mono text-text-tertiary mt-3 break-all">
          {code}
        </p>
      )}
    </div>
  );
}

function Feed({ feed }) {
  const window = describeWindow(feed.window);

  return (
    <>
      {/* Le bandeau qui empêche le seul contresens possible. */}
      <div className="border border-border rounded-card bg-bg-card p-3 mb-4">
        <p className="text-sm text-text-secondary">
          {MARKET_NEWS_WINDOW_WARNING}
        </p>
        {window && (
          <p className="text-xs text-text-tertiary mt-1.5">
            {window.sameDay ? (
              <>
                Lot servi : {feed.servedCount} articles du {window.newest}
              </>
            ) : (
              <>
                Lot servi : {feed.servedCount} articles publiés entre le{' '}
                {window.oldest} et le {window.newest}
                {window.span ? <> — amplitude {window.span}</> : null}
              </>
            )}
          </p>
        )}
      </div>

      {/* F4-d : au-delà de 50 articles (le lot servi en compte 100), seules
          les cartes visibles sont montées, dans l'ordre servi. */}
      <VirtualList
        items={feed.articles}
        getKey={(article) => article.id}
        renderItem={(article) => <ArticleCard article={article} />}
        className="space-y-3 list-none p-0 m-0"
        gap={12}
        estimateSize={140}
        ariaLabel="Articles du fil du marché"
      />

      {/* La note du back, servie telle quelle : elle porte les mesures. */}
      {feed.note && (
        <p className="text-xxs text-text-tertiary mt-6 leading-relaxed">
          {feed.note}
        </p>
      )}
    </>
  );
}

/**
 * Une carte, un lien externe.
 *
 * C'est une vraie balise `<a>` et non un `onClick` + `window.open` : le lien
 * est alors ouvrable au clic du milieu, copiable, et lisible par un lecteur
 * d'écran. `rel="noopener noreferrer"` va avec `target="_blank"`.
 *
 * La mise en page passe en colonne sous `sm` : la vignette et le texte côte à
 * côte à 400 px de large pousseraient le titre dans une gouttière de deux mots
 * de large. Aucune grille de 12 colonnes ici — 330 px de gouttières pour
 * 255 px disponibles ont déjà coûté un débordement de 69 px sur ce dépôt.
 */
function ArticleCard({ article }) {
  const date = formatArticleDate(article.publishedAt);
  const age = formatArticleAge(article.publishedAt);

  return (
    <a
      href={article.url}
      target="_blank"
      rel="noopener noreferrer"
      className="group block bg-bg-card border border-border rounded-card p-4 hover:bg-bg-hover hover:border-border-hover transition-colors"
    >
      <div className="flex flex-col sm:flex-row gap-3 sm:gap-4">
        {article.image && (
          <div className="flex-shrink-0 w-full sm:w-28 h-32 sm:h-20 rounded overflow-hidden bg-bg-hover border border-border">
            <img
              src={article.image}
              alt=""
              loading="lazy"
              className="w-full h-full object-cover"
              onError={(e) => {
                e.currentTarget.style.display = 'none';
              }}
            />
          </div>
        )}

        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mb-1.5">
            {article.sourceName && (
              <span className="text-xxs uppercase tracking-wider text-text-secondary font-semibold">
                {article.sourceName}
              </span>
            )}
            {date && (
              <span className="text-xxs text-text-tertiary font-mono">
                {date}
              </span>
            )}
            {age && <span className="text-xxs text-text-tertiary">({age})</span>}
          </div>

          <h2 className="text-base font-semibold text-text-primary mb-1.5 break-words">
            {article.headline}
          </h2>

          {article.summary && (
            <p className="text-sm text-text-secondary mb-2 break-words">
              {article.summary}
            </p>
          )}

          {article.host && (
            <span className="inline-flex items-center gap-1 text-xxs text-text-tertiary">
              <ExternalLink size={11} strokeWidth={1.5} />
              <span className="font-mono truncate">{article.host}</span>
            </span>
          )}
        </div>
      </div>
    </a>
  );
}
