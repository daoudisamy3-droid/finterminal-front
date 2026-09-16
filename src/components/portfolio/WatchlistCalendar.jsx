import { useMemo, useState } from 'react';
import { CalendarClock, ChevronDown, ChevronRight } from 'lucide-react';
import { EmptyState, ExpandableNote, LoadingSkeleton } from '../ui';
import { useWatchlistCalendar } from '../../hooks/useWatchlistCalendar';
import {
  calendarTruncationNotice,
  calendarView,
  spreadLabel,
} from '../../utils/watchlistCalendar';
import { formatDateShort } from '../../utils/date';

const TONE_CLASSES = {
  positive: 'text-semantic-positive',
  warning: 'text-semantic-warning',
  neutral: 'text-text-secondary',
};

/** « calendrier des résultats · Finnhub ». La source manque → la route seule. */
function routeText(route) {
  return route.source ? `${route.label} · ${route.source}` : route.label;
}

function DatesCell({ row }) {
  if (row.dates.length === 0) {
    return <span className="text-text-tertiary">—</span>;
  }
  // TOUTES les dates servies, dans l'ordre servi. Sur une ligne divergente,
  // aucune n'est mise en avant : même taille, même teinte.
  return (
    <div className="space-y-1">
      {row.dates.map((d) => (
        <div key={d.date} className="flex items-baseline gap-2 flex-wrap">
          <span className="font-mono font-tabular text-[13px] text-text-primary">
            {d.dateLabel}
          </span>
          <span className="text-xxs text-text-tertiary">
            {d.routes.map((r, i) => (
              <span
                key={r.key}
                title={r.sourceValue ? `valeur source : ${r.sourceValue}` : undefined}
              >
                {i > 0 && ' + '}
                {routeText(r)}
              </span>
            ))}
          </span>
        </div>
      ))}
    </div>
  );
}

function DetailCell({ row }) {
  const lines = [];
  if (row.statusKey === 'estimated' && row.spreadDays !== null) {
    lines.push(spreadLabel(row.spreadDays));
  }
  if (row.cause) lines.push(row.cause);
  if (row.reason) lines.push(row.reason);

  // Les sources SAUTÉES sont dites : elles n'ont pas échoué, elles ne couvrent
  // pas le titre, et c'est ce qui rend « source unique » définitif.
  const skipped = row.routeDetails.flatMap((r) =>
    r.skipped.map((s) => `${s.source} non interrogé (${s.reason})`)
  );

  return (
    <div className="space-y-0.5">
      {lines.map((line) => (
        <p key={line} className="text-xxs text-text-secondary leading-relaxed">
          {line}
        </p>
      ))}
      {skipped.map((line) => (
        <p key={line} className="text-xxs text-text-tertiary leading-relaxed">
          {line}
        </p>
      ))}
    </div>
  );
}

function Body({ view }) {
  if (view.state === 'pending') {
    return <LoadingSkeleton className="h-40" />;
  }
  if (view.state === 'failed') {
    return (
      <EmptyState
        icon={CalendarClock}
        title="Le calendrier n’a pas pu être chargé"
        description="Le tableau des favoris n’est pas concerné : il vient d’une autre requête."
      />
    );
  }
  if (view.state === 'empty') {
    return (
      <EmptyState
        icon={CalendarClock}
        title="Aucun titre suivi"
        description="Les prochaines publications apparaîtront ici dès qu’un titre sera suivi."
      />
    );
  }

  const notice = calendarTruncationNotice(view);
  const { counts } = view;

  return (
    <div className="space-y-3">
      <p className="text-xxs text-text-tertiary">
        {counts.confirmed} concordante{counts.confirmed > 1 ? 's' : ''} ·{' '}
        {counts.estimated} divergente{counts.estimated > 1 ? 's' : ''} ·{' '}
        {counts.single_source} à source unique · {counts.undated} sans date
      </p>
      {notice && <p className="text-xxs text-semantic-warning">{notice}</p>}

      <div className="w-full overflow-x-auto border border-border rounded-card">
        <table className="w-full border-collapse">
          <thead>
            <tr className="border-b border-border">
              {['Titre', 'Prochaine publication', 'Recoupement', 'Détail'].map((head) => (
                <th
                  key={head}
                  className="text-xxs uppercase tracking-wider text-text-tertiary font-medium py-2 px-3 text-left"
                >
                  {head}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {view.rows.map((row) => (
              <tr
                key={row.symbol}
                className="border-b border-border last:border-b-0 hover:bg-bg-hover transition-colors align-top"
              >
                <td className="py-2 px-3 font-mono text-[13px] text-text-primary font-semibold whitespace-nowrap">
                  {row.symbol}
                </td>
                <td className="py-2 px-3">
                  <DatesCell row={row} />
                </td>
                <td className="py-2 px-3 whitespace-nowrap">
                  {row.status ? (
                    <span
                      className={`text-xs cursor-help ${TONE_CLASSES[row.status.tone] ?? ''}`}
                      title={row.status.hint}
                    >
                      {row.status.label}
                    </span>
                  ) : (
                    <span className="text-xs text-text-tertiary">
                      {row.statusKey ? '—' : 'Aucune date'}
                    </span>
                  )}
                </td>
                <td className="py-2 px-3 min-w-[16rem]">
                  <DetailCell row={row} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* La phrase du back, verbatim : elle explique le compromis mieux
          qu'une reformulation qui divergerait un jour. */}
      <ExpandableNote
        label="Comment lire ce calendrier"
        items={view.note ? [view.note] : []}
        numbered={false}
      />
    </div>
  );
}

/**
 * Le panneau calendrier de la watchlist.
 *
 * Replié par défaut, et la requête ne part qu'à l'ouverture — cf.
 * `useWatchlistCalendar`. Une fois chargée, elle reste en cache une heure : le
 * replier et le rouvrir ne relance rien.
 */
export default function WatchlistCalendar() {
  const [open, setOpen] = useState(false);
  const query = useWatchlistCalendar({ enabled: open });

  const view = useMemo(
    () =>
      calendarView(query.data, {
        isLoading: query.isLoading,
        isError: query.isError,
      }),
    [query.data, query.isLoading, query.isError]
  );

  return (
    <div className="bg-bg-card border border-border rounded-card p-4 space-y-3">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        className="w-full flex items-baseline justify-between gap-3 text-left"
      >
        <span className="flex items-center gap-1.5 text-sm text-text-primary font-medium">
          {open ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
          Prochaines publications de résultats
        </span>
        <span className="text-xxs text-text-tertiary">
          {open && view.asOf
            ? `au ${formatDateShort(view.asOf)} · deux routes recoupées`
            : 'deux routes recoupées · chargé à l’ouverture'}
        </span>
      </button>

      {open && <Body view={view} />}
    </div>
  );
}
