import { formatNumber, formatPercent, formatLargeNumber } from '../../utils/format';
import { formatDateLong } from '../../utils/date';

function formatObservationDate(dateStr) {
  if (!dateStr) return null;
  // Quarterly format: "2026-Q1"
  if (/^\d{4}-Q[1-4]$/i.test(dateStr)) {
    const [year, q] = dateStr.split('-');
    return `${q.toUpperCase()} ${year}`;
  }
  // Month-only "YYYY-MM"
  if (/^\d{4}-\d{2}$/.test(dateStr)) {
    const [year, month] = dateStr.split('-').map(Number);
    const months = [
      'Janv.',
      'Févr.',
      'Mars',
      'Avr.',
      'Mai',
      'Juin',
      'Juil.',
      'Août',
      'Sept.',
      'Oct.',
      'Nov.',
      'Déc.',
    ];
    return `${months[month - 1] || ''} ${year}`.trim();
  }
  // Full ISO date
  try {
    return formatDateLong(dateStr);
  } catch {
    return dateStr;
  }
}

function renderValue(value, format) {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return { text: '—', isMissing: true };
  }

  switch (format) {
    case 'percent':
      return { text: formatPercent(value, { alreadyPercent: true, withSign: false }), isMissing: false };
    case 'percent-signed':
      return { text: formatPercent(value, { alreadyPercent: true, withSign: true }), isMissing: false };
    case 'index':
      return { text: formatNumber(value, 2), isMissing: false };
    case 'millions-usd':
      return { text: `${formatNumber(value, 0)} M$`, isMissing: false };
    case 'billions-usd':
      return { text: formatLargeNumber(value, '$'), isMissing: false };
    default:
      return { text: formatNumber(value, 2), isMissing: false };
  }
}

export default function MacroIndicator({ label, value, date, format = 'percent' }) {
  const { text, isMissing } = renderValue(value, format);
  const observation = formatObservationDate(date);

  return (
    <div className="bg-bg-card border border-border rounded-card p-4 min-h-[110px] flex flex-col justify-between">
      <div className="text-xxs uppercase tracking-wider text-text-tertiary">{label}</div>
      <div className="font-mono text-[28px] font-semibold text-text-primary font-tabular leading-none">
        {text}
      </div>
      <div className="text-xxs text-text-tertiary">
        {isMissing ? 'Donnée indisponible' : observation || '—'}
      </div>
    </div>
  );
}
