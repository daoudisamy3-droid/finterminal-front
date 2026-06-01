import { formatNumber, formatPercent } from '../../../utils/format';
import { COMMODITY_LABELS, USX_KEYS } from '../labels';

function pnlColor(value) {
  if (value === null || value === undefined || Number.isNaN(value)) return 'text-text-secondary';
  return value >= 0 ? 'text-semantic-positive' : 'text-semantic-negative';
}

function normalizePrice(key, item) {
  if (!item) return null;
  if (!USX_KEYS.has(key) && item.currency !== 'USX') return item.price ?? null;
  return item.price !== null && item.price !== undefined ? item.price / 100 : null;
}

const AG_KEYS = ['WHEAT', 'CORN'];

export default function AgricultureTable({ data }) {
  return (
    <div className="bg-bg-card border border-border rounded-card overflow-hidden">
      <div className="px-4 py-3 border-b border-border">
        <div className="text-xxs uppercase tracking-wider text-text-tertiary">Agriculture</div>
      </div>
      <table className="w-full border-collapse">
        <thead>
          <tr className="border-b border-border">
            <th className="text-xxs uppercase tracking-wider text-text-tertiary font-medium py-2 px-3 text-left">
              Produit
            </th>
            <th className="text-xxs uppercase tracking-wider text-text-tertiary font-medium py-2 px-3 text-right">
              Prix
            </th>
            <th className="text-xxs uppercase tracking-wider text-text-tertiary font-medium py-2 px-3 text-right">
              Jour
            </th>
          </tr>
        </thead>
        <tbody>
          {AG_KEYS.map((k) => {
            const item = data?.[k];
            const price = normalizePrice(k, item);
            return (
              <tr key={k} className="border-b border-border last:border-b-0 hover:bg-bg-hover transition-colors">
                <td className="py-2 px-3 text-text-primary font-medium">
                  {COMMODITY_LABELS[k] || k}
                </td>
                <td className="py-2 px-3 text-right font-mono font-tabular text-text-primary text-[13px]">
                  {price !== null ? `${formatNumber(price, 2)} $/bu` : '—'}
                </td>
                <td className={`py-2 px-3 text-right font-mono font-tabular text-[13px] ${pnlColor(item?.percent_change)}`}>
                  {formatPercent(item?.percent_change, { alreadyPercent: true })}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
