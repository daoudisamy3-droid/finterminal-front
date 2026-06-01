import { useState, useMemo } from 'react';
import { ChevronUp, ChevronDown } from 'lucide-react';
import { formatNumber, formatPercent } from '../../../utils/format';
import { INDEX_LABELS } from '../labels';
import Sparkline from '../shared/Sparkline';
import PositionBar from '../shared/PositionBar';

function pnlColor(value) {
  if (value === null || value === undefined || Number.isNaN(value)) return 'text-text-secondary';
  return value >= 0 ? 'text-semantic-positive' : 'text-semantic-negative';
}

function pctCell(value) {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return <span className="text-text-tertiary">—</span>;
  }
  return (
    <span className={`font-mono font-tabular ${pnlColor(value)}`}>
      {formatPercent(value, { alreadyPercent: true })}
    </span>
  );
}

const COLUMNS = [
  { key: 'name', label: 'Indice', align: 'left', sortKey: 'name' },
  { key: 'price', label: 'Prix', align: 'right', sortKey: 'price' },
  { key: 'percent_change', label: 'Var. jour', align: 'right', sortKey: 'percent_change' },
  { key: 'perf_5d_pct', label: '5j', align: 'right', sortKey: 'perf_5d_pct' },
  { key: 'perf_1mo_pct', label: '1m', align: 'right', sortKey: 'perf_1mo_pct' },
  { key: 'perf_ytd_pct', label: 'YTD', align: 'right', sortKey: 'perf_ytd_pct' },
  { key: 'position_in_52w_pct', label: 'Plage 52 sem.', align: 'left', sortKey: 'position_in_52w_pct' },
  { key: 'sparkline', label: 'Tendance 30j', align: 'right', sortKey: null },
];

const ALIGN = { left: 'text-left', right: 'text-right', center: 'text-center' };

export default function IndicesTable({ data }) {
  const [sortBy, setSortBy] = useState('percent_change');
  const [sortDir, setSortDir] = useState('desc');

  const rows = useMemo(() => {
    if (!data) return [];
    return Object.entries(data).map(([key, item]) => ({
      key,
      name: INDEX_LABELS[key] || key,
      currency: item?.currency,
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
    <div className="bg-bg-card border border-border rounded-card overflow-x-auto">
      <table className="w-full border-collapse">
        <thead>
          <tr className="border-b border-border">
            {COLUMNS.map((col) => {
              const align = ALIGN[col.align] || ALIGN.right;
              const isSorted = col.sortKey === sortBy;
              const sortable = !!col.sortKey;
              return (
                <th
                  key={col.key}
                  className={`text-xxs uppercase tracking-wider text-text-tertiary font-medium py-2 px-3 ${align} ${
                    sortable ? 'cursor-pointer select-none hover:text-text-secondary' : ''
                  }`}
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
            <tr key={row.key} className="border-b border-border last:border-b-0 hover:bg-bg-hover transition-colors">
              <td className="py-2 px-3 text-left">
                <div className="flex flex-col">
                  <span className="text-text-primary font-medium">{row.name}</span>
                  <span className="text-xxs text-text-tertiary font-mono">{row.currency || '—'}</span>
                </div>
              </td>
              <td className="py-2 px-3 text-right font-mono font-tabular text-text-primary text-[13px]">
                {row.price !== null && row.price !== undefined
                  ? formatNumber(row.price, row.price >= 1000 ? 2 : 4)
                  : '—'}
              </td>
              <td className="py-2 px-3 text-right text-[13px]">{pctCell(row.percent_change)}</td>
              <td className="py-2 px-3 text-right text-[13px]">{pctCell(row.perf_5d_pct)}</td>
              <td className="py-2 px-3 text-right text-[13px]">{pctCell(row.perf_1mo_pct)}</td>
              <td className="py-2 px-3 text-right text-[13px]">{pctCell(row.perf_ytd_pct)}</td>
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
