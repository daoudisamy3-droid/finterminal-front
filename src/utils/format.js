export function formatNumber(value, decimals = 2) {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  return new Intl.NumberFormat('fr-FR', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}

export function formatCurrency(value, currency = 'USD', decimals = 2) {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  const num = formatNumber(value, decimals);
  if (currency === 'EUR') return `${num} €`;
  if (currency === 'GBP') return `£ ${num}`;
  if (currency === 'JPY') return `¥ ${formatNumber(value, 0)}`;
  return `$ ${num}`;
}

export function formatLargeNumber(value, currency = '$') {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  const abs = Math.abs(value);
  if (abs >= 1e12) return `${formatNumber(value / 1e12, 2)} Bn ${currency}`;
  if (abs >= 1e9) return `${formatNumber(value / 1e9, 2)} Md ${currency}`;
  if (abs >= 1e6) return `${formatNumber(value / 1e6, 2)} M ${currency}`;
  if (abs >= 1e3) return `${formatNumber(value / 1e3, 1)} K ${currency}`;
  return `${formatNumber(value, 2)} ${currency}`;
}

export function formatPercent(value, { alreadyPercent = false, decimals = 2, withSign = true } = {}) {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  const v = alreadyPercent ? value : value * 100;
  const sign = withSign && v > 0 ? '+' : '';
  return `${sign}${formatNumber(v, decimals)} %`;
}

export function isInternationalTicker(symbol) {
  return symbol.includes('.');
}
