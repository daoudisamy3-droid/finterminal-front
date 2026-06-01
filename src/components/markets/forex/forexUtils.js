const CURRENCY_KEYS = ['USD', 'EUR', 'GBP', 'JPY', 'CHF'];

function lookupByKey(data, key) {
  if (!data) return null;
  if (data[key]) return data[key];
  // Try without slash, lowercased, etc.
  const normalized = key.replace(/[\/_-]/g, '').toUpperCase();
  const found = Object.entries(data).find(
    ([k]) => k.replace(/[\/_-]/g, '').toUpperCase() === normalized
  );
  return found ? found[1] : null;
}

export function getDirectRate(data, from, to) {
  if (from === to) return 1;
  const candidates = [
    `${from}${to}`,
    `${from}_${to}`,
    `${from}/${to}`,
    `${from}-${to}`,
  ];
  for (const c of candidates) {
    const item = lookupByKey(data, c);
    if (item && typeof item.price === 'number') return item.price;
  }
  // Try inverse
  const inverseCandidates = [
    `${to}${from}`,
    `${to}_${from}`,
    `${to}/${from}`,
    `${to}-${from}`,
  ];
  for (const c of inverseCandidates) {
    const item = lookupByKey(data, c);
    if (item && typeof item.price === 'number' && item.price !== 0) return 1 / item.price;
  }
  return null;
}

export function getRate(data, from, to) {
  if (from === to) return 1;
  const direct = getDirectRate(data, from, to);
  if (direct !== null) return direct;
  // Cross via USD
  const fromUsd = getDirectRate(data, from, 'USD');
  const usdTo = getDirectRate(data, 'USD', to);
  if (fromUsd !== null && usdTo !== null) return fromUsd * usdTo;
  return null;
}

export function decimalsFor(rate) {
  if (rate === null || rate === undefined || Number.isNaN(rate)) return 4;
  if (Math.abs(rate) >= 100) return 2;
  if (Math.abs(rate) >= 10) return 3;
  return 4;
}

export { CURRENCY_KEYS };
