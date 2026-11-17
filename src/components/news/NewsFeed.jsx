import { Search } from 'lucide-react';
import { useTickerNewsFull } from '../../hooks/useTickerNewsFull';
import { LoadingSkeleton, DataUnavailable } from '../ui';
import { tickerNewsView } from '../../utils/tickerNews';
import NewsCard from './NewsCard';
import {
  ATTACHMENT_EXPLAINED,
  EMPTY_READ_TEXT,
  EMPTY_READ_TITLE,
  NONE_ATTACHED_TEXT,
  NO_SOURCE_UNEXPLAINED,
  RETRY_LABEL,
  SOURCE_EMPTY_TEXT,
  TICKER_NEWS_MALFORMED,
  TICKER_NEWS_TITLE,
  TICKER_NEWS_UNREACHABLE,
  UNKNOWN_CODE,
} from './tickerNewsLabels';

/**
 * Fil d'actualités de la fiche (News & Filings › Actualités).
 *
 * Hors US, quand ni Finnhub ni FMP n'ont rien servi, le back cherche sur
 * Yahoo par le NOM de la société (R46-1, back #358). Le bandeau dit alors le
 * nom envoyé et les comptes AVANT les articles, et chaque article dit comment
 * il a été rattaché — jamais de quoi il parle.
 *
 * États, dans l'ordre du dépôt : chargement, refus (une réponse, AVANT
 * l'erreur), erreur, illisible, aucune source (raison servie), lecture vide de
 * Yahoo, statut inconnu, rien de rattaché, liste vide, contenu.
 */
export default function NewsFeed({ symbol }) {
  const { data, isLoading, isError, refetch, isFetching } = useTickerNewsFull(symbol);

  if (isLoading) {
    return (
      <div className="space-y-3">
        {[1, 2, 3, 4, 5].map((i) => (
          <LoadingSkeleton key={i} className="h-28" />
        ))}
      </div>
    );
  }

  const view = tickerNewsView(data);
  if (view?.state === 'refused') {
    return (
      <Frame>
        <DataUnavailable reason={view.detail ?? TICKER_NEWS_UNREACHABLE} />
      </Frame>
    );
  }
  if (isError || !view) {
    return (
      <Frame>
        <DataUnavailable reason={TICKER_NEWS_UNREACHABLE} />
      </Frame>
    );
  }
  if (view.state === 'malformed') {
    return (
      <Frame>
        <p className="text-xs text-text-secondary">{TICKER_NEWS_MALFORMED}</p>
      </Frame>
    );
  }
  if (view.state === 'no_source') {
    return (
      <Frame>
        <p className="text-xs text-text-secondary leading-relaxed">
          {view.reasonText ?? NO_SOURCE_UNEXPLAINED}
        </p>
        {view.reasonCode && !view.reasonText && (
          <p className="text-xxs text-text-tertiary">
            {UNKNOWN_CODE} <span className="font-mono">{view.reasonCode}</span>
          </p>
        )}
        {view.retryable && <Retry onClick={refetch} busy={isFetching} />}
      </Frame>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between px-1">
        <h2 className="text-sm font-semibold text-text-primary">{TICKER_NEWS_TITLE}</h2>
        <span className="text-xxs uppercase tracking-wider text-text-tertiary">
          {view.articles.length} article{view.articles.length > 1 ? 's' : ''}
          {view.sourceLabel && <> · {view.sourceLabel}</>}
        </span>
      </div>

      {view.nameSearch && <NameSearchBanner view={view} />}

      {view.state === 'empty_read' && (
        <Frame>
          <p className="text-xs font-semibold text-text-primary">{EMPTY_READ_TITLE}</p>
          <p className="text-xs text-text-secondary leading-relaxed">{EMPTY_READ_TEXT}</p>
          <Retry onClick={refetch} busy={isFetching} />
        </Frame>
      )}
      {view.state === 'unknown_status' && (
        <Frame>
          <p className="text-xs text-text-secondary">
            {UNKNOWN_CODE} <span className="font-mono">{view.statusCode}</span>
          </p>
        </Frame>
      )}
      {view.state === 'none_attached' && (
        <Frame>
          <p className="text-xs text-text-secondary leading-relaxed">{NONE_ATTACHED_TEXT}</p>
        </Frame>
      )}
      {view.state === 'source_empty' && (
        <Frame>
          <p className="text-xs text-text-secondary">{SOURCE_EMPTY_TEXT}</p>
        </Frame>
      )}

      {view.unreadable > 0 && (
        <p className="text-xxs text-text-tertiary px-1">
          {view.unreadable} article{view.unreadable > 1 ? 's' : ''} servi
          {view.unreadable > 1 ? 's' : ''} sans titre ou sans lien, non affiché
          {view.unreadable > 1 ? 's' : ''}.
        </p>
      )}

      {view.articles.length > 0 && (
        <div className="space-y-3">
          {view.articles.map((item) => (
            <NewsCard key={item.key} news={item} />
          ))}
        </div>
      )}
    </div>
  );
}

function NameSearchBanner({ view }) {
  const ns = view.nameSearch;
  const shown = view.articles.length;
  return (
    <div className="bg-bg-card border border-border rounded-card p-4 space-y-2">
      <p className="flex items-center gap-2 text-xs text-text-primary">
        <Search size={13} strokeWidth={1.5} className="text-text-tertiary" />
        <span>
          Ni Finnhub ni FMP n’ont servi d’article pour cette cotation : recherche Yahoo sur le nom{' '}
          <span className="font-mono">« {ns.query ?? '—'} »</span>
          {ns.fieldLabel && <> ({ns.fieldLabel} de la société)</>}.
        </span>
      </p>
      <p className="text-xxs text-text-secondary font-mono font-tabular">
        {ns.read ?? '—'} lus · {ns.attached ?? '—'} rattachés · {ns.discarded ?? '—'} écartés
        {typeof ns.attached === 'number' && ns.attached > shown && <> · {shown} affichés</>}
      </p>
      {view.tagOnly > 0 && (
        <p className="text-xxs text-text-secondary">
          {view.tagOnly} des {shown} articles affichés sont seulement étiquetés à la cotation, sans le nom
          de la société dans leur titre.
        </p>
      )}
      <p className="text-xxs text-text-tertiary leading-relaxed">{ATTACHMENT_EXPLAINED}</p>
    </div>
  );
}

function Retry({ onClick, busy }) {
  return (
    <button
      type="button"
      onClick={() => onClick()}
      disabled={busy}
      className="h-7 px-3 rounded-btn border border-border text-xs text-text-secondary hover:text-text-primary disabled:opacity-60"
    >
      {RETRY_LABEL}
    </button>
  );
}

function Frame({ children }) {
  return <div className="bg-bg-card border border-border rounded-card p-4 space-y-2">{children}</div>;
}
