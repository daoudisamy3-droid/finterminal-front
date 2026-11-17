// Lecture de `/ticker/{s}/intraday-volatility` (back #361, R48-2) — logique pure.
//
// Règles (mesures du back, `docs/phase0/volatilite-horaire.md`) :
//  - une AMPLITUDE par case, jamais un sens : la direction ne tient pas hors
//    échantillon, aucun signe n'est affiché ;
//  - les cases gardent l'ordre servi et leurs valeurs servies : rien n'est
//    trié, moyenné, additionné ni ramené à une base ici ;
//  - l'heure est celle de la place, écrite telle que servie (« 09:30 »), jamais
//    convertie au fuseau du lecteur ;
//  - la dernière case est nommée, jamais renormalisée ; le saut entre deux
//    séances est à part ; une case retirée reste nommée ;
//  - une amplitude n'est pas bornée : aucune jauge en pourcentage de largeur.

import { formatNumber, formatPercent } from './format.js';

const SHAPE = 'v1';
const STATISTIC = 'mean_abs_log_return';
const ISO_DAY = /^(\d{4})-(\d{2})-(\d{2})$/;

/** « 2026-06-18 » → « 18/06/2026 » ; autre forme → servie telle quelle. */
export function dayText(iso) {
  if (typeof iso !== 'string' || !iso) return null;
  const m = ISO_DAY.exec(iso);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : iso;
}

/** Amplitude servie en pourcentage → « 0,82 % » ; `null` → « — ». */
export function amplitudeText(v) {
  return typeof v === 'number' ? formatPercent(v, { alreadyPercent: true, withSign: false }) : '—';
}

function bucketView(b) {
  return {
    start: b.start ?? null,
    n: b.n ?? null,
    nText: formatNumber(b.n ?? null, 0),
    amplitudeText: amplitudeText(b.mean_abs_return_pct),
    isOpening: b.is_opening === true,
    isSessionLast: b.is_session_last === true,
  };
}

function droppedView(b) {
  return { start: b.start ?? null, n: b.n ?? null, reason: b.reason ?? null };
}

/**
 * Corps servi (enveloppe `{source, data}`, ou `{unavailable, detail}` de
 * `fetchTickerData` sur le 404 `out_of_coverage`) → vue. `null` pendant le
 * chargement.
 */
export function intradayView(body) {
  if (body == null) return null;
  if (body.unavailable === true) return { state: 'refused', detail: body.detail ?? null };
  const d = body.data;
  if (!d || typeof d !== 'object' || !Array.isArray(d.buckets)) return { state: 'malformed' };
  if (d.shape_version !== SHAPE) return { state: 'unknown_shape', shape: d.shape_version ?? null };
  if (d.statistic !== STATISTIC) return { state: 'unknown_statistic', statistic: d.statistic ?? null };

  const gap = d.overnight_gap;
  const ex = d.excluded ?? {};
  const first = ex.incomplete_first_session ?? null;
  return {
    state: 'content',
    buckets: d.buckets.map(bucketView),
    dropped: (d.buckets_dropped ?? []).map(droppedView),
    minObservations: d.min_observations ?? null,
    openingBucket: d.opening_bucket ?? null,
    sessionLastBucket: d.session_last_bucket ?? null,
    sessionLastNote: d.session_last_bucket_note ?? null,
    window: d.window
      ? {
          from: dayText(d.window.first_session),
          to: dayText(d.window.last_session),
          sessions: d.window.sessions ?? null,
        }
      : null,
    gap: gap
      ? { n: gap.n ?? null, amplitudeText: amplitudeText(gap.mean_abs_return_pct), note: gap.note ?? null }
      : null,
    excluded: {
      inProgress: ex.in_progress_bar ?? 0,
      unreadable: ex.unreadable_timestamp_bars ?? 0,
      withoutReturn: ex.bars_without_return ?? 0,
      firstSession: first
        ? { dayText: dayText(first.session), firstBucket: first.first_bucket ?? null, bars: first.bars ?? null }
        : null,
    },
    unit: d.unit ?? null,
    timezoneBasis: d.timezone_basis ?? null,
    method: d.method ?? null,
  };
}
