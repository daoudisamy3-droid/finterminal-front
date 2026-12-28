export function calculateSMA(data, period) {
  const result = [];
  for (let i = 0; i < data.length; i++) {
    if (i < period - 1) {
      result.push({ time: data[i].time, value: null });
      continue;
    }
    let sum = 0;
    for (let j = i - period + 1; j <= i; j++) {
      sum += data[j].close;
    }
    result.push({ time: data[i].time, value: sum / period });
  }
  return result.filter((p) => p.value !== null);
}

export function calculateBollingerBands(data, period = 20, multiplier = 2) {
  const upper = [];
  const middle = [];
  const lower = [];
  for (let i = 0; i < data.length; i++) {
    if (i < period - 1) continue;
    const slice = data.slice(i - period + 1, i + 1);
    const closes = slice.map((d) => d.close);
    const mean = closes.reduce((a, b) => a + b, 0) / period;
    const variance =
      closes.reduce((acc, val) => acc + (val - mean) ** 2, 0) / period;
    const std = Math.sqrt(variance);
    upper.push({ time: data[i].time, value: mean + multiplier * std });
    middle.push({ time: data[i].time, value: mean });
    lower.push({ time: data[i].time, value: mean - multiplier * std });
  }
  return { upper, middle, lower };
}

export function calculateRSI(data, period = 14) {
  if (data.length < period + 1) return [];
  const result = [];
  let gains = 0;
  let losses = 0;
  for (let i = 1; i <= period; i++) {
    const change = data[i].close - data[i - 1].close;
    if (change > 0) gains += change;
    else losses -= change;
  }
  let avgGain = gains / period;
  let avgLoss = losses / period;
  for (let i = period + 1; i < data.length; i++) {
    const change = data[i].close - data[i - 1].close;
    const gain = change > 0 ? change : 0;
    const loss = change < 0 ? -change : 0;
    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;
    const rs = avgLoss === 0 ? 100 : avgGain / avgLoss;
    const rsi = 100 - 100 / (1 + rs);
    result.push({ time: data[i].time, value: rsi });
  }
  return result;
}

function calculateEMA(data, period) {
  const k = 2 / (period + 1);
  const result = [];
  let ema = data[0].close;
  result.push({ time: data[0].time, value: ema });
  for (let i = 1; i < data.length; i++) {
    ema = data[i].close * k + ema * (1 - k);
    result.push({ time: data[i].time, value: ema });
  }
  return result;
}

export function calculateMACD(data, fast = 12, slow = 26, signal = 9) {
  if (data.length < slow) return { macdLine: [], signalLine: [], histogram: [] };
  const emaFast = calculateEMA(data, fast);
  const emaSlow = calculateEMA(data, slow);
  const macdLine = emaSlow.map((p, i) => ({
    time: p.time,
    value: emaFast[i].value - p.value,
  }));
  const macdDataForSignal = macdLine.map((p) => ({
    time: p.time,
    close: p.value,
  }));
  const signalLine = calculateEMA(macdDataForSignal, signal);
  const histogram = macdLine.map((p, i) => ({
    time: p.time,
    value: p.value - signalLine[i].value,
    color: p.value - signalLine[i].value >= 0 ? '#00D395' : '#FF3B5C',
  }));
  return { macdLine, signalLine, histogram };
}

export function calculateATR(data, period = 14) {
  if (data.length < period + 1) return null;
  const trs = [];
  for (let i = 1; i < data.length; i++) {
    const high = data[i].high;
    const low = data[i].low;
    const prevClose = data[i - 1].close;
    const tr = Math.max(
      high - low,
      Math.abs(high - prevClose),
      Math.abs(low - prevClose)
    );
    trs.push(tr);
  }
  let atr = trs.slice(0, period).reduce((a, b) => a + b, 0) / period;
  for (let i = period; i < trs.length; i++) {
    atr = (atr * (period - 1) + trs[i]) / period;
  }
  return atr;
}

// Yahoo sert parfois la ligne du jour sans aucun prix (6525.T le 2026-12-01 :
// volume servi, `Close` null) : elle ne borne ni une performance ni une couleur.
export function closedRows(data) {
  return (data ?? []).filter((row) => Number.isFinite(row.close));
}

// Écart toléré entre le début d'une fenêtre et la première séance servie : un
// week-end prolongé d'un férié. Au-delà, l'historique ne couvre pas la fenêtre.
const WINDOW_START_TOLERANCE_DAYS = 7;

/**
 * La fenêtre de `days` jours est-elle couverte par l'historique servi ? Sinon
 * « 3 ans » partait de la première séance — l'introduction en bourse (CRWV,
 * servi depuis le 28/03/2025, F169).
 */
export function historyCoversWindow(data, days) {
  const first = closedRows(data)[0];
  if (!first) return false;
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - days + WINDOW_START_TOLERANCE_DAYS);
  return new Date(first.date) <= cutoff;
}

export function calculatePeriodPerformance(data, days) {
  const rows = closedRows(data);
  if (rows.length < 2) return null;
  if (days !== 1 && !historyCoversWindow(rows, days)) return null;
  const last = rows[rows.length - 1];
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - days);
  // « 1 jour » : clôture précédente → dernière. La fenêtre de 24 h ne gardait au
  // plus que la dernière ligne, comparée à elle-même (RIO, 0,00 %, F57).
  const startPoint =
    days === 1 ? rows[rows.length - 2] : rows.find((p) => new Date(p.date) >= cutoff);
  if (!startPoint) return null;
  const priceStart = startPoint.close;
  const priceEnd = last.close;
  const change = priceEnd - priceStart;
  const changePercent = change / priceStart;
  return {
    priceStart,
    priceEnd,
    change,
    changePercent,
    startDate: startPoint.date,
    endDate: last.date,
  };
}
