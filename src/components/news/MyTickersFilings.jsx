import { Link } from 'react-router-dom';
import { ExternalLink } from 'lucide-react';
import { usePortfolioSummary } from '../../hooks/usePortfolioSummary';
import { tickerFilingAlertsQuery } from '../../hooks/useTickerFilingAlerts';
import { useProgressiveTickerQueries } from '../../hooks/useProgressiveTickerQueries';
import { heldTickers, progressLabel } from '../../utils/myTickers';
import { formatDateShort } from '../../utils/date';
import { formatNumber } from '../../utils/format';
import { DataUnavailable, LoadingSkeleton } from '../ui';

// Aperçu par titre ; le détail complet vit dans Événements › Alertes.
const ALERTS_PER_TICKER = 4;
// La fenêtre de la fiche, à l'identique : même clé, donc même cache.
const WINDOW = { months: 24, limit: 200 };
const alertsQuery = (symbol) => tickerFilingAlertsQuery(symbol, WINDOW);

/**
 * Actualités › Dépôts (F2-i, tâche 10 du lot 2 du labo) : les alertes de dépôt
 * des titres DÉTENUS, un groupe par position dans l'ordre servi.
 *
 * Même règle d'appels que Mes titres : un `/filing-alerts` par titre, 4 au plus
 * à la fois, options de la fiche reprises. L'ordre des alertes est celui de la
 * lecture chronologique du détail (`byDate`) ; rien n'est noté ni classé.
 *
 * Un titre que la route ne couvre pas (`unavailable`, 404 `out_of_coverage`)
 * n'est pas une panne : il quitte la liste des groupes et se range dans une
 * liste finale, avec le motif SERVI par le back, rendu tel quel — aucune phrase
 * maison ne lui prête une cause.
 */
export default function MyTickersFilings() {
  const summary = usePortfolioSummary();
  const symbols = summary.isLoading || summary.isError ? [] : heldTickers(summary.data);

  return (
    <div className="space-y-4" data-testid="depots">
      <p className="text-sm text-text-secondary">
        Les dépôts réglementaires repérés pour tes positions, sur les {formatNumber(WINDOW.months, 0)} derniers
        mois demandés — un appel par titre, quatre à la fois.
      </p>

      {summary.isLoading && <LoadingSkeleton className="h-28" />}

      {!summary.isLoading && summary.isError && (
        <DataUnavailable reason="Le portefeuille n’a pas pu être lu : la liste des positions est inconnue." />
      )}

      {!summary.isLoading && !summary.isError && symbols.length === 0 && (
        <p className="text-sm text-text-secondary border border-dashed border-border rounded-card px-4 py-6 text-center">
          Aucune position
        </p>
      )}

      {symbols.length > 0 && <FilingGroups symbols={symbols} />}
    </div>
  );
}

