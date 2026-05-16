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

  if (d.historical && Array.isArray(d.historical)) {
    return d.historical
      .map((row) => ({
        date: row.date,
        open: row.open,
        high: row.high,
        low: row.low,
        close: row.close,
        volume: row.volume,
      }))
      .reverse();
  }

  if (Array.isArray(d)) {
    return d.map((row) => ({
      date: row.Date || row.date,
      open: row.Open ?? row.open,
      high: row.High ?? row.high,
      low: row.Low ?? row.low,
      close: row.Close ?? row.close,
      volume: row.Volume ?? row.volume,
    }));
  }

  return [];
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
  const incomeData =
    fundamentalsResponse.data.income || fundamentalsResponse.data;

  if (Array.isArray(incomeData) && incomeData.length >= 2) {
    const recent = incomeData[0]?.revenue;
    const previous = incomeData[1]?.revenue;
    if (recent && previous && previous !== 0) {
      return (recent - previous) / previous;
    }
  }

  if (typeof incomeData === 'object' && !Array.isArray(incomeData)) {
    const dates = Object.keys(incomeData).sort().reverse();
    if (dates.length >= 2) {
      const recent =
        incomeData[dates[0]]?.['Total Revenue'] ||
        incomeData[dates[0]]?.totalRevenue;
      const previous =
        incomeData[dates[1]]?.['Total Revenue'] ||
        incomeData[dates[1]]?.totalRevenue;
      if (recent && previous && previous !== 0) {
        return (recent - previous) / previous;
      }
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

  if (Array.isArray(d)) {
    return d.slice(0, limit).map((n) => ({
      title: pick(n, 'title'),
      source: pick(n, 'site', 'publisher'),
      publishedDate: pick(
        n,
        'publishedDate',
        'date',
        'providerPublishTime'
      ),
      url: pick(n, 'url', 'link'),
    }));
  }

  return [];
}
