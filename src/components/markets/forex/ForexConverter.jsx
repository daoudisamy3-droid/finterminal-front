import { useState, useMemo } from 'react';
import { ArrowLeftRight } from 'lucide-react';
import { formatNumber } from '../../../utils/format';
import { CURRENCY_KEYS, getRate, decimalsFor } from './forexUtils';

export default function ForexConverter({ data }) {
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

  const selectClass =
    'h-9 bg-bg-card border border-border rounded-btn px-2 text-sm text-text-primary font-mono focus:outline-none focus:border-border-hover';
  const inputClass =
    'h-9 w-32 bg-bg-card border border-border rounded-btn px-2 text-sm font-mono text-text-primary font-tabular focus:outline-none focus:border-border-hover';

  return (
    <div className="bg-bg-card border border-border rounded-card p-4">
      <div className="text-xxs uppercase tracking-wider text-text-tertiary mb-3">
        Convertisseur
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-text-secondary text-sm">Je convertis</span>
        <input
          type="text"
          inputMode="decimal"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          className={inputClass}
        />
        <select value={from} onChange={(e) => setFrom(e.target.value)} className={selectClass}>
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
          className="h-9 w-9 flex items-center justify-center rounded-btn bg-bg-hover border border-border text-text-secondary hover:text-text-primary hover:border-border-hover transition-colors"
        >
          <ArrowLeftRight size={14} strokeWidth={1.5} />
        </button>

        <span className="text-text-secondary text-sm">=</span>
        <span className="h-9 inline-flex items-center px-3 rounded-btn bg-bg-hover border border-border font-mono font-tabular text-text-primary text-sm">
          {result !== null ? formatNumber(result, decimalsFor(result)) : '—'}
        </span>
        <select value={to} onChange={(e) => setTo(e.target.value)} className={selectClass}>
          {CURRENCY_KEYS.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>
      <div className="mt-2 text-xxs text-text-tertiary font-mono">
        Taux : 1 {from} ={' '}
        {rate !== null ? formatNumber(rate, decimalsFor(rate)) : '—'} {to}
      </div>
    </div>
  );
}
