import { useState } from 'react';
import { formatLargeNumber, formatPercent, formatNumber } from '../../utils/format';
import { formatDateShort } from '../../utils/date';

export default function HoldersTable({ institutional, mutualfund, currency = 'USD' }) {
  const [view, setView] = useState('institutional');
  const currencySymbol =
    currency === 'EUR' ? '€' : currency === 'GBP' ? '£' : '$';

  const rows = view === 'institutional' ? institutional : mutualfund;

  return (
    <div className="bg-bg-card border border-border rounded-card overflow-hidden">
      <div className="px-4 py-3 border-b border-border flex items-center justify-between gap-3">
        <h3 className="text-sm font-semibold text-text-primary">Top holders</h3>
        <div className="flex gap-1">
          <button
            onClick={() => setView('institutional')}
            className={`px-3 py-1 rounded-btn text-xs font-medium transition-colors ${
              view === 'institutional'
                ? 'bg-bg-hover text-text-primary'
                : 'text-text-secondary hover:text-text-primary'
            }`}
          >
            Institutions
          </button>
          <button
            onClick={() => setView('mutualfund')}
            className={`px-3 py-1 rounded-btn text-xs font-medium transition-colors ${
              view === 'mutualfund'
                ? 'bg-bg-hover text-text-primary'
                : 'text-text-secondary hover:text-text-primary'
            }`}
          >
            Fonds communs
          </button>
        </div>
      </div>

      {!rows || rows.length === 0 ? (
        <div className="text-text-tertiary text-sm py-8 text-center px-4">
          Aucune donnée disponible
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse">
            <thead>
              <tr className="border-b border-border">
                <th className="text-left text-xxs uppercase tracking-wider text-text-tertiary font-medium py-2 px-3">
                  Holder
                </th>
                <th className="text-right text-xxs uppercase tracking-wider text-text-tertiary font-medium py-2 px-3">
                  % détenu
                </th>
                <th className="text-right text-xxs uppercase tracking-wider text-text-tertiary font-medium py-2 px-3">
                  Actions
                </th>
                <th className="text-right text-xxs uppercase tracking-wider text-text-tertiary font-medium py-2 px-3">
                  Valeur
                </th>
                <th className="text-right text-xxs uppercase tracking-wider text-text-tertiary font-medium py-2 px-3">
                  Δ %
                </th>
                <th className="text-right text-xxs uppercase tracking-wider text-text-tertiary font-medium py-2 px-3">
                  Date
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((h, idx) => {
                const pctChangeColor =
                  h.pctChange === null || h.pctChange === undefined
                    ? 'text-text-tertiary'
                    : h.pctChange >= 0
                    ? 'text-semantic-positive'
                    : 'text-semantic-negative';
                return (
                  <tr
                    key={`${h.holder}-${idx}`}
                    className="border-b border-border last:border-b-0 hover:bg-bg-hover transition-colors"
                  >
                    <td
                      className="py-2 px-3 text-sm text-text-primary max-w-[280px] truncate"
                      title={h.holder}
                    >
                      {h.holder.trim()}
                    </td>
                    <td className="py-2 px-3 text-right font-mono text-[13px] text-text-primary font-tabular">
                      {h.pctHeld !== null && h.pctHeld !== undefined
                        ? formatPercent(h.pctHeld, {
                            alreadyPercent: false,
                            withSign: false,
                            decimals: 2,
                          })
                        : '—'}
                    </td>
                    <td className="py-2 px-3 text-right font-mono text-[13px] text-text-secondary font-tabular">
                      {h.shares ? formatNumber(h.shares, 0) : '—'}
                    </td>
                    <td className="py-2 px-3 text-right font-mono text-[13px] text-text-primary font-tabular">
                      {h.value ? formatLargeNumber(h.value, currencySymbol) : '—'}
                    </td>
                    <td
                      className={`py-2 px-3 text-right font-mono text-[13px] font-tabular ${pctChangeColor}`}
                    >
                      {h.pctChange !== null && h.pctChange !== undefined
                        ? formatPercent(h.pctChange, {
                            alreadyPercent: false,
                            withSign: true,
                            decimals: 2,
                          })
                        : '—'}
                    </td>
                    <td className="py-2 px-3 text-right font-mono text-xs text-text-tertiary whitespace-nowrap">
                      {h.dateReported ? formatDateShort(h.dateReported) : '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
