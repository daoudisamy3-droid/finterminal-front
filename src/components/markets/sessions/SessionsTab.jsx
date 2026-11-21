import { useMemo } from 'react';
import { Clock } from 'lucide-react';
import { EmptyState, ExpandableNote, LoadingSkeleton } from '../../ui';
import { useMarketsSessions } from '../../../hooks/useMarketsSessions';
import { sessionsView } from '../../../utils/marketsSessions';

function TimePair({ pair }) {
  if (!pair) return <span className="text-text-tertiary">—</span>;
  return (
    <>
      <span className="font-mono font-tabular text-text-primary">{pair.local ?? '—'}</span>
      <span className="block font-mono font-tabular text-xxs text-text-tertiary">{pair.utc ?? '—'}</span>
    </>
  );
}

function StatusCell({ ex }) {
  if (ex.status === null) {
    return (
      <span className="text-xs text-text-secondary">
        {ex.unavailableLabel ?? ex.unavailableReason ?? 'État non servi'}
        {ex.unavailableReason === 'outside_calendar_bounds' && ex.lastSession && (
          <span className="block text-xxs text-text-tertiary">
            Dernière séance du calendrier : {ex.lastSession}
          </span>
        )}
      </span>
    );
  }
  return (
    <span className="text-xs">
      <span className="font-semibold text-text-primary">{ex.statusLabel ?? ex.status}</span>
      {ex.closedReason && (
        <span className="block text-xxs text-text-secondary">
          {ex.closedReasonLabel ?? ex.closedReason}
        </span>
      )}
    </span>
  );
}

// Une mention servie se rend telle quelle, sous l'heure qu'elle concerne : le
// front ne corrige aucune heure et ne résume pas la phrase.
function Note({ label, text }) {
  if (!text) return null;
  return (
    <p className="text-text-tertiary font-sans normal-case max-w-xs whitespace-normal">
      <span className="text-text-secondary">{label} : </span>
      {text}
    </p>
  );
}

function SessionCell({ s, openingNote, closingNote }) {
  if (!s) return <span className="text-text-tertiary">—</span>;
  return (
    <div className="text-xxs text-text-secondary space-y-0.5">
      <div>
        Séance {s.current ? 'en cours' : 'suivante'} du{' '}
        <span className="font-mono font-tabular text-text-primary">{s.date ?? '—'}</span>
      </div>
      <div className="font-mono font-tabular">
        {s.open?.local ?? '—'} → {s.close?.local ?? '—'}
      </div>
      <Note label="Ouverture" text={openingNote} />
      <Note label="Clôture" text={closingNote} />
      {s.break && (
        <div>
          Pause <span className="font-mono font-tabular">{s.break.start?.local ?? '—'} → {s.break.end?.local ?? '—'}</span>
        </div>
      )}
      {s.earlyClose && <div className="text-text-primary">Clôture anticipée ce jour-là</div>}
      {s.lateOpen && <div className="text-text-primary">Ouverture retardée ce jour-là</div>}
    </div>
  );
}

