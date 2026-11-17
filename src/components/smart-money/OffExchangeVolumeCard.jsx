import { Layers } from 'lucide-react';
import { LoadingSkeleton, DataUnavailable } from '../ui';
import { offExchangeView } from '../../utils/offExchange';
import {
  COLUMN_LABELS,
  OFF_EXCHANGE_INTRO,
  OFF_EXCHANGE_MALFORMED,
  OFF_EXCHANGE_NO_ROWS,
  OFF_EXCHANGE_REVISED,
  OFF_EXCHANGE_SOURCE_DOWN,
  OFF_EXCHANGE_TITLE,
  OFF_EXCHANGE_UNKNOWN_CODE,
  OFF_EXCHANGE_UNREACHABLE,
} from './offExchangeLabels';

/**
 * « Volumes échangés hors bourse (FINRA) » (R41-2, back #352).
 *
 * Deux totaux publiés par FINRA chaque semaine, rapportés au volume total de
 * Yahoo par le back. La dernière semaine a trois à cinq semaines PAR
 * CALENDRIER : le palier et son délai mesuré sont dits avant le tableau, pour
 * que l'âge ne se lise jamais comme une panne.
 *
 * États, dans l'ordre du dépôt : chargement, refus de couverture (une réponse,
 * AVANT l'erreur), erreur, FINRA muet, aucune ligne publiée, contenu.
 */
