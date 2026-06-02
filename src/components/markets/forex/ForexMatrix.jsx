import { formatNumber } from '../../../utils/format';
import { CURRENCY_KEYS, getRate, decimalsFor } from './forexUtils';
import { SEMANTIC_COLORS } from '../colors';

const SANS = 'system-ui, -apple-system, BlinkMacSystemFont, Inter, sans-serif';

export default function ForexMatrix({ data }) {
  return (
    <div
      className="overflow-x-auto"
      style={{
        backgroundColor: SEMANTIC_COLORS.cardBg,
        border: `0.5px solid ${SEMANTIC_COLORS.cardBorder}`,
        borderRadius: '10px',
      }}
    >
      <table className="w-full border-collapse" style={{ fontFamily: SANS }}>
        <thead>
          <tr style={{ borderBottom: `0.5px solid ${SEMANTIC_COLORS.cardBorder}` }}>
            <th
              className="text-[10px] uppercase tracking-[0.08em] font-medium py-2 px-3 text-left"
              style={{ color: SEMANTIC_COLORS.textSecondary }}
            >
              Vendu / Acheté
            </th>
            {CURRENCY_KEYS.map((to) => (
              <th
                key={to}
                className="text-[10px] uppercase tracking-[0.08em] font-medium py-2 px-3 text-right"
                style={{ color: SEMANTIC_COLORS.textSecondary }}
              >
                {to}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {CURRENCY_KEYS.map((from) => (
            <tr key={from} style={{ borderBottom: `0.5px solid ${SEMANTIC_COLORS.cardBorder}` }}>
              <td
                className="py-2 px-3 text-[11px] uppercase tracking-[0.08em] font-medium"
                style={{ color: SEMANTIC_COLORS.textSecondary }}
              >
                {from}
              </td>
              {CURRENCY_KEYS.map((to) => {
                if (from === to) {
                  return (
                    <td
                      key={to}
                      className="py-2 px-3 text-right font-mono font-tabular text-[12px]"
                      style={{ color: SEMANTIC_COLORS.textTertiary }}
                    >
                      1,0000
                    </td>
                  );
                }
                const rate = getRate(data, from, to);
                return (
                  <td
                    key={to}
                    className="py-2 px-3 text-right font-mono font-tabular text-[12px]"
                    style={{ color: SEMANTIC_COLORS.textPrimary }}
                  >
                    {rate !== null ? formatNumber(rate, decimalsFor(rate)) : '—'}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
