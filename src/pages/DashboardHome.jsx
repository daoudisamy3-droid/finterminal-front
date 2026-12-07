import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import {
  SectionHeader,
  DataUnavailable,
  LoadingSkeleton,
} from '../components/ui';
import PositionCard from '../components/dashboard/PositionCard';
import AllLinesDetails from '../components/portfolio/AllLinesDetails';
import RealizedNotes from '../components/portfolio/RealizedNotes';
import { usePortfolioSummary } from '../hooks/usePortfolioSummary';
import { allLinesView } from '../utils/allLines';
import { realizedView } from '../utils/realizedPnl';
import { missingValueNote, soldLineNote } from '../utils/unvaluedLine';
import { formatCurrency } from '../utils/format';
import { formatDateLong } from '../utils/date';

const POPULAR_TICKERS = ['AAPL', 'NVDA', 'MSFT', 'TSLA', 'AMZN', 'GOOGL', 'META', 'NFLX'];

function pnlColor(value) {
  if (value === null || value === undefined || Number.isNaN(value)) return 'text-text-secondary';
  return value >= 0 ? 'text-semantic-positive' : 'text-semantic-negative';
}

export default function DashboardHome() {
  const { data, isLoading, isError } = usePortfolioSummary();

  return (
    <div className="p-6">
      <div className="max-w-7xl mx-auto space-y-8">
        {isLoading ? (
          <DashboardSkeleton />
        ) : (
          <DashboardContent data={isError ? null : data} />
        )}
      </div>
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-8">
      <LoadingSkeleton className="h-[300px]" />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((i) => (
          <LoadingSkeleton key={i} className="h-[180px]" />
        ))}
      </div>
    </div>
  );
}

function DashboardContent({ data }) {
  const openPositions = data?.open_positions ?? [];
  const closedPositions = data?.closed_positions ?? [];
  const totals = data?.totals;
  const isEmpty =
    !data || (openPositions.length === 0 && closedPositions.length === 0);

  return (
    <>
      {isEmpty ? (
        <EmptyHero hasError={!data} />
      ) : (
        <PortfolioHero totals={totals} missing={missingValueNote(data)} />
      )}

      {openPositions.length > 0 && (
        <section>
          <SectionHeader title="Mes positions" />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {openPositions.map((pos) => (
              <PositionCard key={pos.ticker} position={pos} />
            ))}
          </div>
        </section>
      )}

      {closedPositions.length > 0 && (
        <ClosedPositions positions={closedPositions} summary={data} />
      )}

      <PopularTickers />
    </>
  );
}

// `missing` : les lignes que la valeur totale ne compte pas (F103).
function PortfolioHero({ totals, missing }) {
  const value = totals?.current_value_eur;
  // Lignes vendues comprises (F98) : `total_pnl_eur` ne compte que les ouvertes.
  const all = allLinesView(totals);

  return (
    <section className="relative overflow-hidden bg-bg-card border border-border rounded-card p-8 min-h-[280px] flex flex-col justify-between animate-[fade-in_300ms_ease-out]">
      <div
        className="pointer-events-none absolute -top-24 -right-24 h-64 w-64 rounded-full opacity-10 blur-3xl bg-sunset-orange"
        aria-hidden="true"
      />
      <div className="relative">
        <h1 className="text-2xl font-semibold text-text-primary">Bonjour</h1>
        <p className="text-xs text-text-secondary mt-1 capitalize">
          {formatDateLong(new Date())}
        </p>
      </div>

      <div className="relative mt-6 flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
        <div data-testid="portfolio-value">
          <div className="text-xxs uppercase tracking-wider text-text-tertiary mb-2">
            Valeur de mon portefeuille
          </div>
          <div className="font-mono font-semibold text-text-primary font-tabular text-5xl leading-none">
            {formatCurrency(value, 'EUR')}
          </div>
          {missing && <p className="mt-2 text-xs text-text-secondary">{missing}</p>}
        </div>

        <div className="md:text-right" data-testid="all-lines">
          <div className="text-xxs uppercase tracking-wider text-text-tertiary mb-2">
            Performance totale depuis l'origine
          </div>
          <div
            className={`font-mono font-semibold font-tabular text-2xl leading-tight ${pnlColor(all.pnlEur)}`}
          >
            {all.pnlText}
          </div>
          <div className="mt-1">
            <AllLinesDetails view={all} />
          </div>
        </div>
      </div>

      <div className="relative mt-6">
        <Link
          to="/portfolio"
          className="inline-flex items-center gap-1.5 text-sm text-text-secondary hover:text-text-primary transition-colors"
        >
          Voir le détail de mon portefeuille
          <ArrowRight size={14} strokeWidth={1.5} />
        </Link>
      </div>
    </section>
  );
}

