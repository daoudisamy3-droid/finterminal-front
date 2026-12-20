import { formatLargeNumber, formatNumber, currencySymbol as symbolFor } from '../../utils/format';

export default function FundamentalsTable({ title, rows, years, currency = null }) {
  if (!rows || rows.length === 0 || !years || years.length === 0) return null;

  const currencySymbol = symbolFor(currency);

  const formatValue = (value, label) => {
    if (value === null || value === undefined) return '—';
    if (label && label.includes('EPS')) return formatNumber(value, 2);
    return formatLargeNumber(value, currencySymbol);
  };

  const computeYoY = (row, currYear, prevYear) => {
    const curr = row.values[currYear];
    const prev = row.values[prevYear];
    if (!curr || !prev || prev === 0) return null;
    return (curr - prev) / prev;
  };

  return (
    <div className="bg-bg-card border border-border rounded-card overflow-hidden">
      <div className="px-4 py-3 border-b border-border">
        <h3 className="text-sm font-semibold text-text-primary">{title}</h3>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse">
          <thead>
            <tr className="border-b border-border">
              <th className="text-left text-xxs uppercase tracking-wider text-text-tertiary font-medium py-2 px-4">
                Métrique
              </th>
              {years.map((year) => (
                <th
                  key={year}
                  className="text-right text-xxs uppercase tracking-wider text-text-tertiary font-medium py-2 px-4 font-mono"
                >
                  {year}
                </th>
              ))}
              <th className="text-right text-xxs uppercase tracking-wider text-text-tertiary font-medium py-2 px-4">
                YoY
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const yoy =
                years.length >= 2 ? computeYoY(row, years[0], years[1]) : null;
              const yoyColor =
                yoy === null
                  ? 'text-text-tertiary'
                  : yoy >= 0
                  ? 'text-semantic-positive'
                  : 'text-semantic-negative';
              return (
                <tr
                  key={row.label}
                  className="border-b border-border last:border-b-0 hover:bg-bg-hover transition-colors"
                >
                  <td className="text-left text-sm text-text-secondary py-2 px-4">
                    {row.label}
                    {/* F160 : ligne que le back nomme absente chez Yahoo. */}
                    {row.absentNote && (
                      <span className="block max-w-md text-xxs text-text-tertiary leading-relaxed mt-0.5">
                        {row.absentNote}
                      </span>
                    )}
                  </td>
                  {years.map((year) => (
                    <td
                      key={year}
                      className="text-right font-mono text-[13px] text-text-primary font-tabular py-2 px-4"
                    >
                      {formatValue(row.values[year], row.label)}
                    </td>
                  ))}
                  <td
                    className={`text-right font-mono text-[13px] font-tabular py-2 px-4 ${yoyColor}`}
                  >
                    {yoy !== null
                      ? `${yoy >= 0 ? '+' : ''}${(yoy * 100)
                          .toFixed(1)
                          .replace('.', ',')} %`
                      : '—'}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
