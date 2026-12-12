import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { DataUnavailable, LoadingSkeleton } from '../ui';
import { useAgenda } from '../../hooks/useAgenda';
import { agendaView } from '../../utils/agenda';
import * as L from './agendaLabels';

/**
 * Agenda (F120) : les dates à venir dans l'ordre servi, filtrables par famille,
 * sans heure ni teinte. Sous la liste, ce que chaque calendrier ne couvre pas.
 */
export default function Agenda() {
  const query = useAgenda();
  const [family, setFamily] = useState(null);
  const view = useMemo(
    () => agendaView(query.data, { isLoading: query.isLoading, isError: query.isError, family }),
    [query.data, query.isLoading, query.isError, family]
  );

  if (view.state === 'pending') {
    return (
      <div className="space-y-3">
        <p className="text-xs text-text-tertiary">{L.WAIT}</p>
        {[1, 2, 3].map((i) => (
          <LoadingSkeleton key={i} className="h-24" />
        ))}
      </div>
    );
  }
  if (view.state === 'failed') return <DataUnavailable reason={L.FAILED} />;
  if (view.state === 'malformed') return <DataUnavailable reason={L.MALFORMED} />;

  const filters = [{ id: null, short: L.ALL, count: view.total }, ...view.families];

  return (
    <div className="space-y-4">
      <div className="text-sm text-text-secondary space-y-1">
        <p>{L.INTRO}</p>
        <p className="text-xs text-text-tertiary">{L.WINDOW(view.window.start, view.window.end, view.window.days)}</p>
      </div>

      <div className="flex flex-wrap gap-2">
        {filters.map((f) => (
          <button
            key={f.id ?? 'all'}
            type="button"
            aria-pressed={family === f.id}
            onClick={() => setFamily(f.id)}
            className={`text-xs border rounded-card px-2 py-1 ${
              family === f.id ? 'border-border-hover bg-bg-hover text-text-primary' : 'border-border text-text-secondary'
            }`}
          >
            {f.short} <span className="font-mono text-text-tertiary">{f.count ?? '—'}</span>
          </button>
        ))}
      </div>

      {view.days.length === 0 && <p className="text-sm text-text-primary">{L.NOTHING}</p>}

      {view.days.map((d) => (
        <section key={d.date} className="bg-bg-card border border-border rounded-card p-3">
          <h2 className="text-xs font-semibold text-text-primary">
            {d.label} {d.when && <span className="font-normal text-text-tertiary">({d.when})</span>}
          </h2>
          <ul className="mt-1 divide-y divide-border">
            {d.events.map((e) => (
              <li key={e.key} data-event={e.family} className="py-1.5 text-xs">
                {e.symbol &&
                  (e.link ? (
                    <Link to={e.link} className="font-mono font-semibold text-text-primary underline mr-2">
                      {e.symbol}
                    </Link>
                  ) : (
                    <span className="font-mono font-semibold text-text-primary mr-2">{e.symbol}</span>
                  ))}
                <span className="text-text-primary break-words">{e.label}</span>
                <span className="text-xxs text-text-tertiary ml-2">
                  {[e.familyLabel, e.owner].filter(Boolean).join(' · ')}
                </span>
                {e.detail && <span className="block text-xxs text-text-tertiary">{e.detail}</span>}
              </li>
            ))}
          </ul>
        </section>
      ))}

      <div className="text-xs text-text-tertiary space-y-2">
        <h2 className="font-medium">{L.NOTES_TITLE}</h2>
        {view.families
          .filter((f) => f.notes.length > 0)
          .map((f) => (
            <div key={f.id}>
              <p className="text-text-secondary">{f.title}</p>
              {f.notes.map((n) => (
                <p key={n}>{n}</p>
              ))}
            </div>
          ))}
      </div>
    </div>
  );
}
