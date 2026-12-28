import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { TrendBadge } from '../ui';
import { formatCurrency } from '../../utils/format';
import { unvaluedLine } from '../../utils/unvaluedLine';
import { totalPnlMissingReason } from '../../utils/dividendStatus';

function pnlColor(value) {
  if (value === null || value === undefined || Number.isNaN(value)) return 'text-text-secondary';
  return value >= 0 ? 'text-semantic-positive' : 'text-semantic-negative';
}

export default function PositionCard({ position }) {
  const {
    ticker,
    company,
    currency,
    current_value_eur,
    capital_pnl_pct,
    // Le total SERVI, comme en Synthèse (F103) : la carte additionnait ses termes
    // avec `?? 0`, et une ligne sans valeur y affichait « 0,00 € » en vert.
    total_pnl_eur: totalPnlEur,
  } = position;
  const unvalued = unvaluedLine(position);
  const totalMissing = totalPnlMissingReason(position);

  return (
    <Link
      to={`/ticker/${ticker}`}
      className="group flex flex-col bg-bg-card border border-border rounded-card p-4 transition-[transform,border-color] duration-150 ease-out hover:border-border-hover hover:-translate-y-0.5 motion-reduce:transition-none motion-reduce:hover:translate-y-0"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="font-mono text-xl font-semibold text-text-primary leading-tight">
            {ticker}
          </div>
          <div className="text-xxs text-text-tertiary truncate mt-0.5">
            {company || '—'}
          </div>
        </div>
        <span className="shrink-0 inline-block px-1.5 py-0.5 rounded-badge bg-bg-hover text-text-secondary text-xxs">
          {currency || '—'}
        </span>
      </div>

      <div className="mt-4 font-mono text-2xl font-semibold text-text-primary font-tabular">
        {formatCurrency(current_value_eur, 'EUR')}
      </div>
      {unvalued && <div className="text-xxs text-text-secondary">{unvalued.short}</div>}

      {/* F168-1 (Z3-1) : deux chiffres qui ne mesurent pas la même chose, et
          qui peuvent être de signes opposés — chacun dit ce qu'il compte. À
          gauche `capital_pnl_pct` = plus-value du titre en devise sur le
          prix de revient ; à droite `total_pnl_eur` = change et dividendes
          compris. */}
      <div className="mt-2 flex items-start justify-between gap-2">
        <div className="flex flex-col items-start">
          <TrendBadge value={capital_pnl_pct} />
          <span className="text-xxs text-text-tertiary mt-0.5">titre, en devise, hors change et dividendes</span>
        </div>
        <div className="flex flex-col items-end text-right">
          <span className={`font-mono text-sm font-tabular ${pnlColor(totalPnlEur)}`}>
            {totalPnlEur > 0 ? '+' : ''}
            {formatCurrency(totalPnlEur, 'EUR')}
          </span>
          <span className="text-xxs text-text-tertiary mt-0.5">
            {totalMissing ?? 'total en €, change et dividendes compris'}
          </span>
        </div>
      </div>

      <div className="mt-4 pt-3 border-t border-border flex items-center gap-1 text-xxs text-text-tertiary group-hover:text-text-secondary transition-colors">
        Voir l'analyse
        <ArrowRight size={11} strokeWidth={1.5} />
      </div>
    </Link>
  );
}
