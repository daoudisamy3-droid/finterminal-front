import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { LoadingSkeleton } from '../../ui';
import { useMarketsMovers } from '../../../hooks/useMarketsMovers';
import { formatCurrency, formatPercent } from '../../../utils/format';
import {
  countLine,
  moversPath,
  moversView,
  screenLabel,
  sessionLines,
  STRIP_SCREENS,
  stripView,
} from '../../../utils/marketsMovers';
import SymbolLink from './SymbolLink';

/**
 * Une colonne de la bande : un écran, ses cinq premières lignes dans l'ordre de
 * Yahoo, et SON filtre en une ligne — sans lui « plus fortes hausses » se lit
 * « du marché entier », alors que c'est parmi les sociétés qui passent le filtre.
 */
function StripColumn({ screen, enabled }) {
  const query = useMarketsMovers(screen, { enabled });
  const view = useMemo(
    () => stripView(moversView(query.data, { isLoading: query.isLoading || !enabled, isError: query.isError })),
    [query.data, query.isLoading, query.isError, enabled]
  );
  const title = screenLabel(screen);

  let body;
  if (view.state === 'pending') {
    body = <LoadingSkeleton className="h-40" />;
  } else if (view.state === 'failed') {
    body = <p className="text-xs text-text-secondary">Ce classement n’a pas pu être chargé.</p>;
  } else if (view.state === 'none') {
    body = (
      <p className="text-xs text-text-secondary">
        Classement indisponible pour l’instant : {view.reason ?? 'aucune donnée servie'}.
      </p>
    );
  } else if (view.state === 'empty') {
    body = (
      <p className="text-xs text-text-secondary">
        Yahoo ne rend aucune ligne pour ce classement à cet instant. Ce n’est pas une panne.
      </p>
    );
  } else {
    // La séance des cinq lignes montrées (F97) : un lundi matin, c'est le vendredi.
    const session = sessionLines(view.session);
    body = (
      <>
        <p className="text-xs text-text-primary">{session.title}</p>
        {session.details.length > 0 && (
          <p className="text-xxs text-text-secondary">{session.details.join(' · ')}</p>
        )}
        <p className="text-xxs text-text-tertiary">
          Filtre de Yahoo : {view.filters.served ? view.filters.lines.join(' · ') : 'non servi'}
        </p>
        <ol className="divide-y divide-border">
          {view.rows.map((r) => (
            <li key={`${r.rank}-${r.symbol}`} className="flex items-baseline gap-3 py-1.5">
              <span className="w-4 font-mono font-tabular text-xxs text-text-tertiary">{r.rank}</span>
              <span className="min-w-0 flex-1 text-xs">
                <SymbolLink symbol={r.symbol} />
                {r.name && <span className="block truncate text-xxs text-text-tertiary">{r.name}</span>}
              </span>
              <span className="font-mono font-tabular text-[13px] text-text-secondary whitespace-nowrap">
                {formatCurrency(r.price, r.currency)}
              </span>
              <span className="w-20 text-right font-mono font-tabular text-[13px] text-text-primary whitespace-nowrap">
                {formatPercent(r.changePercent, { alreadyPercent: true })}
              </span>
            </li>
          ))}
        </ol>
        <p className="text-xxs text-text-tertiary">{countLine(view)} · ordre de Yahoo, non retrié</p>
        {view.disclaimer && <p className="text-xxs text-text-tertiary">{view.disclaimer}</p>}
      </>
    );
  }

  return (
    <section className="bg-bg-card border border-border rounded-card p-4 space-y-2 min-w-0">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="text-sm font-semibold text-text-primary">{title}</h3>
        <Link to={moversPath(screen)} className="text-xxs text-text-secondary hover:text-text-primary underline-offset-2 hover:underline">
          Voir les 25 lignes et le filtre complet
        </Link>
      </div>
      {body}
    </section>
  );
}

/**
 * Marchés › Aperçu : hausses et baisses du jour, cinq lignes chacune (F2-b).
 * Deux requêtes, une par écran, parties seulement quand la bande arrive à
 * l'écran (`enabled`, `LazySection`) ; une panne de l'une ne retire pas l'autre.
 */
export default function MoversStrip({ enabled = true }) {
  return (
    <div className="space-y-2">
      <h2 className="text-[10px] uppercase tracking-[0.08em] font-medium text-text-secondary">Mouvements de la séance</h2>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {STRIP_SCREENS.map((s) => (
          <StripColumn key={s} screen={s} enabled={enabled} />
        ))}
      </div>
    </div>
  );
}
