/**
 * Bougies de 1 h et de 4 h de l'onglet Cours (F2-h, lot 2 du labo, tâche 9)
 * — logique pure.
 *
 * Même route que les bougies quotidiennes, `GET /ticker/{s}/ohlcv`, avec
 * `timeframe=1hour|4hour` et `period=3mo`. Ce que le back sert en intraday
 * n'est pas la même grandeur que le quotidien, et l'écran le dit :
 *
 * - **des cours BRUTS** : `adjustment_rule.applied` vaut
 *   `dividend_unadjusted_close` (la source n'ajuste aucun dividende à cette
 *   granularité), quand le quotidien est servi dividendes réinvestis ;
 * - **à l'heure de la place** : chaque barre porte son instant ISO avec le
 *   décalage de sa place (`2026-11-20T15:30:00-05:00`). L'heure est TRANCHÉE
 *   dans la chaîne, jamais convertie : le graphique reçoit l'heure murale de
 *   la place posée en UTC, pour que son axe l'affiche telle quelle ;
 * - **la dernière barre peut être en cours** : `partial_candles.last` la
 *   nomme (règle de seau du back), elle est marquée, jamais retirée ;
 * - **les indicateurs servis sont quotidiens** (`/technicals`) : ils sont
 *   masqués, avec la phrase qui le dit, et non recalculés ici.
 *
 * Une réponse `source: "none"` avec `data: []` (toujours 200) est une
 * absence nommée, pas une erreur. Ordre servi gardé ; une barre illisible ou
 * hors d'ordre est écartée et comptée.
 */

import { INTRADAY_LABELS, PARTIAL_REASONS } from '../components/prices/intradayLabels.js';
import { LONG_LABELS } from '../components/prices/longLabels.js';

/** Granularités offertes. `1j` est la bougie quotidienne d'avant ce lot. */
export const CANDLE_INTERVALS = [
  { key: '1j', label: INTRADAY_LABELS.daily, timeframe: null, minutes: null },
  { key: '1h', label: INTRADAY_LABELS.hour, timeframe: '1hour', minutes: 60 },
  { key: '4h', label: INTRADAY_LABELS.fourHours, timeframe: '4hour', minutes: 240 },
  // F95, lues par `ohlcvLong.js`. Profondeur bornée : en `max`, Yahoo date
  // certaines semaines d'un autre jour que le lundi (back D128).
  { key: 'semaine', label: LONG_LABELS.week, timeframe: '1week', minutes: null, period: '10y' },
  { key: 'mois', label: LONG_LABELS.month, timeframe: '1month', minutes: null, period: '20y' },
];

/** Profondeur demandée au back en intraday (une requête par granularité). */
export const INTRADAY_PERIOD = '3mo';

/** Fenêtres en SÉANCES servies, jamais en jours devinés. `null` = tout. */
export const INTRADAY_WINDOWS = [
  { key: '5', label: '5 séances', sessions: 5 },
  { key: '20', label: '20 séances', sessions: 20 },
  { key: 'tout', label: '3 mois', sessions: null },
];
export const DEFAULT_INTRADAY_WINDOW = '20';

/** Granularité lue dans l'adresse (`?bougie=1h`). Absente ou inconnue → `1j`. */
export function intervalFromParam(param) {
  const found = CANDLE_INTERVALS.find((c) => c.key === param);
  return found ? found.key : '1j';
}

export function intervalOf(key) {
  return CANDLE_INTERVALS.find((c) => c.key === key) ?? CANDLE_INTERVALS[0];
}

const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const STAMP_RE = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?/;

/**
 * Lecture d'un instant servi : jour, heure murale et décalage, TRANCHÉS dans
 * la chaîne. `time` est l'heure murale de la place posée en UTC (secondes) :
 * c'est ce qui fait afficher l'heure de la place par l'axe du graphique, sans
 * aucune conversion de fuseau. `null` si la chaîne est illisible.
 */
export function readStamp(stamp) {
  if (typeof stamp !== 'string') return null;
  const m = STAMP_RE.exec(stamp);
  if (!m) return null;
  const [, y, mo, d, h, mi, s] = m;
  const time = Date.UTC(+y, +mo - 1, +d, +h, +mi, +(s ?? 0)) / 1000;
  return {
    stamp,
    day: `${y}-${mo}-${d}`,
    clock: `${h}:${mi}`,
    offset: stamp.length > 19 ? stamp.slice(19) : null,
    time,
  };
}

/** `JJ/MM/AAAA HH:MM` tranché dans l'instant servi. */
export function stampText(stamp) {
  const r = readStamp(stamp);
  if (!r) return '—';
  const [y, m, d] = r.day.split('-');
  return `${d}/${m}/${y} ${r.clock}`;
}

/** Le décalage servi, lisible (`-05:00` → « UTC−05:00 »). */
export function offsetText(offset) {
  if (!offset) return null;
  if (offset === 'Z' || offset === '+00:00') return 'UTC+00:00';
  return `UTC${offset.replace('-', '−')}`;
}

/**
 * Les barres servies, normalisées. Ordre servi gardé ; écartées et comptées :
 * instant illisible, clôture absente, instant qui ne suit pas le précédent
 * (le graphique exige des instants strictement croissants).
 */