function EmptyHero({ hasError }) {
  return (
    <section className="relative overflow-hidden bg-bg-card border border-border rounded-card p-8 min-h-[280px] flex flex-col items-center justify-center text-center gap-3">
      <div
        className="pointer-events-none absolute -top-24 -right-24 h-64 w-64 rounded-full opacity-10 blur-3xl bg-sunset-orange"
        aria-hidden="true"
      />
      <div className="relative space-y-3 flex flex-col items-center">
        {hasError ? (
          <DataUnavailable reason="Impossible de charger le portefeuille pour l'instant" />
        ) : (
          <>
            <h1 className="text-2xl font-semibold text-text-primary">
              Bienvenue sur FinTerminal
            </h1>
            <p className="text-sm text-text-secondary">
              Aucune transaction enregistrée pour l'instant
            </p>
          </>
        )}
        {/* REPOINTÉ, pas supprimé — et l'arbitrage tient à deux mesures.
            « Importer mes transactions » menait à /portfolio, qui n'a aucun
            écran d'import : une promesse non tenue, pas un lien mort. Mais
            `EmptyHero` ne se rend QUE portefeuille vide, donc ce bouton n'est
            pas affiché aujourd'hui (4 lignes ouvertes, 2 clôturées) —
            supprimer ce que personne ne voit ne corrige rien de visible. Et
            il apparaît exactement dans l'état où le bouton de saisie devra se
            trouver : le retirer maintenant obligerait à le recréer.
            L'ancre `#nouvelle` ouvre le formulaire, qui vit sous
            Portefeuille › Transactions depuis F1-f-2. */}
        <Link
          to="/portefeuille/transactions#nouvelle"
          className="mt-2 inline-flex items-center gap-1.5 h-9 px-4 rounded-btn bg-bg-hover border border-border text-sm text-text-primary hover:border-border-hover transition-colors"
        >
          Ajouter une transaction
          <ArrowRight size={14} strokeWidth={1.5} />
        </Link>
      </div>
    </section>
  );
}

function ClosedPositions({ positions, summary }) {
  // F99 : la règle de change du total, et les ventes de lignes encore
  // détenues qu'il compte (D132) — elles ne sont pas dans la liste ci-dessous.
  const view = realizedView(summary);
  const realized = view.value;

  return (
    <section>
      <SectionHeader
        title="Positions clôturées"
        action={
          <Link
            to="/portfolio"
            className="inline-flex items-center gap-1 text-xs text-text-secondary hover:text-text-primary transition-colors"
          >
            Voir tout dans le détail
            <ArrowRight size={12} strokeWidth={1.5} />
          </Link>
        }
      />
      <div className="bg-bg-card border border-border rounded-card">
        <div className="flex items-center justify-between px-4 py-3 border-b border-border">
          <span className="text-xs text-text-secondary">P&L réalisé total</span>
          <span className={`font-mono font-tabular text-sm font-semibold ${pnlColor(realized)}`}>
            {realized > 0 ? '+' : ''}
            {formatCurrency(realized, 'EUR')}
          </span>
        </div>
        <div className="divide-y divide-border">
          {positions.map((pos, idx) => (
            <div
              key={`${pos.ticker}-${idx}`}
              data-testid="closed-line"
              className="flex items-center justify-between px-4 py-2.5"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="font-mono font-semibold text-text-primary">
                  {pos.ticker}
                </span>
                <span className="text-xs text-text-secondary truncate">
                  {pos.company}
                </span>
                <span className="shrink-0 inline-block px-1.5 py-0.5 rounded-badge bg-bg-hover text-text-tertiary text-xxs">
                  {pos.currency || '—'}
                </span>
              </div>
              <div className="text-right">
                <span className={`font-mono font-tabular text-sm ${pnlColor(pos.realized_pnl_eur)}`}>
                  {pos.realized_pnl_eur > 0 ? '+' : ''}
                  {formatCurrency(pos.realized_pnl_eur, 'EUR')}
                </span>
                {soldLineNote(pos) && (
                  <div className="text-xxs text-text-tertiary">{soldLineNote(pos)}</div>
                )}
              </div>
            </div>
          ))}
        </div>
        <RealizedNotes view={view} className="px-4 py-2.5 border-t border-border" />
      </div>
    </section>
  );
}

function PopularTickers() {
  const navigate = useNavigate();

  return (
    <section>
      <SectionHeader title="Tickers populaires" />
      <div className="flex flex-wrap gap-2">
        {POPULAR_TICKERS.map((symbol) => (
          <button
            key={symbol}
            type="button"
            onClick={() => navigate(`/ticker/${symbol}`)}
            className="font-mono text-sm px-3 h-8 rounded-btn bg-bg-card border border-border text-text-secondary hover:text-text-primary hover:border-border-hover transition-colors"
          >
            {symbol}
          </button>
        ))}
      </div>
    </section>
  );
}
