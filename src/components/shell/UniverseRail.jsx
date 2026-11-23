import { Link } from 'react-router-dom';
import { usePortfolioSummary } from '../../hooks/usePortfolioSummary';
import { useWatchlist } from '../../hooks/useWatchlist';
import { useUiStore } from '../../stores/uiStore';
import { formatCurrency, formatPercent } from '../../utils/format';
import { tickerPath, useShellLocation } from './useShellLocation';

// Couleur du signe d'une variation : un nul, une absence ou un zéro restent neutres.
const tone = (value) =>
  value === null || value === undefined || Number.isNaN(value) || value === 0
    ? 'text-text-secondary'
    : value > 0
      ? 'text-semantic-positive'
      : 'text-semantic-negative';

function RailSection({ title, column, columnTitle, children }) {
  return (
    <section className="py-2">
      <header className="flex items-baseline justify-between px-3 pb-1">
        <h2 className="font-mono text-xxs font-semibold tracking-[0.14em] text-accent">{title}</h2>
        <span className="font-mono text-xxs text-text-secondary" title={columnTitle}>
          {column}
        </span>
      </header>
      {children}
    </section>
  );
}

function RailNote({ children, title }) {
  return (
    <p className="px-3 py-1 text-xxs text-text-secondary" title={title}>
      {children}
    </p>
  );
}

function RailRow({ symbol, value, valueClass, title, selected }) {
  return (
    <li>
      <Link
        to={tickerPath(symbol)}
        title={title}
        aria-current={selected ? 'page' : undefined}
        className={`flex items-center justify-between gap-2 px-3 py-[3px] font-mono text-xs tabular-nums transition-colors focus-visible:outline focus-visible:outline-1 focus-visible:-outline-offset-1 focus-visible:outline-select ${
          selected ? 'bg-select-bg text-text-primary shadow-[inset_2px_0_0_var(--ft-select)]' : 'text-text-primary hover:bg-bg-hover'
        }`}
      >
        <span className="min-w-0 truncate font-medium">{symbol}</span>
        <span className={`shrink-0 ${valueClass}`}>{value}</span>
      </Link>
    </li>
  );
}

// `capital_pnl_pct` est une FRACTION (mesuré sur la production le 2026-11-21 :
// TTAN 0,3295 pour +32,95 %), comme l'écran Portefeuille la lit (`TrendBadge`).
function Positions({ symbol }) {
  const { data, isLoading, isError, error } = usePortfolioSummary();
  if (isLoading) return <RailNote>Chargement…</RailNote>;
  if (isError || !data) return <RailNote title={error?.message}>— Portefeuille indisponible</RailNote>;
  const rows = data.open_positions ?? [];
  if (rows.length === 0) return <RailNote>Aucune position ouverte</RailNote>;
  return (
    <ul>
      {rows.map((p) => (
        <RailRow
          key={p.ticker}
          symbol={p.ticker}
          selected={p.ticker === symbol}
          value={formatPercent(p.capital_pnl_pct)}
          valueClass={tone(p.capital_pnl_pct)}
          title={[p.company, `cours ${formatCurrency(p.current_price_native, p.currency ?? null)}`, 'plus-value latente sur le prix de revient']
            .filter(Boolean)
            .join(' · ')}
        />
      ))}
    </ul>
  );
}

// Les cellules viennent de `watchlistView` : `display` vaut « — » sur un nul,
// `why` en dit la raison servie.
function Watchlist({ symbol }) {
  const { data, isLoading, isError, error } = useWatchlist();
  if (isLoading) return <RailNote>Chargement…</RailNote>;
  if (isError || !data) return <RailNote title={error?.message}>— Liste de suivi indisponible</RailNote>;
  if (data.rows.length === 0) return <RailNote>Aucun titre suivi</RailNote>;
  return (
    <ul>
      {data.rows.map((r) => (
        <RailRow
          key={r.symbol}
          symbol={r.symbol}
          selected={r.symbol === symbol}
          value={r.change1d.display}
          valueClass={tone(r.change1d.value)}
          title={[r.company, `clôture ${r.lastClose.display}${r.lastCloseDate ? ` du ${r.lastCloseDate}` : ''}`, r.change1d.why]
            .filter(Boolean)
            .join(' · ')}
        />
      ))}
    </ul>
  );
}

// Récents (F3-f) : les fiches ouvertes, la plus récente en tête. Rien n'est lu
// au back : la liste vient du navigateur, donc pas de chargement ni d'erreur.
function Recents({ symbol }) {
  const recents = useUiStore((s) => s.recents);
  const clearRecents = useUiStore((s) => s.clearRecents);
  if (recents.length === 0) return <RailNote>Aucun titre consulté</RailNote>;
  return (
    <>
      <ul>
        {recents.map((r) => (
          <RailRow key={r} symbol={r} selected={r === symbol} value="" valueClass="" title={`Rouvrir la fiche de ${r}`} />
        ))}
      </ul>
      <button
        type="button"
        onClick={clearRecents}
        className="px-3 py-1 text-left font-mono text-xxs text-text-secondary hover:text-text-primary focus-visible:outline focus-visible:outline-1 focus-visible:outline-select"
      >
        Effacer les récents
      </button>
    </>
  );
}

/**
 * Rail UNIVERS : positions ouvertes et liste de suivi ; un clic ouvre la fiche,
 * la ligne du titre affiché est surlignée. Les valeurs viennent telles quelles
 * de `/portfolio/summary` et `/portfolio/watchlist` (mêmes clés de requête que
 * les écrans Portefeuille : aucun appel en double) ; une valeur absente s'écrit
 * « — ». Masqué sous 900 px, il n'est alors pas monté et ne lit rien.
 */
export default function UniverseRail() {
  const { symbol } = useShellLocation();
  return (
    <aside aria-label="Univers" className="flex h-full flex-col overflow-y-auto border-r border-border bg-bg">
      <RailSection title="POSITIONS" column="PV %" columnTitle="Plus-value latente sur le prix de revient">
        <Positions symbol={symbol} />
      </RailSection>
      <RailSection title="RÉCENTS" column="" columnTitle="Fiches ouvertes sur ce navigateur">
        <Recents symbol={symbol} />
      </RailSection>
      <RailSection title="LISTE DE SUIVI" column="JOUR %" columnTitle="Variation sur la dernière séance close">
        <Watchlist symbol={symbol} />
      </RailSection>
      <p className="mt-auto flex flex-col border-t border-border px-3 py-2 font-mono text-xxs leading-relaxed text-text-secondary">
        <span>SRC /portfolio/summary</span>
        <span className="pl-[4ch]">/portfolio/watchlist</span>
      </p>
    </aside>
  );
}