function ExchangesTable({ exchanges }) {
  const heads = ['Place', 'Heure locale', 'État', 'Prochain changement', 'Séance (heure locale)'];
  return (
    <div className="w-full overflow-x-auto border border-border rounded-card">
      <table className="w-full border-collapse">
        <thead>
          <tr className="border-b border-border">
            {heads.map((head) => (
              <th
                key={head}
                className="text-xxs uppercase tracking-wider text-text-tertiary font-medium py-2 px-3 text-left whitespace-nowrap"
              >
                {head}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {exchanges.map((ex) => (
            <tr key={ex.mic ?? ex.name} className="border-b border-border last:border-b-0 align-top">
              <td className="py-2 px-3 text-xs text-text-primary">
                {ex.name ?? '—'}
                <span className="block font-mono text-xxs text-text-tertiary">
                  {ex.mic ?? '—'} · {ex.timezone ?? '—'}
                </span>
              </td>
              <td className="py-2 px-3 text-xs">
                <span className="font-mono font-tabular text-text-primary">{ex.localTime ?? '—'}</span>
                <span className="block font-mono text-xxs text-text-tertiary">{ex.offset ?? '—'}</span>
              </td>
              <td className="py-2 px-3">
                <StatusCell ex={ex} />
              </td>
              <td className="py-2 px-3 text-xs">
                {ex.next ? (
                  <>
                    <span className="block text-xxs text-text-secondary">{ex.next.label ?? ex.next.to ?? '—'}</span>
                    <TimePair pair={ex.next.at} />
                  </>
                ) : (
                  <span className="text-text-tertiary">—</span>
                )}
              </td>
              <td className="py-2 px-3">
                <SessionCell s={ex.session} openingNote={ex.openingNote} closingNote={ex.closingNote} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function NotServedBlock({ items }) {
  if (items.length === 0) return null;
  return (
    <section className="bg-bg-card border border-border rounded-card overflow-hidden">
      <div className="px-4 py-3 border-b border-border">
        <h3 className="text-sm font-semibold text-text-primary">
          {items.length > 1 ? 'Places sans état servi' : 'Place sans état servi'}
        </h3>
        <p className="text-xxs text-text-tertiary mt-0.5">
          {items.length > 1 ? 'Leur calendrier n’a' : 'Son calendrier n’a'} pas pu être recoupé avec la page de
          l’opérateur : aucune heure ni aucun état n’est affiché, seulement la cause.
        </p>
      </div>
      <ul className="divide-y divide-border">
        {items.map((n) => (
          <li key={n.mic ?? n.name} className="px-4 py-2 text-xs">
            <span className="text-text-primary">{n.name ?? '—'}</span>
            <span className="font-mono text-xxs text-text-tertiary"> · {n.mic ?? '—'}</span>
            <span className="block text-xxs text-text-secondary">{n.reasonText ?? n.reason ?? '—'}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * Marchés › Séances (F13). Une requête, relue chaque minute ; les heures sont
 * celles de la réponse, tranchées dans l'ISO servi, jamais converties.
 */
export default function SessionsTab() {
  const query = useMarketsSessions();
  const view = useMemo(
    () => sessionsView(query.data, { isLoading: query.isLoading, isError: query.isError }),
    [query.data, query.isLoading, query.isError]
  );

  if (view.state === 'pending') return <LoadingSkeleton className="h-64" />;
  if (view.state === 'failed') {
    return (
      <EmptyState
        icon={Clock}
        title="Les séances des places n’ont pas pu être chargées"
        description="Les autres onglets de Marchés ne sont pas concernés : ils viennent d’autres requêtes."
      />
    );
  }

  return (
    <div className="space-y-4">
      <p className="text-xxs text-text-tertiary">
        État lu dans le calendrier publié de chaque place, pas observé sur la place
        {view.asOf && ` · réponse du ${view.asOf}, relue chaque minute`}.
        {view.scope && ` Périmètre : ${view.scope}.`}
      </p>
      {view.unscheduledClosures && (
        <p className="text-xxs text-text-secondary">{view.unscheduledClosures}</p>
      )}
      <ExchangesTable exchanges={view.exchanges} />
      <NotServedBlock items={view.notServed} />
      <ExpandableNote
        label="Comment lire cette page"
        items={[
          'Chaque heure est donnée à l’heure de la place, telle que servie, puis en UTC : rien n’est converti à votre fuseau.',
          'La pause de midi de Tokyo est un état à part : la séance reprend le même jour.',
          'Une place fermée dit pourquoi : avant l’ouverture, après la clôture, week-end ou jour férié.',
          'La pause de midi de Hong Kong (12:00 → 13:00) est le même état que celle de Tokyo.',
          'Une mention sous l’heure d’ouverture ou de clôture (Sydney, Paris) est la phrase servie, rendue telle quelle : l’heure affichée est celle du calendrier, pas une heure corrigée.',
          view.calendar?.library
            ? `Calendrier : ${view.calendar.library}${view.calendar.version ? ` ${view.calendar.version}` : ''}.`
            : 'Calendrier non nommé par la réponse.',
        ]}
        numbered={false}
      />
    </div>
  );
}
