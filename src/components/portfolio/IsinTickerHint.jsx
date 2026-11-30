import { named } from '../../utils/isinTicker';

const CHIP =
  'px-2 py-1 rounded-btn border border-border text-xxs font-mono text-text-primary ' +
  'hover:border-border-hover hover:bg-bg-hover transition-colors';

function Line({ children }) {
  return <p className="text-xs text-text-secondary leading-relaxed">{children}</p>;
}

/**
 * Sous le formulaire : ce que l'ISIN tapé dit du ticker (F49).
 *
 * En modification, aucun refus n'est annoncé : la route compte la ligne en cours,
 * le back l'écarte à l'enregistrement.
 */
export default function IsinTickerHint({ query, view, ticker, editing, onPick }) {
  if (query.isLoading && query.fetchStatus !== 'idle') {
    return <Line>Recherche du ticker de cet ISIN…</Line>;
  }
  if (query.isError) {
    return <Line>Ticker non retrouvé depuis l’ISIN : lecture en échec. Le titre se tape à la main.</Line>;
  }
  if (!view) return null;
  if (view.state === 'invalid') {
    return <p className="text-xs text-semantic-negative">{String(view.detail)}</p>;
  }

  const typed = ticker.trim().toUpperCase();
  const refused = !editing && typed !== '' && view.entered.length > 0 && !view.entered.includes(typed);

  const entry = (symbol) => (
    <button key={symbol} type="button" className={CHIP} onClick={() => onPick({ symbol })}>
      {view.state === 'entered' ? `Utiliser ${symbol}` : symbol}
    </button>
  );

  if (view.state === 'entered') {
    if (typed === view.ticker) return <Line>Déjà saisi sous « {view.ticker} ».</Line>;
    return (
      <div className="flex flex-wrap items-center gap-2">
        <Line>
          Cet ISIN est déjà saisi sous « {view.ticker} »
          {refused ? `, pas sous « ${typed} » : l’envoi sera refusé.` : '.'}
        </Line>
        {entry(view.ticker)}
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {view.state === 'several' && (
        <div className="flex flex-wrap items-center gap-2">
          <Line>
            Saisi sous {named(view.entered)} : aucun n’est choisi.
            {refused ? ' Un autre titre sera refusé à l’envoi.' : ''}
          </Line>
          {view.entered.map(entry)}
        </div>
      )}
      {view.state === 'never' && <Line>Cet ISIN n’a encore jamais été saisi.</Line>}
      {view.state === 'unknown' && <Line>Aucun ticker servi pour cet ISIN ({view.reason}).</Line>}
      {view.proposals.length === 0 ? (
        <Line>Aucune cotation de la base ne porte cet ISIN : le titre se tape à la main.</Line>
      ) : (
        <>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Cotations proposées">
            {view.proposals.map((p) => (
              <button
                key={p.symbol}
                type="button"
                className={CHIP}
                title={p.name ?? undefined}
                onClick={() => onPick(p)}
              >
                {p.exchange ? `${p.symbol} · ${p.exchange}` : p.symbol}
              </button>
            ))}
          </div>
          {view.note && <Line>{view.note}</Line>}
        </>
      )}
    </div>
  );
}
