export function unwrapTickerData(response) {
  if (!response || !response.data) return null;
  const d = response.data;
  if (Array.isArray(d)) return d[0] || null;
  return d;
}

export function pick(obj, ...keys) {
  if (!obj) return null;
  for (const key of keys) {
    const val = obj[key];
    if (val !== null && val !== undefined && val !== '') return val;
  }
  return null;
}

export function extractProfile(response) {
  const d = unwrapTickerData(response);
  if (!d) return null;
  return {
    symbol: pick(d, 'symbol'),
    companyName: pick(d, 'companyName', 'longName', 'shortName'),
    sector: pick(d, 'sector'),
    industry: pick(d, 'industry'),
    country: pick(d, 'country'),
    currency: pick(d, 'currency', 'financialCurrency'),
    exchange: pick(d, 'exchange', 'fullExchangeName', 'exchangeFullName'),
    image: pick(d, 'image'),
    ceo: pick(d, 'ceo'),
    description: pick(d, 'description', 'longBusinessSummary'),
    employees: pick(d, 'fullTimeEmployees'),
    website: pick(d, 'website'),
    ipoDate: pick(d, 'ipoDate', 'firstTradeDateMilliseconds'),
  };
}

export function extractQuote(response) {
  const d = unwrapTickerData(response);
  if (!d) return null;
  return {
    price: pick(d, 'price', 'currentPrice', 'regularMarketPrice'),
    change: pick(d, 'change', 'regularMarketChange'),
    changePercentage: pick(d, 'changePercentage', 'regularMarketChangePercent'),
    marketCap: pick(d, 'marketCap'),
    yearHigh: pick(d, 'yearHigh', 'fiftyTwoWeekHigh'),
    yearLow: pick(d, 'yearLow', 'fiftyTwoWeekLow'),
    priceAvg50: pick(d, 'priceAvg50', 'fiftyDayAverage'),
    priceAvg200: pick(d, 'priceAvg200', 'twoHundredDayAverage'),
    volume: pick(d, 'volume', 'regularMarketVolume'),
    avgVolume: pick(d, 'averageVolume', 'averageDailyVolume3Month'),
    peTtm: pick(d, 'trailingPE'),
    timestamp: pick(d, 'timestamp', 'regularMarketTime'),
  };
}
