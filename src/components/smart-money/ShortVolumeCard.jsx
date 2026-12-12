import { useMemo, useState } from 'react';
import { DataUnavailable, LoadingSkeleton } from '../ui';
import CoverageRefusal from '../coverage/CoverageRefusal';
import { useTickerShortVolume } from '../../hooks/useTickerShortVolume';
import { shortVolumeView } from '../../utils/shortVolume';
import * as L from './shortVolumeLabels';

const RECENT = 10;

/**
 * Volume vendu à découvert en séance (F115), sous la position courte et les
 * défauts de livraison. Sa propre requête : un refus ou une panne n'enlève pas
 * les blocs au-dessus. Aucune couleur : un volume déclaré n'est ni bon ni
 * mauvais.
 */
export default function ShortVolumeCard({ symbol }) {
  const query = useTickerShortVolume(symbol);
  const view = useMemo(
    () => shortVolumeView(query.data, { isLoading: query.isLoading, isError: query.isError }),
    [query.data, query.isLoading, query.isError]
  );

  if (view.state === 'pending') {
    return (
      <Frame>
        <LoadingSkeleton className="h-24" />
      </Frame>
    );
  }
  if (view.state === 'refused') return <CoverageRefusal view={view} title={L.TITLE} />;
  if (view.state === 'failed' || view.state === 'silent' || view.state === 'malformed') {
    const reason = {
      failed: L.FAILED_REASON,
      silent: L.SILENT_REASON,
      malformed: L.MALFORMED_REASON,
    }[view.state];
    return (
      <Frame>
        <DataUnavailable reason={reason} />
      </Frame>
    );
  }
  if (view.state === 'empty') {
    return (
      <Frame>
        <p className="text-sm text-text-primary">{L.NONE}</p>
      </Frame>
    );
  }
  return (
    <Frame>
      <Content view={view} />
    </Frame>
  );
}

function Content({ view }) {
  const [all, setAll] = useState(false);
  const { latest, sessions } = view;
  const shown = all ? sessions : sessions.slice(-RECENT);

  return (
    <>
      <p className="text-xs text-text-secondary leading-relaxed">{L.INTRO}</p>
      <p className="text-sm text-text-primary">{L.LATEST(latest.date, latest.short, latest.total, latest.ratio)}</p>
      <div className="overflow-x-auto max-h-96 overflow-y-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="text-left text-text-tertiary border-b border-border">
              <th className="py-1 pr-4 font-medium">{L.DATE_HEADER}</th>
              <th className="py-1 pr-4 font-medium text-right">{L.SHORT_HEADER}</th>
              <th className="py-1 pr-4 font-medium text-right">{L.TOTAL_HEADER}</th>
              <th className="py-1 font-medium text-right">{L.RATIO_HEADER}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/40">
            {shown.map((s) => (
              <tr key={s.key}>
                <td className="py-1 pr-4 font-mono font-tabular text-text-secondary">{s.date}</td>
                <td className="py-1 pr-4 font-mono font-tabular text-text-primary text-right">{s.short}</td>
                <td className="py-1 pr-4 font-mono font-tabular text-text-secondary text-right">{s.total}</td>
                <td className="py-1 font-mono font-tabular text-text-primary text-right">{s.ratio}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {sessions.length > RECENT && (
        <button
          type="button"
          onClick={() => setAll(!all)}
          className="text-xs underline text-text-secondary hover:text-text-primary"
        >
          {all ? L.SEE_RECENT : L.SEE_ALL(sessions.length)}
        </button>
      )}
      <div className="space-y-1 text-xxs text-text-tertiary leading-relaxed">
        {view.gaps.length > 0 && <p>{L.GAPS(view.gaps.join(', '))}</p>}
        {view.notes.map((n) => (
          <p key={n}>{n}</p>
        ))}
        <p>{L.ROUNDED}</p>
        <p>
          {view.ageDays !== null && <>{L.AGE(view.ageDays)}. </>}
          {L.SOURCE}
        </p>
      </div>
    </>
  );
}

function Frame({ children }) {
  return (
    <div className="bg-bg-card border border-border rounded-card p-4 space-y-3">
      <h3 className="text-sm font-semibold text-text-primary">{L.TITLE}</h3>
      {children}
    </div>
  );
}
