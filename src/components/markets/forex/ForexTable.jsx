import { useState, useMemo } from 'react';
import { ChevronUp, ChevronDown } from 'lucide-react';
import { formatNumber, formatPercent } from '../../../utils/format';
import Sparkline from '../shared/Sparkline';
import PositionBar from '../shared/PositionBar';
import { decimalsFor } from './forexUtils';
import { SEMANTIC_COLORS, pnlTextHex } from '../colors';

const SANS = 'system-ui, -apple-system, BlinkMacSystemFont, Inter, sans-serif';

function pctCell(value) {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return <span style={{ color: SEMANTIC_COLORS.textTertiary }}>—</span>;
  }
  return (
    <span className="font-mono font-tabular" style={{ color: pnlTextHex(value) }}>
      {formatPercent(value, { alreadyPercent: true })}
    </span>
  );
}

function pairLabel(key, fallbackName) {
  if (fallbackName && fallbackName.includes('/')) return fallbackName;
  const m = key.match(/^([A-Z]{3})([A-Z]{3})$/);
  if (m) return `${m[1]} / ${m[2]}`;
  return key.replace(/_/g, ' / ');
}

const COLUMNS = [
  { key: 'name', label: 'Paire', align: 'left', sortKey: 'name' },
  { key: 'price', label: 'Prix', align: 'right', sortKey: 'price' },
  { key: 'percent_change', label: 'Var. jour', align: 'right', sortKey: 'percent_change' },
  { key: 'perf_5d_pct', label: '5j', align: 'right', sortKey: 'perf_5d_pct' },
  { key: 'perf_1mo_pct', label: '1m', align: 'right', sortKey: 'perf_1mo_pct' },
  { key: 'position_in_52w_pct', label: 'Plage 52 sem.', align: 'left', sortKey: 'position_in_52w_pct' },
  { key: 'sparkline', label: 'Tendance 30j', align: 'right', sortKey: null },
];

const ALIGN = { left: 'text-left', right: 'text-right', center: 'text-center' };

export default function ForexTable({ data }) {
  const [sortBy, setSortBy] = useState('percent_change');
  const [sortDir, setSortDir] = useState('desc');

  const rows = useMemo(() => {
    if (!data) return [];
    return Object.entries(data).map(([key, item]) => ({
      key,
      name: pairLabel(key, item?.name),
      ...item,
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
                  style={{ color: SEMANTIC_COLORS.textSecondary }}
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
              style={{ borderBottom: `0.5px solid ${SEMANTIC_COLORS.cardBorder}` }}
            >
              <td
                className="py-2 px-3 text-left text-[13px] font-medium"
                style={{ color: SEMANTIC_COLORS.textPrimary }}
              >
                {row.name}
              </td>
              <td className="py-2 px-3 text-right font-mono font-tabular text-[12px]" style={{ color: SEMANTIC_COLORS.textPrimary }}>
                {row.price !== null && row.price !== undefined
                  ? formatNumber(row.price, decimalsFor(row.price))
                  : '—'}
              </td>
              <td className="py-2 px-3 text-right text-[12px]">{pctCell(row.percent_change)}</td>
              <td className="py-2 px-3 text-right text-[12px]">{pctCell(row.perf_5d_pct)}</td>
              <td className="py-2 px-3 text-right text-[12px]">{pctCell(row.perf_1mo_pct)}</td>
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
    </div>
  );
}
