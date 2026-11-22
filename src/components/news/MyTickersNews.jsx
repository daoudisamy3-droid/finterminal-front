import { Link } from 'react-router-dom';
import { usePortfolioSummary } from '../../hooks/usePortfolioSummary';
import { useWatchlist } from '../../hooks/useWatchlist';
import { tickerNewsFullQuery } from '../../hooks/useTickerNewsFull';
import { useProgressiveTickerQueries } from '../../hooks/useProgressiveTickerQueries';
import { myTickers, progressLabel } from '../../utils/myTickers';
import { tickerNewsView } from '../../utils/tickerNews';
import { DataUnavailable, LoadingSkeleton } from '../ui';
import NewsCard from './NewsCard';
import {
  EMPTY_READ_TEXT,
  NONE_ATTACHED_TEXT,
  NO_SOURCE_UNEXPLAINED,
  SOURCE_EMPTY_TEXT,
  TICKER_NEWS_MALFORMED,
  UNKNOWN_CODE,
} from './tickerNewsLabels';

// Articles montrés par titre ; le fil complet reste dans la fiche.
const ARTICLES_PER_TICKER = 5;

const ORIGIN_LABELS = { position: 'Position', watchlist: 'Liste de suivi' };

// Un corps servi mais illisible est affiché en échec : il compte en erreur.
const unreadable = (r) => r?.isSuccess && tickerNewsView(r.data)?.state === 'malformed';

/**
 * Actualités › Mes titres (F2-i, tâche 10 du lot 2 du labo) : le fil de chaque
 * position puis de chaque titre suivi, un groupe par titre dans l'ordre de
 * `myTickers`.
 *
 * Le back n'a pas de route agrégée : un appel `/ticker/{s}/news` par titre, 4
 * au plus à la fois (`useProgressiveTickerQueries`), avec les options du fil de
 * la fiche — même clé, même `staleTime`, donc le même cache. Chaque groupe
 * s'affiche dès que sa réponse arrive ; un titre en panne le dit dans son
 * groupe et n'arrête pas les autres.
 *
 * Un article est un article : aucun classement, aucun regroupement par thème,
 * aucune couleur de gain ou de perte. L'ordre est celui que la route sert
 * (`tickerNewsView` ne trie rien), et chaque carte porte sa date absolue à côté
 * de son âge.
 */
export default function MyTickersNews() {
  const summary = usePortfolioSummary();
  const watchlist = useWatchlist();

  const loading = summary.isLoading || watchlist.isLoading;
  const bothFailed = !loading && summary.isError && watchlist.isError;
  const tickers = loading || bothFailed ? [] : myTickers(summary.data, watchlist.data);

  return (
    <div className="space-y-4" data-testid="mes-titres">
      <p className="text-sm text-text-secondary">
        Les actualités de tes positions, puis de ta liste de suivi — un appel par titre, quatre à la fois.
      </p>

      {loading && <LoadingSkeleton className="h-28" />}

      {bothFailed && (
        <DataUnavailable reason="Le portefeuille et la liste de suivi n’ont pas pu être lus : la liste des titres est inconnue." />
      )}

      {!loading && !bothFailed && (
        <>
          {summary.isError && (
            <p className="text-xs text-text-secondary">
              Le portefeuille n’a pas pu être lu : seuls les titres suivis sont listés.
            </p>
          )}
          {watchlist.isError && (
            <p className="text-xs text-text-secondary">
              La liste de suivi n’a pas pu être lue : seules les positions sont listées.
            </p>
          )}
          {tickers.length === 0 ? (
            <p className="text-sm text-text-secondary border border-dashed border-border rounded-card px-4 py-6 text-center">
              Aucune position ni liste de suivi
            </p>
          ) : (
            <TickerGroups tickers={tickers} />
          )}
        </>
      )}
    </div>
  );
}

function TickerGroups({ tickers }) {
  const { results, loaded, total, errors } = useProgressiveTickerQueries(
    tickers.map((t) => t.symbol),
    tickerNewsFullQuery
  );
  const failed = errors + results.filter(unreadable).length;

  return (
    <>
      <p
        data-testid="tickers-counter"
        className="text-xxs uppercase tracking-wider text-text-tertiary font-mono font-tabular"
      >
        {progressLabel(loaded, total, failed)}
      </p>
      <div className="space-y-6">
        {tickers.map((t, i) => (
          <TickerNewsGroup key={t.symbol} ticker={t} result={results[i]} />
        ))}
      </div>
    </>
  );
}

