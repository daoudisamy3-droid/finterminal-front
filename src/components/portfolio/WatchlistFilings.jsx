import { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, FileText } from 'lucide-react';
import { EmptyState, ExpandableNote, LoadingSkeleton } from '../ui';
import { useWatchlistFilings } from '../../hooks/useWatchlistFilings';
import { filingsTruncationNotice, filingsView } from '../../utils/watchlistFilings';

function FilingsTable({ rows }) {
  return (
    <div className="w-full overflow-x-auto border border-border rounded-card">
      <table className="w-full border-collapse">
        <thead>
          <tr className="border-b border-border">
            {['Titre', 'Formulaire', 'Famille', 'Accepté (UTC)', 'Déposé le', 'Rubriques'].map(
              (head) => (
                <th
                  key={head}
                  className="text-xxs uppercase tracking-wider text-text-tertiary font-medium py-2 px-3 text-left"
                >
                  {head}
                </th>
              )
            )}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr
              key={row.key}
              className="border-b border-border last:border-b-0 hover:bg-bg-hover transition-colors align-top"
            >
              <td className="py-2 px-3 font-mono text-[13px] text-text-primary font-semibold whitespace-nowrap">
                {row.symbol}
              </td>
              <td className="py-2 px-3 font-mono text-[13px] whitespace-nowrap">
                {row.url && row.form ? (
                  <a
                    href={row.url}
                    target="_blank"
                    rel="noreferrer"
                    className="text-text-primary underline decoration-border hover:decoration-text-secondary"
                  >
                    {row.form}
                  </a>
                ) : (
                  <span className="text-text-primary">{row.form ?? '—'}</span>
                )}
              </td>
              <td className="py-2 px-3 text-xs text-text-secondary whitespace-nowrap">
                {row.familyLabel ?? '—'}
              </td>
              <td className="py-2 px-3 font-mono font-tabular text-[13px] text-text-primary whitespace-nowrap">
                {row.acceptedDisplay ?? (
                  <span className="text-text-tertiary font-sans text-xs">{row.acceptedWhy}</span>
                )}
              </td>
              <td className="py-2 px-3 font-mono font-tabular text-[13px] text-text-secondary whitespace-nowrap">
                {row.filingDay ?? '—'}
              </td>
              <td className="py-2 px-3 font-mono text-xxs text-text-secondary">
                {row.items ? row.items.join(', ') : '—'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function InsiderGroup({ rows }) {
  const [open, setOpen] = useState(false);
  if (rows.length === 0) return null;
  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex items-center gap-1.5 text-xs text-text-secondary hover:text-text-primary transition-colors"
      >
        {open ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
        Formulaires d’initiés ({rows.length})
      </button>
      {open && <FilingsTable rows={rows} />}
    </div>
  );
}

function SymbolsList({ symbols }) {
  return (
    <ul className="space-y-1">
      {symbols.map((s) => (
        <li key={s.symbol} className="text-xxs text-text-secondary leading-relaxed">
          <span className="font-mono text-text-primary">{s.symbol}</span>
          {' — '}
          {s.statusLabel ?? '—'}
          {s.status === 'read' && s.inWindow !== null && (
            <>
              {' · '}
              {s.emptyWindow
                ? 'aucun dépôt sur la période'
                : `${s.inWindow} dépôt${s.inWindow > 1 ? 's' : ''} sur la période`}
              {s.latestDisplay && ` · dernier accepté le ${s.latestDisplay}`}
            </>
          )}
          {s.reason && <span className="text-text-tertiary"> ({s.reason})</span>}
        </li>
      ))}
    </ul>
  );
}

function Body({ view }) {
  if (view.state === 'pending') return <LoadingSkeleton className="h-40" />;
  if (view.state === 'failed') {
    return (
      <EmptyState
        icon={FileText}
        title="Les dépôts n’ont pas pu être chargés"
        description="Le tableau des favoris n’est pas concerné : il vient d’une autre requête."
      />
    );
  }
  if (view.state === 'empty') {
    return (
      <EmptyState
        icon={FileText}
        title="Aucun titre suivi"
        description="Les nouveaux dépôts apparaîtront ici dès qu’un titre sera suivi."
      />
    );
  }

  const notice = filingsTruncationNotice(view);
  return (
    <div className="space-y-3">
      <p className="text-xxs text-text-tertiary">
        {view.total} dépôt{view.total > 1 ? 's' : ''}
        {view.days !== null && ` sur ${view.days} jours`} · classés par heure d’acceptation
        {view.asOf && ` · lu le ${view.asOf}`}
      </p>
      {notice && <p className="text-xxs text-semantic-warning">{notice}</p>}
      {view.anyRetryable && (
        <p className="text-xxs text-semantic-warning">
          Au moins un index n’a pas pu être lu : ses dépôts manquent, ce n’est pas une absence de
          dépôt. Replier puis rouvrir le panneau relance la lecture.
        </p>
      )}

      {view.rows.length === 0 ? (
        <p className="text-xs text-text-secondary">Aucun dépôt sur la période.</p>
      ) : (
        <>
          {view.other.length > 0 && <FilingsTable rows={view.other} />}
          <InsiderGroup rows={view.insider} />
        </>
      )}

      <SymbolsList symbols={view.symbols} />

      <ExpandableNote
        label="Comment lire ces dépôts"
        items={[
          view.freshnessNote,
          'La famille indique le type de formulaire, jamais son importance : aucun dépôt n’est qualifié.',
          'L’heure est celle de l’acceptation par la SEC, en UTC. Un dépôt accepté le soir à New York porte la date de la veille.',
        ]}
        numbered={false}
      />
    </div>
  );
}

/**
 * Le panneau « nouveaux dépôts SEC » de la watchlist. Replié par défaut ; la
 * requête ne part qu'à l'ouverture.
 */
export default function WatchlistFilings() {
  const [open, setOpen] = useState(false);
  const query = useWatchlistFilings({ enabled: open });

  const view = useMemo(
    () => filingsView(query.data, { isLoading: query.isLoading, isError: query.isError }),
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
          Nouveaux dépôts SEC des titres suivis
        </span>
        <span className="text-xxs text-text-tertiary">
          index relu toutes les 15 minutes · chargé à l’ouverture
        </span>
      </button>

      {open && <Body view={view} />}
    </div>
  );
}
