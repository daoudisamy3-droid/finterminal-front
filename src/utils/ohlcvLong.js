/**
 * Bougies d'une semaine et d'un mois de l'onglet Cours (F95) — logique pure.
 *
 * Même route que le quotidien, `timeframe=1week|1month`. Rien n'est agrégé ni
 * recalculé ici ; l'écran dit ce que le back dit de chaque bougie :
 *
 * - `partial_candles.last` : la période en cours, grisée ; `.first` : la
 *   première bougie, entamée avant la période lue ;
 * - `corrected_fields` : `daily_sessions` = prix repris des séances,
 *   `unavailable` = prix `null` ;
 * - une bougie à qui il manque un prix garde sa PLACE (`gap`), vide : la retirer
 *   rapprocherait deux semaines qui ne se suivent pas.
 */

import { LONG_LABELS, PRICE_FIELDS } from '../components/prices/longLabels.js';
import { intervalOf, readStamp } from './ohlcvIntraday.js';
import { dayText } from './volumeProfile.js';

/** Fenêtres en années, comptées depuis la dernière bougie servie. `null` = tout. */
export const LONG_WINDOWS = {
  semaine: [
    { label: '1A', years: 1 },
    { label: '5A', years: 5 },
    { label: '10A', years: null },
  ],
  mois: [
    { label: '5A', years: 5 },
    { label: '10A', years: 10 },
    { label: '20A', years: null },
  ],
};
export const DEFAULT_LONG_WINDOW = { semaine: '5A', mois: '20A' };

const ADJUSTED_RULES = ['source_adj_close', 'rebuilt_from_close_and_dividends'];
const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const price = (v) => (isNum(v) ? v : null);
const count = (n) => `${n} bougie${n > 1 ? 's' : ''}`;

function readCandles(data) {
  const rows = [];
  for (const row of data) {
    const day = readStamp(row?.Date)?.day;
    if (!day || (rows.length && day <= rows[rows.length - 1].day)) continue;
    rows.push({ day, row });
  }
  return rows;
}

function inWindow(rows, years) {
  if (!years || rows.length === 0) return rows;
  const last = rows[rows.length - 1].day;
  const from = `${Number(last.slice(0, 4)) - years}${last.slice(4)}`;
  return rows.filter((r) => r.day >= from);
}

function adjustmentLine(rule) {
  if (!rule || typeof rule !== 'object') return LONG_LABELS.adjustmentAbsent;
  if (ADJUSTED_RULES.includes(rule.default)) return LONG_LABELS.adjusted;
  return `${LONG_LABELS.adjustmentUnknown} ${rule.default ?? '—'}.`;
}

/** Une ligne par bougie concernée, la plus récente en tête. */
function fieldLines(rows, textOf) {
  return rows
    .map(({ day, row }) => {
      const fields = PRICE_FIELDS.map(([key, label]) => textOf(row, key, label)).filter(Boolean);
      return fields.length ? `${dayText(day)} : ${fields.join(', ')}` : null;
    })
    .filter(Boolean)
    .reverse();
}

function correctionText(row, key, label) {
  const code = row.corrected_fields?.[key];
  if (!code || code === 'unavailable') return null;
  return code === 'daily_sessions' ? label : `${label} (${code})`;
}

/** La vue : `none` (rien de servi ou de lisible) ou `ok`. */
export function longView(body, { intervalKey, windowKey = DEFAULT_LONG_WINDOW[intervalKey] } = {}) {
  const weekly = intervalOf(intervalKey).timeframe === '1week';
  const masked = `${LONG_LABELS.masked} ${weekly ? 'd’une semaine' : 'd’un mois'}.`;
  const data = Array.isArray(body?.data) ? body.data : [];
  const rows = readCandles(data);
  if (rows.length === 0) {
    return { state: 'none', masked, notes: [], candles: [], corrections: [], gaps: [] };
  }
  const window = LONG_WINDOWS[intervalKey].find((w) => w.label === windowKey);
  const shown = inWindow(rows, window?.years);
  const { first, last } = body.partial_candles ?? {};
  const partialDay = readStamp(last?.date)?.day ?? null;

  const candles = shown.map(({ day, row }) => ({
    time: day,
    open: price(row.Open),
    high: price(row.High),
    low: price(row.Low),
    close: price(row.Close),
    volume: price(row.Volume),
    partial: day === partialDay,
    gap: PRICE_FIELDS.some(([key]) => !isNum(row[key])),
  }));

  const notes = [
    adjustmentLine(body.adjustment_rule),
    `Fenêtre : ${count(shown.length)}, du ${dayText(shown[0].day)} au ${dayText(shown[shown.length - 1].day)} (premier jour de chaque bougie).`,
  ];
  if (partialDay) {
    const drawn = candles.some((c) => c.partial && !c.gap);
    notes.push(
      `${weekly ? 'Semaine' : 'Mois'} du ${dayText(partialDay)} en cours, jusqu’au ${dayText(last.bucket_end)} inclus : ses chiffres peuvent encore bouger.${drawn ? ` ${LONG_LABELS.partialMark}` : ''}`
    );
  }
  if (first && readStamp(first.date)?.day === shown[0].day) {
    notes.push(
      `Première bougie (${dayText(shown[0].day)}) : elle commence avant la période lue (${dayText(first.window_start)}), des séances peuvent lui manquer.`
    );
  }
  const zero = candles.filter((c) => c.volume === 0).length;
  if (zero) {
    notes.push(
      `${count(zero)} servie${zero > 1 ? 's' : ''} avec un volume 0 : la source ne distingue pas un vrai zéro d’une absence.`
    );
  }
  const dropped = data.length - rows.length;
  if (dropped) {
    notes.push(`${count(dropped)} sur ${data.length} écartée${dropped > 1 ? 's' : ''} : date illisible ou hors d’ordre.`);
  }

  return {
    state: 'ok',
    masked,
    notes,
    candles,
    corrections: fieldLines(shown, correctionText),
    gaps: fieldLines(shown, (row, key, label) => (isNum(row[key]) ? null : label)),
  };
}