function TickerNewsGroup({ ticker, result }) {
  const { symbol, origin } = ticker;
  return (
    <section data-testid="ticker-news-group" data-symbol={symbol} className="space-y-3">
      <div className="flex items-baseline gap-2 flex-wrap border-b border-border pb-1">
        <Link
          to={`/actions/${encodeURIComponent(symbol)}/evenements/actualites`}
          className="font-mono text-sm font-semibold text-text-primary hover:underline"
        >
          {symbol}
        </Link>
        <span className="text-xxs uppercase tracking-wider text-text-tertiary">{ORIGIN_LABELS[origin]}</span>
      </div>
      <GroupBody symbol={symbol} result={result} />
    </section>
  );
}

function Line({ children }) {
  return <p className="text-xs text-text-secondary leading-relaxed">{children}</p>;
}

function GroupBody({ symbol, result }) {
  if (!result || (result.isPending && result.fetchStatus === 'idle')) {
    return <p className="text-xs text-text-tertiary">En attente : quatre titres sont lus à la fois.</p>;
  }
  if (result.isPending) return <LoadingSkeleton className="h-20" />;

  const view = result.isError ? null : tickerNewsView(result.data);
  // Un refus de couverture est une RÉPONSE : sa phrase, telle que servie.
  if (view?.state === 'refused') {
    return <Line>{view.detail ?? 'Refus sans motif servi.'}</Line>;
  }
  if (result.isError || !view || view.state === 'malformed') {
    const status = result.error?.response?.status;
    const served = result.error?.response?.data?.detail;
    return (
      <Line>
        Les actualités de {symbol} n’ont pas pu être chargées
        {status ? ` (HTTP ${status})` : ''}. Les autres titres ne sont pas concernés.
        {view?.state === 'malformed' ? ` ${TICKER_NEWS_MALFORMED}` : ''}
        {typeof served === 'string' && served ? ` Le back répond : « ${served} ».` : ''}
      </Line>
    );
  }
  if (view.state === 'no_source') {
    return (
      <Line>
        {view.reasonText ?? NO_SOURCE_UNEXPLAINED}
        {view.reasonCode && !view.reasonText && (
          <>
            {' '}
            {UNKNOWN_CODE} <span className="font-mono">{view.reasonCode}</span>
          </>
        )}
      </Line>
    );
  }
  if (view.state === 'empty_read') return <Line>{EMPTY_READ_TEXT}</Line>;
  if (view.state === 'unknown_status') {
    return (
      <Line>
        {UNKNOWN_CODE} <span className="font-mono">{view.statusCode}</span>
      </Line>
    );
  }
  if (view.state === 'none_attached') return <Line>{NONE_ATTACHED_TEXT}</Line>;
  if (view.state === 'source_empty') return <Line>{SOURCE_EMPTY_TEXT}</Line>;
  if (view.articles.length === 0) {
    return <Line>Aucun article servi avec un titre et un lien.</Line>;
  }

  const shown = view.articles.slice(0, ARTICLES_PER_TICKER);
  const rest = view.articles.length - shown.length;
  return (
    <div className="space-y-3">
      {view.nameSearch && (
        <p className="text-xxs text-text-tertiary">
          Trouvés par la recherche Yahoo sur le nom{' '}
          <span className="font-mono">« {view.nameSearch.query ?? '—'} »</span> : chaque carte dit comment
          l’article a été rattaché, la fiche détaille la recherche.
        </p>
      )}
      <ul className="space-y-3 list-none p-0 m-0">
        {shown.map((item) => (
          <li key={item.key}>
            <NewsCard news={item} />
          </li>
        ))}
      </ul>
      {rest > 0 && (
        <p className="text-xxs text-text-tertiary">
          {rest} autre{rest > 1 ? 's' : ''} article{rest > 1 ? 's' : ''} dans la fiche.
        </p>
      )}
    </div>
  );
}
