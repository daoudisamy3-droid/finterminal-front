import { useState, useMemo } from 'react';
import { ChevronUp, ChevronDown } from 'lucide-react';
import { formatNumber, formatPercent } from '../../../utils/format';
import { INDEX_LABELS } from '../labels';
import Sparkline from '../shared/Sparkline';
import PositionBar from '../shared/PositionBar';
import MissingChangeNote from '../shared/MissingChangeNote';
import MissingPerformanceNote from '../shared/MissingPerformanceNote';
import ChangeBasisNote from '../shared/ChangeBasisNote';
import YearRangeNote from '../shared/YearRangeNote';
import { changeReason, sessionDay } from '../../../utils/marketSession';
import { useMarketColors, pnlTextHex } from '../colors';

const SANS = 'system-ui, -apple-system, BlinkMacSystemFont, Inter, sans-serif';

function pctCell(C, value) {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return <span style={{ color: C.textTertiary }}>—</span>;
  }
  return (
    <span className="font-mono font-tabular" style={{ color: pnlTextHex(C, value) }}>
      {formatPercent(value, { alreadyPercent: true })}
    </span>
  );
}

const COLUMNS = [
  { key: 'name', label: 'Indice', align: 'left', sortKey: 'name' },
  { key: 'price', label: 'Prix', align: 'right', sortKey: 'price' },
  { key: 'percent_change', label: 'Var. jour', align: 'right', sortKey: 'percent_change' },
  { key: 'price_date', label: 'Séance', align: 'right', sortKey: 'price_date' },
  { key: 'perf_5d_pct', label: '5j', align: 'right', sortKey: 'perf_5d_pct' },
  { key: 'perf_1mo_pct', label: '1m', align: 'right', sortKey: 'perf_1mo_pct' },
  { key: 'perf_ytd_pct', label: 'YTD', align: 'right', sortKey: 'perf_ytd_pct' },
  { key: 'position_in_52w_pct', label: 'Plage 52 sem.', align: 'left', sortKey: 'position_in_52w_pct' },
  { key: 'sparkline', label: 'Tendance 30j', align: 'right', sortKey: null },
];

const ALIGN = { left: 'text-left', right: 'text-right', center: 'text-center' };

// `onOpen(code)` : l'indice ouvre son détail sur tout son historique (F192).
// `codeOf(row)` rend le code que la route du détail attend, ou `null` (le VIX,
// qui n'est pas un indice de cours) : le nom reste alors un texte.
export default function IndicesTable({ data, onOpen = null, openCode = null, codeOf = null }) {
  const C = useMarketColors();
  const [sortBy, setSortBy] = useState('percent_change');
  const [sortDir, setSortDir] = useState('desc');

  const rows = useMemo(() => {
    if (!data) return [];
    return Object.entries(data).map(([key, item]) => ({
      ...item,
      key,
      name: INDEX_LABELS[key] || item?.symbol || key,
      yahooSymbol: item?.symbol,
      currency: item?.currency,
    }));
  }, [data]);

  const sorted = useMemo(() => {
    const arr = [...rows];
    arr.sort((a, b) => {
      const av = a[sortBy];
      const bv = b[sortBy];
      if (av === null || av === undefined) return 1;
      if (bv === null || bv === undefined) return -1;
      if (typeof av === 'string' && typeof bv === 'string') {
        return sortDir === 'asc' ? av.localeCompare(bv) : bv.localeCompare(av);
      }
      return sortDir === 'asc' ? av - bv : bv - av;
    });
    return arr;
  }, [rows, sortBy, sortDir]);

  function toggleSort(key) {
    if (!key) return;
    if (sortBy === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(key);
      setSortDir(key === 'name' ? 'asc' : 'desc');
    }
  }

  return (
    <div
      className="rounded-card overflow-x-auto"
      style={{
        backgroundColor: C.cardBg,
        border: `0.5px solid ${C.cardBorder}`,
      }}
    >
      <table className="w-full border-collapse" style={{ fontFamily: SANS }}>
        <thead>
          <tr style={{ borderBottom: `0.5px solid ${C.cardBorder}` }}>
            {COLUMNS.map((col) => {
              const align = ALIGN[col.align] || ALIGN.right;
              const isSorted = col.sortKey === sortBy;
              const sortable = !!col.sortKey;
              return (
                <th
                  key={col.key}
                  className={`text-[10px] uppercase tracking-[0.08em] font-medium py-2 px-3 ${align} ${
                    sortable ? 'cursor-pointer select-none hover:text-text-primary' : ''
                  }`}
                  style={{ color: C.textSecondary }}
                  onClick={() => toggleSort(col.sortKey)}
                >
                  <span className="inline-flex items-center gap-1">
                    {col.label}
                    {isSorted &&
                      (sortDir === 'asc' ? (
                        <ChevronUp size={11} strokeWidth={2} />
                      ) : (
                        <ChevronDown size={11} strokeWidth={2} />
                      ))}
                  </span>
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {sorted.map((row) => (
            <tr
              key={row.key}
              className="hover:bg-bg-hover transition-colors"
              style={{ borderBottom: `0.5px solid ${C.cardBorder}` }}
            >
              <td className="py-2 px-3 text-left">
                <div className="flex flex-col">
                  <span style={{ color: C.textPrimary, fontWeight: 500 }}>
                    {onOpen && codeOf?.(row) ? (
                      <button
                        type="button"
                        aria-pressed={openCode === codeOf(row)}
                        onClick={() => onOpen(codeOf(row))}
                        className="underline decoration-dotted underline-offset-2 hover:text-text-primary"
                        title="Ouvrir la fiche de l’indice sur tout son historique"
                      >
                        {row.name}
                      </button>
                    ) : (
                      row.name
                    )}
                  </span>
                  <span
                    className="text-[10px] font-mono"
                    style={{ color: C.textTertiary }}
                  >
                    {row.yahooSymbol || '—'} · {row.currency || '—'}
                  </span>
                </div>
              </td>
              <td className="py-2 px-3 text-right font-mono font-tabular text-[12px]" style={{ color: C.textPrimary }}>
                {row.price !== null && row.price !== undefined
                  ? formatNumber(row.price, row.price >= 1000 ? 2 : 4)
                  : '—'}
              </td>
              <td className="py-2 px-3 text-right text-[12px]" title={changeReason(row) ?? undefined}>
                {pctCell(C, row.percent_change)}
              </td>
              <td className="py-2 px-3 text-right text-[11px] font-mono font-tabular" style={{ color: C.textSecondary }}>
                {sessionDay(row.price_date)}
              </td>
              <td className="py-2 px-3 text-right text-[12px]">{pctCell(C, row.perf_5d_pct)}</td>
              <td className="py-2 px-3 text-right text-[12px]">{pctCell(C, row.perf_1mo_pct)}</td>
              <td className="py-2 px-3 text-right text-[12px]">{pctCell(C, row.perf_ytd_pct)}</td>
              <td className="py-2 px-3 text-left">
                <PositionBar positionPct={row.position_in_52w_pct} />
              </td>
              <td className="py-2 px-3 text-right">
                <Sparkline data={row.sparkline_30d} width={70} height={22} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="px-3 pb-2">
        <YearRangeNote items={sorted.map((row) => ({ label: row.name, entry: row }))} />
        <MissingChangeNote items={sorted.map((row) => ({ label: row.name, entry: row }))} />
        <MissingPerformanceNote items={sorted.map((row) => ({ label: row.name, entry: row }))} />
        <ChangeBasisNote items={sorted.map((row) => ({ label: row.name, entry: row }))} />
      </div>
    </div>
  );
}
