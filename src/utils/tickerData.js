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

export function extractOHLCV(response) {
  if (!response || !response.data) return [];
  const d = response.data;
  let rows = [];

  if (d.historical && Array.isArray(d.historical)) {
    rows = d.historical.map((row) => ({
      date: row.date,
      open: row.open,
      high: row.high,
      low: row.low,
      close: row.close,
      volume: row.volume,
    }));
  } else if (Array.isArray(d)) {
    rows = d.map((row) => ({
      date: row.Date || row.date,
      open: row.Open ?? row.open,
      high: row.High ?? row.high,
      low: row.Low ?? row.low,
      close: row.Close ?? row.close,
      volume: row.Volume ?? row.volume,
    }));
  }

  rows.sort((a, b) => {
    const dateA =
      typeof a.date === 'string' ? a.date : new Date(a.date).toISOString();
    const dateB =
      typeof b.date === 'string' ? b.date : new Date(b.date).toISOString();
    return dateA.localeCompare(dateB);
  });

  return rows;
}

export function extractRatios(response) {
  const d = unwrapTickerData(response);
  if (!d) return null;
  return {
    peTtm: pick(d, 'priceToEarningsRatio', 'peRatio', 'trailingPE', 'pe'),
    pb: pick(d, 'priceToBookRatio', 'priceToBook', 'pb'),
    roe: pick(d, 'returnOnEquity', 'roe'),
    netMargin: pick(d, 'netProfitMargin', 'netMargin', 'profitMargins'),
    grossMargin: pick(d, 'grossProfitMargin', 'grossMargins'),
    operatingMargin: pick(d, 'operatingProfitMargin', 'operatingMargins'),
  };
}

export function extractAnalystEstimates(response) {
  if (!response || !response.data) return null;
  const d = response.data;

  if (Array.isArray(d) && d.length > 0) {
    const recent = d[0];
    return {
      priceTargetAvg: pick(recent, 'estimatedRevenueAvg'),
      analystCount: pick(
        recent,
        'numberAnalystEstimatedRevenue',
        'numberAnalystsEstimatedRevenue'
      ),
    };
  }

  return {
    priceTargetAvg: pick(d, 'targetMeanPrice'),
    priceTargetHigh: pick(d, 'targetHighPrice'),
    priceTargetLow: pick(d, 'targetLowPrice'),
    analystCount: pick(d, 'numberOfAnalystOpinions'),
  };
}

export function extractRevenueGrowthYoY(fundamentalsResponse) {
  if (!fundamentalsResponse || !fundamentalsResponse.data) return null;
  const d = fundamentalsResponse.data;

  if (d.income && typeof d.income === 'object' && !Array.isArray(d.income)) {
    const revenueKeys = [
      'Total Revenue',
      'Revenue',
      'Operating Revenue',
      'TotalRevenue',
    ];
    let revenueDict = null;
    for (const key of revenueKeys) {
      if (d.income[key]) {
        revenueDict = d.income[key];
        break;
      }
    }
    if (!revenueDict) return null;

    const entries = Object.entries(revenueDict)
      .filter(([, value]) => value !== null && value !== undefined)
      .sort((a, b) => b[0].localeCompare(a[0]));

    if (entries.length < 2) return null;
    const recent = entries[0][1];
    const previous = entries[1][1];
    if (!recent || !previous || previous === 0) return null;

    return (recent - previous) / previous;
  }

  if (Array.isArray(d) && d.length >= 2) {
    const recent = d[0]?.revenue;
    const previous = d[1]?.revenue;
    if (recent && previous && previous !== 0) {
      return (recent - previous) / previous;
    }
  }

  return null;
}

export function extractNextEarnings(response) {
  if (!response || !response.data) return null;
  const d = response.data;

  if (Array.isArray(d) && d.length > 0) {
    const next = d[0];
    return {
      date: pick(next, 'date'),
      eps: pick(next, 'epsEstimated'),
      revenue: pick(next, 'revenueEstimated'),
    };
  }

  return null;
}

export function extractNextDividend(response) {
  if (!response || !response.data) return null;
  const d = response.data;

  const dividends = d.dividends || (Array.isArray(d) ? d : []);
  if (!Array.isArray(dividends) || dividends.length === 0) return null;

  const now = new Date();
  const futureDivs = dividends
    .filter((div) => {
      const exDate = new Date(div.date || div.exDividendDate || div.recordDate);
      return exDate >= now;
    })
    .sort(
      (a, b) =>
        new Date(a.date || a.exDividendDate) -
        new Date(b.date || b.exDividendDate)
    );

  if (futureDivs.length === 0) return null;
  const next = futureDivs[0];
  return {
    exDate: pick(next, 'date', 'exDividendDate'),
    paymentDate: pick(next, 'paymentDate'),
    amount: pick(next, 'dividend', 'adjDividend', 'amount'),
  };
}

export function extractNews(response, limit = 3) {
  if (!response || !response.data) return [];
  const d = response.data;
  if (!Array.isArray(d)) return [];

  return d
    .slice(0, limit)
    .map((item) => {
      if (item && item.content) {
        const c = item.content;
        return {
          title: c.title,
          source: c.provider?.displayName,
          publishedDate: c.pubDate || c.displayTime,
          url:
            c.clickThroughUrl?.url ||
            c.canonicalUrl?.url ||
            c.previewUrl ||
            null,
        };
      }
      return {
        title: pick(item, 'title'),
        source: pick(item, 'site', 'publisher'),
        publishedDate: pick(item, 'publishedDate', 'date'),
        url: pick(item, 'url', 'link'),
      };
    })
    .filter((n) => n.title);
}
