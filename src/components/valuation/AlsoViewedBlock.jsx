import { Link } from 'react-router-dom';
import { Eye } from 'lucide-react';
import { LoadingSkeleton, DataUnavailable } from '../ui';
import { alsoViewedView } from '../../utils/alsoViewed';
import {
  ALSO_VIEWED_MALFORMED,
  ALSO_VIEWED_SUBTITLE,
  ALSO_VIEWED_TITLE,
  ALSO_VIEWED_UNKNOWN,
  ALSO_VIEWED_UNKNOWN_REASON,
  ALSO_VIEWED_UNREACHABLE,
  COLUMN_LABELS,
  OUTSIDE_UNIVERSE,
} from './alsoViewedLabels';

/**
 * « Consultés aussi par les lecteurs de Yahoo » (R37-2, back #345).
 *
 * À côté de « Comparaison aux pairs », jamais dedans : ce n'est pas une
 * industrie mais un comportement de lecteurs (mesuré au back, R37-0). Aucune
 * ligne n'entre dans un calcul de prime ou de médiane.
 *
 * Quatre états, dans l'ordre du dépôt : chargement, symbole inconnu de Yahoo
 * (une réponse, AVANT l'erreur), erreur, contenu — plus la liste vide d'un
 * titre connu, nommée à part.
 */
export default function AlsoViewedBlock({ query }) {
  const { data, isLoading, isError } = query;
  if (isLoading) return <LoadingSkeleton className="h-48" />;

  const view = alsoViewedView(data);
  if (view?.state === 'unknown') {
    return (
      <Frame>
        <p className="text-xs text-text-secondary leading-relaxed">{ALSO_VIEWED_UNKNOWN}</p>
        {view.detail && <p className="text-xxs text-text-tertiary">{view.detail}</p>}
      </Frame>
    );
  }
  if (isError || !view) {
    return (
      <Frame>
        <DataUnavailable reason={ALSO_VIEWED_UNREACHABLE} />
      </Frame>
    );
  }
  if (view.state === 'malformed') {
    return (
      <Frame>
        <p className="text-xs text-text-secondary">{ALSO_VIEWED_MALFORMED}</p>
      </Frame>
    );
  }
  if (view.state === 'empty') {
    return (
      <Frame>
        {view.reasonText ? (
          <p className="text-xs text-text-secondary leading-relaxed">{view.reasonText}</p>
        ) : (
          <p className="text-xs text-text-secondary">
            {ALSO_VIEWED_UNKNOWN_REASON} <span className="font-mono">{view.reasonCode ?? '—'}</span>
          </p>
        )}
        <Provenance view={view} />
      </Frame>
    );
  }

  return (
    <Frame>
      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="text-left text-xxs uppercase tracking-wider text-text-tertiary border-b border-border">
              {['rank', 'symbol', 'name', 'sector', 'industry', 'country'].map((k) => (
                <th key={k} className="py-2 pr-4 font-medium whitespace-nowrap">
                  {COLUMN_LABELS[k]}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {view.rows.map((r) => (
              <tr key={r.symbol} className="border-b border-border/50">
                <td className="py-2 pr-4 font-mono font-tabular text-text-secondary">{r.rank ?? '—'}</td>
                <td className="py-2 pr-4 font-mono whitespace-nowrap">
                  <Link
                    to={`/ticker/${encodeURIComponent(r.symbol)}/valuation`}
                    className="text-text-primary hover:underline"
                  >
                    {r.symbol}
                  </Link>
                </td>
                {r.inUniverse ? (
                  <>
                    <td className="py-2 pr-4 text-text-primary">{r.name ?? '—'}</td>
                    <td className="py-2 pr-4 text-text-secondary">{r.sector ?? '—'}</td>
                    <td className="py-2 pr-4 text-text-secondary">{r.industry ?? '—'}</td>
                    <td className="py-2 pr-4 text-text-secondary">{r.country ?? '—'}</td>
                  </>
                ) : (
                  <td colSpan={4} className="py-2 pr-4 text-text-tertiary italic">
                    {OUTSIDE_UNIVERSE}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Provenance view={view} />
    </Frame>
  );
}

function Provenance({ view }) {
  return (
    <div className="space-y-1 text-xxs text-text-tertiary leading-relaxed">
      {view.rankingText ? (
        <p>{view.rankingText}</p>
      ) : (
        view.rankingCode && (
          <p>
            Ordre : <span className="font-mono">{view.rankingCode}</span>
          </p>
        )
      )}
      <p>
        Source : {view.sourceKindText ?? <span className="font-mono">{view.sourceKindCode ?? '—'}</span>}
        {view.readAt && <> · lue le {view.readAt}</>}
      </p>
      {view.universeDate && (
        <p>
          Société, secteur, industrie et pays : notre base de titres
          {view.universeSource ? ` (${view.universeSource})` : ''}, arrêtée au {view.universeDate}.
        </p>
      )}
    </div>
  );
}

function Frame({ children }) {
  return (
    <div className="bg-bg-card border border-border rounded-card p-5 space-y-3">
      <div className="space-y-1">
        <div className="flex items-center gap-2">
          <Eye size={16} strokeWidth={1.5} className="text-text-secondary" />
          <h3 className="text-xxs uppercase tracking-wider text-text-tertiary font-medium">{ALSO_VIEWED_TITLE}</h3>
        </div>
        <p className="text-xs text-text-secondary leading-relaxed">{ALSO_VIEWED_SUBTITLE}</p>
      </div>
      {children}
    </div>
  );
}
