/**
 * Profil de volume de la fenêtre affichée (F15) — logique pure.
 *
 * Calculé ICI, sur les bougies quotidiennes que `/ohlcv` sert déjà : aucune
 * route ne sert de profil, et la source ne sert pas les échanges prix par
 * prix. Le profil est donc une ESTIMATION, et l'écran le dit avant tout
 * chiffre :
 *
 * - le volume d'une séance est étalé à parts égales entre son plus bas et son
 *   plus haut (le seul placement qui n'invente pas de forme à la séance) ;
 * - les prix quotidiens servis sont AJUSTÉS des dividendes (`adjustment_rule`,
 *   `source_adj_close`) : sur une séance ancienne, le volume tombe au prix
 *   ajusté, pas au prix auquel il s'est échangé ;
 * - la séance en cours (`partial_candles.last`) est écartée : son volume bouge
 *   encore ;
 * - un volume absent est écarté et compté ; un volume servi à 0 sur une séance
 *   dont le cours a bougé est gardé pour zéro mais NOMMÉ — mesuré sur AIXA.DE le
 *   2026-06-23 (55,42 → 57,86, volume 0) : rien ne distingue ce zéro d'une
 *   absence, le réécrire serait une seconde décision.
 *
 * Aucune couleur de sens, aucun seuil, aucune « zone » nommée : la tranche au
 * plus fort volume est une coordonnée.
 */

import { formatLargeNumber, formatNumber } from './format.js';
import { PROFILE_LABELS } from '../components/prices/volumeProfileLabels.js';

/** Nombre de tranches de prix, de la plus basse à la plus haute de la fenêtre. */
export const PROFILE_BINS = 24;

/** Part de la largeur du graphique prise par la tranche la plus chargée. */
export const PROFILE_MAX_WIDTH = 0.25;

const isNum = (v) => typeof v === 'number' && Number.isFinite(v);

/** Jour de séance tel que servi : la date ISO coupée, jamais convertie. */
export function sessionDay(date) {
  if (typeof date !== 'string' || date.length < 10) return null;
  return date.slice(0, 10);
}

/** `JJ/MM/AAAA` tranché dans le jour ISO, sans fuseau. */
export function dayText(day) {
  if (!day) return '—';
  const [y, m, d] = day.split('-');
  return `${d}/${m}/${y}`;
}

/**
 * Jour de la séance en cours nommée par le back, ou `null`. Le bloc peut être
 * absent (serveur ancien, chemin sans décalage) : rien n'est alors écarté, et
 * `partialKnown` le dit.
 */
export function partialDay(envelope) {
  const last = envelope?.partial_candles?.last;
  if (last && typeof last === 'object') return sessionDay(last.date);
  return null;
}

/**
 * Le profil. `rows` : lignes normalisées par `extractOHLCV` (date, open,
 * high, low, close, volume), déjà coupées à la fenêtre. Ordre servi.
 */
export function volumeProfile(rows, { partial = null, bins = PROFILE_BINS } = {}) {
  const excluded = { partial: null, noVolume: [], noRange: [] };
  const zeroVolumeTraded = [];
  const used = [];
  for (const r of rows || []) {
    const day = sessionDay(r.date);
    if (partial && day === partial) {
      excluded.partial = day;
      continue;
    }
    if (!isNum(r.high) || !isNum(r.low) || r.high < r.low) {
      excluded.noRange.push(day);
      continue;
    }
    if (!isNum(r.volume) || r.volume < 0) {
      excluded.noVolume.push(day);
      continue;
    }
    if (r.volume === 0 && r.high > r.low) zeroVolumeTraded.push(day);
    used.push({ day, high: r.high, low: r.low, volume: r.volume });
  }

  const base = {
    excluded,
    zeroVolumeTraded,
    sessions: used.length,
    firstDay: used.length ? used[0].day : null,
    lastDay: used.length ? used[used.length - 1].day : null,
  };
  const totalVolume = used.reduce((s, r) => s + r.volume, 0);
  if (used.length === 0 || totalVolume === 0) {
    return { state: 'empty', ...base, totalVolume, bins: [], poc: null, maxVolume: null };
  }

  const lo = Math.min(...used.map((r) => r.low));
  const hi = Math.max(...used.map((r) => r.high));
  const n = hi > lo ? bins : 1;
  const step = hi > lo ? (hi - lo) / n : 0;
  const out = Array.from({ length: n }, (_, i) => ({
    low: hi > lo ? lo + i * step : lo,
    high: hi > lo ? (i === n - 1 ? hi : lo + (i + 1) * step) : hi,
    volume: 0,
  }));
  const indexOf = (p) => (step > 0 ? Math.min(n - 1, Math.max(0, Math.floor((p - lo) / step))) : 0);

  for (const r of used) {
    if (r.volume === 0) continue;
    if (r.high === r.low) {
      // Séance sans amplitude : tout le volume à son unique prix.
      out[indexOf(r.low)].volume += r.volume;
      continue;
    }
    const span = r.high - r.low;
    for (let i = indexOf(r.low); i <= indexOf(r.high); i += 1) {
      const overlap = Math.min(r.high, out[i].high) - Math.max(r.low, out[i].low);
      if (overlap > 0) out[i].volume += (r.volume * overlap) / span;
    }
  }

  // À égalité, la tranche la plus basse : une règle fixe, jamais un choix.
  let poc = out[0];
  for (const b of out) if (b.volume > poc.volume) poc = b;
  return { state: 'ok', ...base, totalVolume, bins: out, poc, maxVolume: poc.volume };
}