export function readBars(body) {
  const data = Array.isArray(body?.data) ? body.data : [];
  const bars = [];
  const dropped = { stamp: 0, close: 0, order: 0 };
  for (const row of data) {
    const r = readStamp(row?.Datetime ?? row?.Date ?? row?.date);
    if (!r) {
      dropped.stamp += 1;
      continue;
    }
    const close = row.Close ?? row.close;
    if (!isNum(close)) {
      dropped.close += 1;
      continue;
    }
    if (bars.length && r.time <= bars[bars.length - 1].time) {
      dropped.order += 1;
      continue;
    }
    bars.push({
      ...r,
      open: row.Open ?? row.open ?? null,
      high: row.High ?? row.high ?? null,
      low: row.Low ?? row.low ?? null,
      close,
      volume: row.Volume ?? row.volume ?? null,
    });
  }
  return { bars, dropped, served: data.length };
}

/** Coupe aux N dernières séances servies (jours distincts), ordre gardé. */
export function windowBars(bars, sessions) {
  if (!sessions) return bars;
  const days = [];
  for (const b of bars) if (days[days.length - 1] !== b.day) days.push(b.day);
  const keep = new Set(days.slice(-sessions));
  return bars.filter((b) => keep.has(b.day));
}

/** Phrase de la règle d'ajustement servie. */
export function adjustmentLine(body) {
  const rule = body?.adjustment_rule;
  if (!rule || typeof rule !== 'object') return INTRADAY_LABELS.adjustmentAbsent;
  if (rule.applied === 'dividend_unadjusted_close') return INTRADAY_LABELS.unadjusted;
  if (rule.applied === null && typeof rule.applied_unavailable_reason === 'string') {
    return `${INTRADAY_LABELS.adjustmentNotMeasured} ${rule.applied_unavailable_reason}`;
  }
  return `${INTRADAY_LABELS.adjustmentUnknown} ${rule.applied ?? '—'}.`;
}

/**
 * Lecture de la barre en cours. `last` servi → l'instant de la barre, sa fin
 * de seau ; sinon la raison servie (traduite si connue, code sinon), ou rien
 * quand la dernière barre est simplement finale.
 */
export function partialOf(body) {
  const block = body?.partial_candles;
  if (!block || typeof block !== 'object') return { served: false, last: null, reason: null };
  const last = block.last && typeof block.last === 'object' ? block.last : null;
  const code = block.last_unavailable_reason ?? null;
  return {
    served: true,
    last,
    reason: code ? (PARTIAL_REASONS[code] ?? code) : null,
  };
}

/**
 * La vue complète. `body` : corps de la route ; `windowKey` : fenêtre choisie.
 * États : `none` (aucune source n'a servi), `empty` (rien de lisible dans la
 * fenêtre), `ok`.
 */
export function intradayView(body, { intervalKey, windowKey = DEFAULT_INTRADAY_WINDOW } = {}) {
  const interval = intervalOf(intervalKey);
  const label = `${interval.minutes === 60 ? '1 h' : '4 h'}`;
  const masked = `${INTRADAY_LABELS.maskedDaily} ${label}.`;
  if (!body || body.source === 'none' || !Array.isArray(body.data) || body.data.length === 0) {
    return { state: 'none', masked, notes: [], candles: [], bars: [] };
  }
  const { bars, dropped, served } = readBars(body);
  const win = INTRADAY_WINDOWS.find((w) => w.key === windowKey) ?? INTRADAY_WINDOWS[1];
  const shown = windowBars(bars, win.sessions);
  const partial = partialOf(body);
  const partialStamp = partial.last?.date ?? null;

  const candles = shown.map((b) => ({
    time: b.time,
    open: b.open,
    high: b.high,
    low: b.low,
    close: b.close,
    volume: b.volume,
    partial: partialStamp !== null && b.stamp === partialStamp,
  }));

  const notes = [INTRADAY_LABELS.clock, adjustmentLine(body)];
  const lastBar = shown[shown.length - 1];
  if (lastBar?.offset) {
    notes.push(`Décalage servi sur la dernière barre : ${offsetText(lastBar.offset)}.`);
  }
  if (shown.length) {
    const sessions = new Set(shown.map((b) => b.day)).size;
    notes.push(
      `Fenêtre : ${shown.length} barres sur ${sessions} séances, du ${stampText(shown[0].stamp)} au ${stampText(lastBar.stamp)}.`
    );
  }
  if (partial.last) {
    const end = readStamp(partial.last.bucket_end);
    notes.push(
      `Barre du ${stampText(partial.last.date)} en cours${end ? ` (son seau se ferme à ${end.clock})` : ''} : la source la sert comme une barre pleine, ses chiffres bougent encore. ${INTRADAY_LABELS.partialMark}`
    );
  } else if (partial.reason) {
    notes.push(partial.reason);
  }
  const zero = shown.filter((b) => b.volume === 0).length;
  if (zero) {
    notes.push(
      `${zero} barre(s) servie(s) avec un volume 0, affichée(s) telle(s) quelle(s) : la source ne distingue pas un vrai zéro d’une absence.`
    );
  }
  const droppedTotal = dropped.stamp + dropped.close + dropped.order;
  if (droppedTotal) {
    notes.push(`${droppedTotal} barre(s) sur ${served} écartée(s) : heure illisible, clôture absente ou hors d’ordre.`);
  }

  return {
    state: shown.length ? 'ok' : 'empty',
    masked,
    notes,
    candles,
    bars: shown,
  };
}
