import { Clock } from 'lucide-react';
import { LoadingSkeleton, DataUnavailable } from '../ui';
import { useTickerIntradayVolatility } from '../../hooks/useTickerIntradayVolatility';
import { intradayView } from '../../utils/intradayVolatility';
import {
  BADGES,
  COLUMN_LABELS,
  DROPPED_REASONS,
  GAP_LABEL,
  GAP_NOT_SERVED,
  INTRADAY_INTRO,
  INTRADAY_MALFORMED,
  INTRADAY_TITLE,
  INTRADAY_UNKNOWN_SHAPE,
  INTRADAY_UNKNOWN_STATISTIC,
  INTRADAY_UNREACHABLE,
  LAST_BUCKET_FALLBACK,
} from './intradayVolatilityLabels';

/**
 * « Amplitude moyenne par heure de séance » (R48-2, back #361).
 *
 * Une taille de mouvement par heure locale de la place, jamais un sens. Hook
 * propre : une panne de `/risk-metrics` ne l'emporte pas, et inversement.
 *
 * États, dans l'ordre maison : chargement, refus de couverture (une réponse,
 * AVANT l'erreur), erreur, forme illisible ou inconnue, contenu.
 */
export default function IntradayVolatilityCard({ symbol, enabled = true }) {
  const { data, isLoading, isError } = useTickerIntradayVolatility(symbol, enabled);
  if (!enabled || isLoading) return <LoadingSkeleton className="h-64" />;

  const view = intradayView(data);
  if (view?.state === 'refused') {
    return (
      <Frame>
        <DataUnavailable reason={view.detail ?? INTRADAY_UNREACHABLE} />
      </Frame>
    );
  }
  if (isError || !view) {
    return (
      <Frame>
        <DataUnavailable reason={INTRADAY_UNREACHABLE} />
      </Frame>
    );
  }
  if (view.state === 'malformed') {
    return (
      <Frame>
        <p className="text-xs text-text-secondary">{INTRADAY_MALFORMED}</p>
      </Frame>
    );
  }
  if (view.state === 'unknown_shape') {
    return (
      <Frame>
        <p className="text-xs text-text-secondary">
          {INTRADAY_UNKNOWN_SHAPE} <span className="font-mono">{view.shape ?? '—'}</span>
        </p>
      </Frame>
    );
  }
  if (view.state === 'unknown_statistic') {
    return (
      <Frame>
        <p className="text-xs text-text-secondary">
          {INTRADAY_UNKNOWN_STATISTIC} <span className="font-mono">{view.statistic ?? '—'}</span>
        </p>
      </Frame>
    );
  }

  return (
    <Frame>
      {view.window && (
        <p className="text-xs text-text-secondary leading-relaxed">
          Lu sur{' '}
          <span className="font-mono font-tabular text-text-primary">{view.window.sessions ?? '—'}</span>{' '}
          séances, du {view.window.from ?? '—'} au {view.window.to ?? '—'}
          {view.unit ? <> · {view.unit}</> : null}. {view.timezoneBasis ? <>Heure : {view.timezoneBasis}.</> : null}
        </p>
      )}
      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="text-left text-xxs uppercase tracking-wider text-text-tertiary border-b border-border">
              {['start', 'amplitude', 'n'].map((k) => (
                <th key={k} className="py-2 pr-4 font-medium whitespace-nowrap">
                  {COLUMN_LABELS[k]}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {view.buckets.map((b) => (
              <tr key={b.start} className="border-b border-border/50">
                <td className="py-2 pr-4 font-mono font-tabular text-text-secondary whitespace-nowrap">
                  {b.start ?? '—'}
                  {b.isOpening && (
                    <span className="ml-2 text-xxs font-sans text-text-tertiary italic">{BADGES.opening}</span>
                  )}
                  {b.isSessionLast && (
                    <span className="ml-2 text-xxs font-sans text-text-tertiary italic">{BADGES.sessionLast}</span>
                  )}
                </td>
                <td className="py-2 pr-4 font-mono font-tabular text-text-primary">{b.amplitudeText}</td>
                <td className="py-2 pr-4 font-mono font-tabular text-text-secondary">{b.nText}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Notes view={view} />
    </Frame>
  );
}

function Notes({ view }) {
  const { gap, excluded, dropped } = view;
  return (
    <div className="space-y-1 text-xxs text-text-tertiary leading-relaxed">
      {view.sessionLastBucket && <p>{view.sessionLastNote ?? LAST_BUCKET_FALLBACK}</p>}
      {gap && gap.amplitudeText !== '—' ? (
        <p>
          {GAP_LABEL} :{' '}
          <span className="font-mono font-tabular text-text-secondary">{gap.amplitudeText}</span> sur {gap.n ?? '—'}{' '}
          sauts.
        </p>
      ) : (
        <p>{GAP_NOT_SERVED}</p>
      )}
      {dropped.map((d) => (
        <p key={d.start}>
          Case {d.start} retirée : {d.n ?? '—'} observations sur {view.minObservations ?? '—'} au minimum
          {d.reason && !DROPPED_REASONS[d.reason] ? <> ({d.reason})</> : null}.
        </p>
      ))}
      {excluded.firstSession && (
        <p>
          Première séance de la fenêtre écartée ({excluded.firstSession.dayText ?? '—'}, première barre à{' '}
          {excluded.firstSession.firstBucket ?? '—'}, {excluded.firstSession.bars ?? '—'} barres) : la fenêtre la
          coupait.
        </p>
      )}
      {excluded.inProgress > 0 && <p>Barre en cours écartée : {excluded.inProgress}.</p>}
      {excluded.withoutReturn > 0 && <p>Barres sans rendement calculable : {excluded.withoutReturn}.</p>}
      {excluded.unreadable > 0 && <p>Barres à l’heure illisible : {excluded.unreadable}.</p>}
    </div>
  );
}

function Frame({ children }) {
  return (
    <div className="bg-bg-card border border-border rounded-card p-5 space-y-3">
      <div className="space-y-1">
        <div className="flex items-center gap-2">
          <Clock size={16} strokeWidth={1.5} className="text-text-secondary" />
          <h3 className="text-xxs uppercase tracking-wider text-text-tertiary font-medium">{INTRADAY_TITLE}</h3>
        </div>
        <p className="text-xs text-text-secondary leading-relaxed">{INTRADAY_INTRO}</p>
      </div>
      {children}
    </div>
  );
}
