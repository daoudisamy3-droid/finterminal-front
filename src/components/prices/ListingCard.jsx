import { CalendarClock } from 'lucide-react';
import { LoadingSkeleton, DataUnavailable } from '../ui';
import { listingView } from '../../utils/listing';
import {
  LISTING_SOURCE_NOTE,
  LISTING_TITLE,
  LISTING_UNKNOWN_REASON,
  LISTING_UNREACHABLE,
  ROW_LABELS,
} from './listingLabels';

/**
 * Cotation (R33-2) : place, fuseau et première séance de l'historique — le
 * bloc `listing` de `/profile` (back #337), lu dans la MÊME requête que
 * l'en-tête de la fiche (même clé de requête : aucun appel de plus).
 *
 * Quatre états, dans l'ordre du dépôt : chargement, refus servi (AVANT
 * l'erreur : une source qui ne sert pas ces champs n'est pas une panne),
 * erreur, contenu. Un serveur d'avant #337 ne sert pas la clé : rien n'est
 * rendu.
 */
export default function ListingCard({ query }) {
  const { data, isLoading, isError } = query;
  if (isLoading) return <LoadingSkeleton className="h-28" />;

  const view = listingView(data);
  if (view?.state === 'absent') return null;
  if (view?.state === 'refused') {
    return (
      <Frame>
        {view.reasonText ? (
          <p className="text-xs text-text-secondary leading-relaxed">{view.reasonText}</p>
        ) : (
          <p className="text-xs text-text-secondary">
            {LISTING_UNKNOWN_REASON} <span className="font-mono">{view.reasonCode ?? '—'}</span>
          </p>
        )}
      </Frame>
    );
  }
  if (isError || !view) {
    return (
      <Frame>
        <DataUnavailable reason={LISTING_UNREACHABLE} />
      </Frame>
    );
  }

  return (
    <Frame>
      <dl className="grid grid-cols-1 sm:grid-cols-3 gap-x-6">
        {view.rows.map((r) => (
          <div key={r.key} className="py-2 border-b border-border/50 min-w-0">
            <dt className="text-xxs uppercase tracking-wider text-text-tertiary">{ROW_LABELS[r.key]}</dt>
            <dd
              className={`text-sm break-words ${r.served ? 'text-text-primary' : 'text-text-tertiary'} ${
                r.mono ? 'font-mono' : ''
              }`}
              title={r.title ?? undefined}
            >
              {r.text ?? r.reasonCode ?? '—'}
            </dd>
            {r.key === 'first_trade_date' && r.served && (view.basisText || view.basisCode) && (
              <p className="text-xxs text-text-tertiary">
                {view.basisText ?? <span className="font-mono">{view.basisCode}</span>}
              </p>
            )}
          </div>
        ))}
      </dl>
      <p className="text-xxs text-text-tertiary leading-relaxed">{LISTING_SOURCE_NOTE}</p>
    </Frame>
  );
}

function Frame({ children }) {
  return (
    <div className="bg-bg-card border border-border rounded-card p-5 space-y-3">
      <div className="flex items-center gap-2">
        <CalendarClock size={16} strokeWidth={1.5} className="text-text-secondary" />
        <h3 className="text-xxs uppercase tracking-wider text-text-tertiary font-medium">{LISTING_TITLE}</h3>
      </div>
      {children}
    </div>
  );
}
