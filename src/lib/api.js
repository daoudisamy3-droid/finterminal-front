import axios from 'axios';

const baseURL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';

export const apiClient = axios.create({
  baseURL,
  timeout: 20000,
  headers: {
    'Content-Type': 'application/json',
  },
});

export async function fetchTickerData(symbol, family) {
  const { data } = await apiClient.get(`/api/v1/ticker/${symbol}/${family}`);
  return data;
}

export async function fetchPortfolioSummary() {
  const { data } = await apiClient.get('/api/v1/portfolio/summary');
  return data;
}

export const TICKER_FAMILIES = {
  PROFILE: 'profile',
  QUOTE: 'quote',
  OHLCV: 'ohlcv',
  FUNDAMENTALS: 'fundamentals',
  RATIOS: 'ratios',
  ANALYST_ESTIMATES: 'analyst-estimates',
  PRICE_TARGET: 'price-target',
  EARNINGS_SURPRISES: 'earnings-surprises',
  INSIDERS: 'insiders',
  HOLDERS: 'holders',
  DIVIDENDS_SPLITS: 'dividends-splits',
  EARNINGS_CALENDAR: 'earnings-calendar',
  NEWS: 'news',
  FILINGS: 'filings',
};
