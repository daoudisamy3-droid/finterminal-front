import { DataUnavailable } from '../ui';
import { formatDateShort } from '../../utils/date';
import { formatNumber } from '../../utils/format';
import {
  estimatesCurrencyNote,
  forwardEstimatesView,
  formatLargeAmount,
  isMissing,
} from '../../utils/analysts';

const TH = 'text-xxs uppercase tracking-wider text-text-tertiary font-medium py-2 px-4';
const TD = 'py-2 px-4 font-mono font-tabular';

function rangeText(low, high) {
  if (isMissing(low) || isMissing(high)) return '—';
  return `${formatNumber(low, 2)} – ${formatNumber(high, 2)}`;
}

// `fallbackCurrency` ne sert qu'aux lignes dont la source ne donne pas de
// devise (FMP). Une ligne yfinance porte `reportedCurrency`, la devise de
// publication des comptes, qui peut différer de la devise de cotation du
// profil : RIO.L cote en GBp et prévoit en USD.
export default function ForwardEstimatesTable({ estimates, fallbackCurrency = null }) {
  const view = forwardEstimatesView(estimates, { fallbackCurrency });
  if (!view) {
    return (
      <div className="bg-bg-card border border-border rounded-card p-4">
        <DataUnavailable reason="La source ne sert que des exercices clos : aucune estimation d’exercice à venir à afficher." />
      </div>
    );
  }

  return (
    <div className="bg-bg-card border border-border rounded-card overflow-hidden">
      <div className="px-4 py-3 border-b border-border flex items-baseline justify-between gap-3 flex-wrap">
        <h3 className="text-sm font-semibold text-text-primary">
          Estimations prévisionnelles (consensus analystes)
        </h3>
        {view.sourceLabel && (
          <span className="text-xxs text-text-tertiary">Source : {view.sourceLabel}</span>
        )}
      </div>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse">
          <thead>
            <tr className="border-b border-border">
              <th className={`${TH} text-left`}>Exercice</th>
              <th className={`${TH} text-right`}>CA (moy.)</th>
              {view.showEbitda && <th className={`${TH} text-right`}>EBITDA (moy.)</th>}
              {view.showNetIncome && <th className={`${TH} text-right`}>Résultat net</th>}
              <th className={`${TH} text-right`}>BPA (moy.)</th>
              <th className={`${TH} text-right`}>BPA (bas–haut)</th>
              {view.showYearAgo && <th className={`${TH} text-right`}>BPA N-1</th>}
              <th className={`${TH} text-right`}>Analystes BPA / CA</th>
            </tr>
          </thead>
          <tbody>
            {view.rows.map((row) => (
              <tr
                key={row.key}
                className="border-b border-border last:border-b-0 hover:bg-bg-hover transition-colors"
              >
                <td className="text-left py-2 px-4 whitespace-nowrap">
                  <span className="text-sm text-text-primary font-mono font-tabular">{row.year}</span>
                  <span className="block text-xxs text-text-tertiary">
                    {row.periodText ? `${row.periodText} · ` : ''}clôture {formatDateShort(row.date)}
                  </span>
                </td>
                <td className={`${TD} text-right text-[13px] text-text-primary`}>
                  {formatLargeAmount(row.revenueAvg, row.currency)}
                </td>
                {view.showEbitda && (
                  <td className={`${TD} text-right text-[13px] text-text-secondary`}>
                    {formatLargeAmount(row.ebitdaAvg, row.currency)}
                  </td>
                )}
                {view.showNetIncome && (
                  <td className={`${TD} text-right text-[13px] text-text-secondary`}>
                    {formatLargeAmount(row.netIncomeAvg, row.currency)}
                  </td>
                )}
                <td className={`${TD} text-right text-[13px] text-text-primary`}>
                  {formatNumber(row.epsAvg, 2)}
                </td>
                <td className={`${TD} text-right text-xs text-text-tertiary whitespace-nowrap`}>
                  {rangeText(row.epsLow, row.epsHigh)}
                </td>
                {view.showYearAgo && (
                  <td className={`${TD} text-right text-[13px] text-text-secondary`}>
                    {formatNumber(row.yearAgoEps, 2)}
                  </td>
                )}
                <td className={`${TD} text-right text-[13px] text-text-tertiary whitespace-nowrap`}>
                  {isMissing(row.numAnalystsEps) ? '—' : formatNumber(row.numAnalystsEps, 0)}
                  {' / '}
                  {isMissing(row.numAnalystsRevenue) ? '—' : formatNumber(row.numAnalystsRevenue, 0)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="px-4 py-2 border-t border-border text-xxs text-text-tertiary leading-relaxed">
        {estimatesCurrencyNote(view)}
        {view.showYearAgo &&
          ' BPA N-1 : le BPA de l’exercice précédent selon Yahoo — publié (parfois ajusté) pour l’exercice en cours, mais simple consensus de l’exercice en cours pour l’exercice suivant.'}
      </p>
    </div>
  );
}