function FilingGroups({ symbols }) {
  const { results, loaded, total } = useProgressiveTickerQueries(symbols, alertsQuery);
  // Une réponse illisible (`state: 'error'`) est affichée comme un échec par
  // `GroupBody` : le compteur la compte donc en erreur, comme un rejet HTTP.
  const failed = results.filter((r) => r.isError || (r.isSuccess && r.data?.state === 'error')).length;
  const outOfCoverage = symbols
    .map((symbol, i) => ({ symbol, view: results[i]?.data }))
    .filter((r) => r.view?.state === 'unavailable');

  return (
    <>
      <p
        data-testid="tickers-counter"
        className="text-xxs uppercase tracking-wider text-text-tertiary font-mono font-tabular"
      >
        {progressLabel(loaded, total, failed)}
      </p>
      <div className="space-y-6">
        {symbols.map((symbol, i) =>
          results[i]?.data?.state === 'unavailable' ? null : (
            <TickerFilingsGroup key={symbol} symbol={symbol} result={results[i]} />
          )
        )}
      </div>

      {outOfCoverage.length > 0 && (
        <section className="space-y-2 border-t border-border pt-4">
          <h2 className="text-sm font-semibold text-text-primary">Titres que cette route ne couvre pas</h2>
          <p className="text-xxs text-text-tertiary">
            Ce n’est pas un incident : la route a répondu, et voici son motif, tel qu’elle le sert.
          </p>
          <ul data-testid="filings-out-of-coverage" className="space-y-1">
            {outOfCoverage.map(({ symbol, view }) => (
              <li key={symbol} className="text-xs text-text-secondary">
                <span className="font-mono text-text-primary">{symbol}</span> —{' '}
                {view.detail ?? 'refus sans motif servi'}
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

function TickerFilingsGroup({ symbol, result }) {
  return (
    <section data-testid="ticker-filings-group" data-symbol={symbol} className="space-y-2">
      <div className="flex items-baseline gap-2 flex-wrap border-b border-border pb-1">
        <Link
          to={`/actions/${encodeURIComponent(symbol)}/evenements/alertes`}
          className="font-mono text-sm font-semibold text-text-primary hover:underline"
        >
          {symbol}
        </Link>
        <span className="text-xxs uppercase tracking-wider text-text-tertiary">Position</span>
      </div>
      <GroupBody symbol={symbol} result={result} />
    </section>
  );
}

function GroupBody({ symbol, result }) {
  if (!result || (result.isPending && result.fetchStatus === 'idle')) {
    return <p className="text-xs text-text-tertiary">En attente : quatre titres sont lus à la fois.</p>;
  }
  if (result.isPending) return <LoadingSkeleton className="h-16" />;
  const view = result.data;
  if (result.isError || !view || view.state === 'error') {
    const status = result.error?.response?.status;
    // Phrase du back rendue telle quelle (ex. 404 « Ticker AIXA introuvable ») :
    // un symbole inconnu n'est pas `out_of_coverage`.
    const served = result.error?.response?.data?.detail;
    return (
      <p className="text-xs text-text-secondary">
        Les dépôts de {symbol} n’ont pas pu être chargés
        {status ? ` (HTTP ${status})` : ''}. Les autres titres ne sont pas concernés.
        {typeof served === 'string' && served ? ` Le back répond : « ${served} ».` : ''}
      </p>
    );
  }

  const preview = view.byDate.slice(0, ALERTS_PER_TICKER);
  const rest = Math.max(0, view.byDate.length - preview.length);

  return (
    <div className="space-y-2">
      {view.empty ? (
        <div className="space-y-1">
          <p className="text-xs text-text-secondary">Aucun dépôt repéré dans la fenêtre.</p>
          {/* Une fenêtre vide se lit avec la phrase du back, telle quelle. */}
          {view.disclaimer && <p className="text-xxs text-text-tertiary leading-relaxed">{view.disclaimer}</p>}
        </div>
      ) : (
        <ul className="divide-y divide-border">
          {preview.map((a) => (
            <li key={`${a.accession}-${a.type}-${a.item ?? ''}`} className="py-1.5 flex items-start gap-3">
              <span className="font-mono font-tabular text-xxs text-text-secondary shrink-0 w-[68px]">
                {formatDateShort(a.filedDate)}
              </span>
              <span className="flex-1 min-w-0 text-xs text-text-primary">{a.label ?? '—'}</span>
              {a.url && (
                <a
                  href={a.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="shrink-0 inline-flex items-center gap-1 text-xxs text-text-tertiary hover:text-text-primary"
                  title="Page d’index du dépôt sur EDGAR"
                >
                  {a.form ?? 'EDGAR'}
                  <ExternalLink size={10} />
                </a>
              )}
            </li>
          ))}
        </ul>
      )}
      {rest > 0 && (
        <p className="text-xxs text-text-tertiary">
          {formatNumber(rest, 0)} autre{rest > 1 ? 's' : ''} dans la fenêtre, listé{rest > 1 ? 's' : ''} dans la fiche.
        </p>
      )}
      {view.depthLine && <p className="text-xxs text-text-tertiary leading-relaxed">{view.depthLine}</p>}
    </div>
  );
}