export default function OffExchangeVolumeCard({ result }) {
  const { data, isLoading, isError } = result;
  if (isLoading) return <LoadingSkeleton className="h-64" />;

  const view = offExchangeView(data);
  if (view?.state === 'refused') {
    return (
      <Frame>
        <DataUnavailable reason={view.detail ?? OFF_EXCHANGE_UNREACHABLE} />
      </Frame>
    );
  }
  if (isError || !view) {
    return (
      <Frame>
        <DataUnavailable reason={OFF_EXCHANGE_UNREACHABLE} />
      </Frame>
    );
  }
  if (view.state === 'source_down') {
    return (
      <Frame>
        <p className="text-xs text-text-secondary leading-relaxed">{OFF_EXCHANGE_SOURCE_DOWN}</p>
      </Frame>
    );
  }
  if (view.state === 'malformed') {
    return (
      <Frame>
        <p className="text-xs text-text-secondary">{OFF_EXCHANGE_MALFORMED}</p>
      </Frame>
    );
  }
  if (view.state === 'unknown_status') {
    return (
      <Frame>
        <p className="text-xs text-text-secondary">
          {OFF_EXCHANGE_UNKNOWN_CODE} <span className="font-mono">{view.statusCode ?? '—'}</span>
        </p>
      </Frame>
    );
  }
  if (view.state === 'no_rows') {
    return (
      <Frame>
        <p className="text-xs text-text-secondary leading-relaxed">{OFF_EXCHANGE_NO_ROWS}</p>
        {view.window && (
          <p className="text-xxs text-text-tertiary">
            Fenêtre lue : du {view.window.from} au {view.window.to}.
          </p>
        )}
      </Frame>
    );
  }

  return (
    <Frame notServed={view.notServed}>
      <Calendar view={view} />
      {view.splits.length > 0 && (
        <p className="text-xs text-text-secondary leading-relaxed">
          Fractionnement le {view.splits.join(', ')} : FINRA publie les volumes tels que négociés, Yahoo
          les corrige. La part n’est pas calculée pour les semaines d’avant ({view.shareMissingCount}{' '}
          sur {view.weeksServed}).
        </p>
      )}
      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="text-left text-xxs uppercase tracking-wider text-text-tertiary border-b border-border">
              {['week', 'atsShares', 'atsShare', 'otcShares', 'otcShare', 'consolidated'].map((k) => (
                <th key={k} className="py-2 pr-4 font-medium whitespace-nowrap">
                  {COLUMN_LABELS[k]}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {view.weeks.map((w) => (
              <tr key={w.week} className="border-b border-border/50">
                <td className="py-2 pr-4 font-mono font-tabular text-text-secondary whitespace-nowrap">
                  {w.weekText ?? '—'}
                  {w.revised && (
                    <span className="ml-2 text-xxs font-sans text-text-tertiary italic">{OFF_EXCHANGE_REVISED}</span>
                  )}
                </td>
                <td className="py-2 pr-4 font-mono font-tabular text-text-primary">{w.atsSharesText}</td>
                {w.shareServed ? (
                  <td className="py-2 pr-4 font-mono font-tabular text-text-primary">{w.atsShareText ?? '—'}</td>
                ) : (
                  <ShareAbsent w={w} />
                )}
                <td className="py-2 pr-4 font-mono font-tabular text-text-primary">{w.otcSharesText}</td>
                {w.shareServed ? (
                  <td className="py-2 pr-4 font-mono font-tabular text-text-primary">{w.otcShareText ?? '—'}</td>
                ) : (
                  <ShareAbsent w={w} />
                )}
                <td className="py-2 pr-4 font-mono font-tabular text-text-secondary">{w.consolidatedText}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Provenance view={view} />
    </Frame>
  );
}

// Le calendrier AVANT les chiffres : la dernière semaine, sa date de
// publication et le délai mesuré du palier.
function Calendar({ view }) {
  const { tier, latest } = view;
  return (
    <div className="space-y-1 text-xs text-text-secondary leading-relaxed">
      {latest && (
        <p>
          Dernière semaine publiée : semaine du{' '}
          <span className="font-mono font-tabular text-text-primary">{latest.weekText ?? '—'}</span>, publiée
          par FINRA le <span className="font-mono font-tabular">{latest.publishedText ?? '—'}</span>
          {latest.ageDays != null && <> (il y a {latest.ageDays} j)</>}.
        </p>
      )}
      {tier && (
        <p>
          Palier <span className="text-text-primary">{tier.label ?? '—'}</span>
          {tier.lagDays != null ? (
            <>
              {' '}
              : FINRA publie une semaine {tier.lagDays} jours après son vendredi (délai mesuré). Cette donnée
              a donc plusieurs semaines par calendrier, ce n’est pas une panne.
            </>
          ) : (
            <> : délai de publication non mesuré pour ce palier.</>
          )}
        </p>
      )}
    </div>
  );
}

function ShareAbsent({ w }) {
  return (
    <td className="py-2 pr-4 text-xxs text-text-tertiary italic" title={w.reasonText ?? w.reasonCode ?? ''}>
      {'— '}
      {w.reasonText ? (
        <span>{w.reasonCode === 'split_in_window' ? 'avant fractionnement' : 'non calculée'}</span>
      ) : (
        <span className="font-mono">{w.reasonCode ?? 'non servie'}</span>
      )}
    </td>
  );
}

function Provenance({ view }) {
  const reasons = [...new Set(view.weeks.filter((w) => !w.shareServed && w.reasonText).map((w) => w.reasonText))];
  return (
    <div className="space-y-1 text-xxs text-text-tertiary leading-relaxed">
      {reasons.map((r) => (
        <p key={r}>Part absente : {r}.</p>
      ))}
      {view.revisedCount > 0 && (
        <p>
          {view.revisedCount} semaine{view.revisedCount > 1 ? 's' : ''} sur {view.weeksServed} révisée
          {view.revisedCount > 1 ? 's' : ''} par FINRA après sa publication : le chiffre affiché est le dernier publié.
        </p>
      )}
      {view.sources?.volumes && <p>Volumes : {view.sources.volumes}.</p>}
      {view.sources?.consolidated_volume && <p>Volume total : {view.sources.consolidated_volume}.</p>}
      {view.window && (
        <p>
          {view.weeksServed} semaines servies, fenêtre lue du {view.window.from} au {view.window.to}.
        </p>
      )}
    </div>
  );
}

function Frame({ children, notServed }) {
  return (
    <div className="bg-bg-card border border-border rounded-card p-5 space-y-3">
      <div className="space-y-1">
        <div className="flex items-center gap-2">
          <Layers size={16} strokeWidth={1.5} className="text-text-secondary" />
          <h3 className="text-xxs uppercase tracking-wider text-text-tertiary font-medium">{OFF_EXCHANGE_TITLE}</h3>
        </div>
        <p className="text-xs text-text-secondary leading-relaxed">{OFF_EXCHANGE_INTRO}</p>
        {/* Phrase servie par le back, rendue telle quelle. */}
        {notServed && <p className="text-xs text-text-secondary leading-relaxed">Non publié : {notServed}.</p>}
      </div>
      {children}
    </div>
  );
}
