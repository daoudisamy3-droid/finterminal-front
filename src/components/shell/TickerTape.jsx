import { useMemo, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import { useAfterFirstPaint } from '../../hooks/useAfterFirstPaint';
import { useMarketsIndices } from '../../hooks/useMarketsIndices';
import { useMarketsForex } from '../../hooks/useMarketsForex';
import { useMarketsCommodities } from '../../hooks/useMarketsCommodities';
import { priceDecimals, tapeItems, tapeTitle, toneOf } from '../../utils/tickerTape';
import { formatNumber, formatPercent } from '../../utils/format';

function TapeList({ items, hidden }) {
  return (
    <ul aria-hidden={hidden ? 'true' : undefined} className="ft-tape-list flex shrink-0 items-center gap-6 pr-6">
      {items.map((item) => (
        <li
          key={item.key}
          title={tapeTitle(item)}
          data-stale={item.stale ? 'true' : undefined}
          className={`flex items-baseline gap-2 whitespace-nowrap font-mono text-xxs${item.stale ? ' opacity-60' : ''}`}
        >
          <span className="text-tape-muted">{item.label}</span>
          <span className="font-tabular text-tape-text">{formatNumber(item.price, priceDecimals(item))}</span>
          <span data-tone={toneOf(item.pct)} className="ft-tape-pct font-tabular">
            {formatPercent(item.pct, { alreadyPercent: true })}
          </span>
        </li>
      ))}
    </ul>
  );
}

/**
 * Partie affichée du bandeau : reçoit les éléments déjà calculés. Aucun élément
 * → rien du tout (jamais une bande vide qui défile). La seconde copie de la
 * liste ne sert qu'à boucler sans saut : elle est cachée aux lecteurs d'écran.
 */
export function TickerTapeView({ items }) {
  const [paused, setPaused] = useState(false);
  if (!items || items.length === 0) return null;
  return (
    <div data-paused={paused ? 'true' : 'false'} className="ft-tape flex h-9 min-w-0 items-center border-b border-l border-border bg-tape-bg">
      <div
        role="group"
        aria-label="Indices, changes et matières premières"
        tabIndex={0}
        className="ft-tape-viewport min-w-0 flex-1 overflow-hidden focus-visible:outline focus-visible:outline-1 focus-visible:-outline-offset-1 focus-visible:outline-accent"
      >
        <div className="ft-tape-track flex w-max">
          <TapeList items={items} />
          <TapeList items={items} hidden />
        </div>
      </div>
      <button
        type="button"
        aria-label={paused ? 'Relancer le bandeau' : 'Mettre en pause le bandeau'}
        aria-pressed={paused}
        onClick={() => setPaused((p) => !p)}
        className="mx-2 shrink-0 rounded p-1 text-tape-muted hover:text-tape-text focus-visible:outline focus-visible:outline-1 focus-visible:outline-accent"
      >
        {paused ? <Play size={12} aria-hidden="true" /> : <Pause size={12} aria-hidden="true" />}
      </button>
    </div>
  );
}

/**
 * Bandeau défilant (F3-e, lot 3 du labo, tâche 5) : indices, changes et
 * matières des trois routes que Marchés lit déjà (mêmes clés de requête, aucun
 * appel en double, aucune route neuve). Les requêtes partent après le premier
 * affichage ; une route en panne ou sans source (`source: "none"`, `data` vide)
 * n'enlève que sa part. La coquille ne le monte pas sous 900 px.
 */
export default function TickerTape() {
  const ready = useAfterFirstPaint();
  const indices = useMarketsIndices({ enabled: ready });
  const forex = useMarketsForex({ enabled: ready });
  const commodities = useMarketsCommodities({ enabled: ready });

  const items = useMemo(
    () =>
      tapeItems({
        indices: indices.data?.data,
        forex: forex.data?.data,
        commodities: commodities.data?.data,
        stale: {
          indices: indices.data?.stale,
          forex: forex.data?.stale,
          commodities: commodities.data?.stale,
        },
      }),
    [indices.data, forex.data, commodities.data]
  );

  return <TickerTapeView items={items} />;
}
