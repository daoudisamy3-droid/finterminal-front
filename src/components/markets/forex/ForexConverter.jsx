import { useState, useMemo } from 'react';
import { ArrowLeftRight } from 'lucide-react';
import { formatNumber } from '../../../utils/format';
import { CURRENCY_KEYS, getRate, decimalsFor } from './forexUtils';
import { useMarketColors } from '../colors';

const SANS = 'system-ui, -apple-system, BlinkMacSystemFont, Inter, sans-serif';

export default function ForexConverter({ data }) {
  const C = useMarketColors();
  const [amount, setAmount] = useState('100');
  const [from, setFrom] = useState('EUR');
  const [to, setTo] = useState('USD');

  const rate = useMemo(() => getRate(data, from, to), [data, from, to]);

  const numericAmount = parseFloat(amount.replace(',', '.'));
  const result =
    rate !== null && !Number.isNaN(numericAmount) ? numericAmount * rate : null;

  function swap() {
    setFrom(to);
    setTo(from);
  }

  const selectStyle = {
    height: '34px',
    backgroundColor: C.cardBg,
    border: `0.5px solid ${C.cardBorder}`,
    borderRadius: '6px',
    padding: '0 8px',
    fontSize: '13px',
    color: C.textPrimary,
    fontFamily: SANS,
  };

  return (
    <div
      style={{
        backgroundColor: C.cardBg,
        border: `0.5px solid ${C.cardBorder}`,
        borderRadius: '10px',
        padding: '14px 16px',
        fontFamily: SANS,
      }}
    >
      <div
        className="text-[10px] uppercase tracking-[0.08em] font-medium mb-3"
        style={{ color: C.textSecondary }}
      >
        Convertisseur
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[13px]" style={{ color: C.textSecondary }}>
          Je convertis
        </span>
        <input
          type="text"
          inputMode="decimal"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          className="font-mono font-tabular focus:outline-none"
          style={{
            ...selectStyle,
            width: '120px',
            fontSize: '13px',
            color: C.textPrimary,
          }}
        />
        <select
          value={from}
          onChange={(e) => setFrom(e.target.value)}
          style={selectStyle}
          className="focus:outline-none"
        >
          {CURRENCY_KEYS.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={swap}
          title="Échanger les devises"
          className="hover:text-text-primary transition-colors"
          style={{
            height: '34px',
            width: '34px',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            borderRadius: '6px',
            backgroundColor: C.cardBgHover,
            border: `0.5px solid ${C.cardBorder}`,
            color: C.textSecondary,
          }}
        >
          <ArrowLeftRight size={14} strokeWidth={1.5} />
        </button>

        <span className="text-[13px]" style={{ color: C.textSecondary }}>
          =
        </span>
        <span
          className="font-mono font-tabular inline-flex items-center"
          style={{
            height: '34px',
            padding: '0 12px',
            borderRadius: '6px',
            backgroundColor: C.cardBgHover,
            border: `0.5px solid ${C.cardBorder}`,
            color: C.textPrimary,
            fontSize: '13px',
          }}
        >
          {result !== null ? formatNumber(result, decimalsFor(result)) : '—'}
        </span>
        <select
          value={to}
          onChange={(e) => setTo(e.target.value)}
          style={selectStyle}
          className="focus:outline-none"
        >
          {CURRENCY_KEYS.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>
      <div
        className="mt-2 text-[10px] font-mono"
        style={{ color: C.textTertiary }}
      >
        Taux : 1 {from} ={' '}
        {rate !== null ? formatNumber(rate, decimalsFor(rate)) : '—'} {to}
      </div>
    </div>
  );
}