/**
 * Géométrie des barres, de droite à gauche depuis le bord du tracé.
 * `priceToY` est celui de la série principale ; une tranche hors de l'échelle
 * visible (coordonnée `null`) n'est pas dessinée.
 */
export function profileBars(view, priceToY, plotWidth) {
  if (!view || view.state !== 'ok' || !isNum(plotWidth) || plotWidth <= 0) return [];
  const bars = [];
  for (const b of view.bins) {
    const yTop = priceToY(b.high);
    const yBottom = priceToY(b.low);
    if (!isNum(yTop) || !isNum(yBottom)) continue;
    const top = Math.min(yTop, yBottom);
    const height = Math.max(1, Math.abs(yBottom - yTop) - 1);
    const width = (b.volume / view.maxVolume) * PROFILE_MAX_WIDTH * plotWidth;
    bars.push({ top, height, width, isPoc: b === view.poc, volume: b.volume, low: b.low, high: b.high });
  }
  return bars;
}

/** Phrase de la règle d'ajustement servie ; règle inconnue → son code. */
export function adjustmentText(envelope) {
  const rule = envelope?.adjustment_rule;
  if (!rule || typeof rule !== 'object') return PROFILE_LABELS.adjustmentAbsent;
  const known = ['source_adj_close', 'rebuilt_from_close_and_dividends'];
  if (known.includes(rule.default)) return PROFILE_LABELS.adjustmentDividends;
  return `${PROFILE_LABELS.adjustmentUnknown} ${rule.default ?? '—'}.`;
}

/** Les phrases du profil, dans l'ordre de lecture : méthode avant chiffres. */
export function profileNotes(view, envelope, timeframe) {
  if (!view) return [];
  if (view.state === 'empty') return [PROFILE_LABELS.empty];
  const notes = [
    PROFILE_LABELS.method,
    `Fenêtre ${timeframe} : ${view.sessions} séances, du ${dayText(view.firstDay)} au ${dayText(view.lastDay)}. Zoomer le graphique ne recalcule pas le profil.`,
    adjustmentText(envelope),
  ];
  if (view.excluded.partial) {
    notes.push(`Séance du ${dayText(view.excluded.partial)} en cours, écartée : son volume bouge encore.`);
  }
  if (view.excluded.noVolume.length) {
    notes.push(`${view.excluded.noVolume.length} séance(s) sans volume servi, écartée(s).`);
  }
  if (view.excluded.noRange.length) {
    notes.push(`${view.excluded.noRange.length} séance(s) sans plus haut ou plus bas lisible, écartée(s).`);
  }
  if (view.zeroVolumeTraded.length) {
    notes.push(
      `Volume servi à 0 alors que le cours a bougé : ${view.zeroVolumeTraded.map(dayText).join(', ')}. Compté pour zéro ; la source ne distingue pas un vrai zéro d’une absence.`
    );
  }
  return notes;
}

/** Tranche au plus fort volume : une coordonnée, jamais une zone qualifiée. */
export function pocText(view) {
  if (!view || view.state !== 'ok' || !view.poc) return null;
  return `Tranche au plus fort volume : ${formatNumber(view.poc.low, 2)} – ${formatNumber(view.poc.high, 2)} (≈ ${formatLargeNumber(view.poc.volume)} titres, estimés).`;
}
