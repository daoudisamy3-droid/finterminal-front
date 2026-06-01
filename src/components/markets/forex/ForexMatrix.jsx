import { formatNumber } from '../../../utils/format';
import { CURRENCY_KEYS, getRate, decimalsFor } from './forexUtils';

export default function ForexMatrix({ data }) {
  return (
    <div className="bg-bg-card border border-border rounded-card overflow-x-auto">
      <table className="w-full border-collapse">
        <thead>
          <tr className="border-b border-border">
            <th className="text-xxs uppercase tracking-wider text-text-tertiary font-medium py-2 px-3 text-left">
              Vendu / Acheté
            </th>
            {CURRENCY_KEYS.map((to) => (
              <th
                key={to}
                className="text-xxs uppercase tracking-wider text-text-tertiary font-medium py-2 px-3 text-right"
              >
                {to}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {CURRENCY_KEYS.map((from) => (
            <tr key={from} className="border-b border-border last:border-b-0">
              <td className="py-2 px-3 text-text-secondary text-xs uppercase tracking-wider font-medium">
                {from}
              </td>
              {CURRENCY_KEYS.map((to) => {
                if (from === to) {
                  return (
                    <td
                      key={to}
                      className="py-2 px-3 text-right font-mono text-text-tertiary font-tabular text-[13px]"
                    >
                      1,0000
                    </td>
                  );
                }
                const rate = getRate(data, from, to);
                return (
                  <td
                    key={to}
                    className="py-2 px-3 text-right font-mono text-text-primary font-tabular text-[13px]"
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
