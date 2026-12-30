/**
 * Macro — un taux, un taux réel ou un écart de crédit en détail (F183).
 *
 * Logique pure au-dessus de `GET /macro/us/series/{clé}/detail` (back R89-4b,
 * `macro_level_detail.py`, Phase 0 `docs/phase0/detail-serie-niveau.md`).
 * Rien n'est recalculé : variations, rangs, extrêmes, trous et épisodes sont
 * servis. Ce module ne fait que les écrire. Ce que la Phase 0 a tranché, et que
 * l'écran doit garder :
 *
 * - toute variation est en POINTS (13 séries sur 37 passent à zéro ou
 *   dessous ; « +10 % » sur un taux qui passe de 5 à 5,5 serait faux) ;
 * - les DEUX rangs du jour, chacun avec sa base : le 10 ans est au 46,7ᵉ
 *   centile depuis 1962 et au 98,8ᵉ sur dix ans, un seul des deux mentirait ;
 * - un trou de l'historique reste un trou sur la courbe (20 ans, 1986-1993) ;
 * - épisodes sous zéro des écarts de courbe : une liste datée, la récession
 *   suivante et son délai tels que servis, AUCUNE moyenne des délais ;
 * - la moyenne mensuelle longue et le « 10 ans moins inflation » sont des
 *   blocs à part, jamais recousus à la série quotidienne.
 */

import { formatNumber } from './format.js';
import { formatDateShort } from './date.js';
import { monthText } from './macroMomentum.js';
import { formatUnitValue, frequencyText, observationDateText } from './macroExtended.js';
import { displayUnit, indicatorShortLabel } from '../components/macro/extendedLabels.js';
import {
  BLOCK_REASONS,
  DETAIL_GROUPS,
  DETAIL_HORIZONS,
  DETAIL_REASONS,
  SAMPLING_LABELS,
} from '../components/macro/seriesDetail/seriesDetailLabels.js';

const DASH = '—';
const isNum = (v) => typeof v === 'number' && Number.isFinite(v);

/**
 * La clé de route d'un indicateur de groupe, ou `null` hors des trois groupes
 * servis : une clé d'un autre groupe ne part jamais au back (il la refuserait
 * en 422).
 */
export function detailKeyOf(indicatorKey, group) {
  if (!indicatorKey || !DETAIL_GROUPS.includes(group)) return null;
  return String(indicatorKey).toUpperCase();
}

/** Signé sur la valeur ARRONDIE : « 0,00 pt », jamais « +0,00 » ni « -0,00 ». */
export function signedPoints(value, unit = 'percentage_points') {
  if (!isNum(value)) return DASH;
  const rounded = Math.round(value * 100) / 100;
  const v = rounded === 0 ? 0 : rounded;
  const text = unit === 'percentage_points' ? `${formatNumber(v, 2)} pt` : formatUnitValue(v, unit);
  return v > 0 ? `+${text}` : text;
}

/** « le 27/11/2026 », « octobre 2026 », « T3 2026 » : la date à la précision de la série. */
export function sinceText(iso, frequency) {
  if (!iso) return DASH;
  if (frequency === 'monthly' || frequency === 'quarterly') return observationDateText(iso, frequency);
  return `le ${formatDateShort(iso)}`;
}

const rankText = (rank) => (isNum(rank) ? `${formatNumber(rank, 1)}ᵉ centile` : DASH);
const count = (n) => (isNum(n) ? n.toLocaleString('fr-FR') : DASH);

function percentileRows(percentile) {
  const full = percentile?.full ?? null;
  const recent = percentile?.last_10y ?? null;
  return {
    full: full
      ? {
          rank: rankText(full.rank),
          base: `sur tout l’historique, depuis le ${formatDateShort(full.since)} (${count(full.values)} valeurs)`,
        }
      : null,
    recent: recent
      ? {
          rank: rankText(recent.rank),
          base: `sur dix ans, depuis le ${formatDateShort(recent.since)} (${count(recent.values)} valeurs)`,
        }
      : null,
    recentMissing: full && !recent ? 'Moins de dix ans d’historique servi : pas de second rang.' : null,
  };
}

/**
 * Les points de la courbe, avec un point vide au milieu de chaque trou servi :
 * `connectNulls={false}` laisse alors le trou visible au lieu de relier 1986
 * à 1993 d'un trait.
 */
export function chartPoints(points, gaps = []) {
  const out = [];
  const rows = Array.isArray(points) ? points : [];
  for (let i = 0; i < rows.length; i += 1) {
    const [date, value] = rows[i];
    if (i > 0) {
      const prev = rows[i - 1][0];
      const gap = gaps.find((g) => g.from >= prev && g.to <= date);
      if (gap) {
        const after = new Date(`${gap.from}T00:00:00Z`);
        after.setUTCDate(after.getUTCDate() + 1);
        out.push({ date: after.toISOString().slice(0, 10), value: null });
      }
    }
    out.push({ date, value: isNum(value) ? value : null });
  }
  return out;
}

function episodeView(e, block) {
  let next;
  if (e.next_recession_start) {
    next = `${monthText(e.next_recession_start)}, ${e.months_to_next_recession ?? DASH} mois après le début`;
  } else if (block.recessions_read) {
    next = block.last_recession_month
      ? `aucun début de récession jusqu’en ${monthText(block.last_recession_month)}, dernier mois lu`
      : 'aucun début de récession dans la série lue';
  } else {
    next = 'récessions non lues';
  }
  return {
    key: e.start,
    start: formatDateShort(e.start),
    end: e.ongoing ? 'en cours' : formatDateShort(e.end),
    endNote: e.ongoing ? `dernière séance servie le ${formatDateShort(e.end)}, encore sous zéro` : null,
    sessions: count(e.sessions_below_zero),
    duringRecession: e.starts_during_recession === true,
    next,
  };
}

export function episodesView(block) {
  if (!block) return null;
  return {
    rule:
      `${count(block.runs_count)} suites de séances sous zéro, regroupées en ${count(block.merged_count)} épisodes ` +
      `(deux suites séparées par au plus ${block.merge_gap_sessions} séances au-dessus n’en font qu’une) ; ` +
      `servis à partir de ${block.min_sessions} séances sous zéro.`,
    recessionsMissing: block.recessions_read
      ? null
      : `L’indicateur des récessions (${block.recession_series ?? 'USREC'}) n’a pas répondu : la colonne est vide, ce n’est pas une absence de récession.`,
    note: block.note ?? null,
    items: (block.episodes ?? []).map((e) => episodeView(e, block)),
  };
}

function monthlyBlock(block, unit) {
  if (!block) return null;
  if (block.unavailable_reason) {
    return { state: 'none', reason: BLOCK_REASONS[block.unavailable_reason] ?? null, code: block.unavailable_reason };
  }
  const points = (block.points ?? []).map(([month, value]) => ({ date: month, value: isNum(value) ? value : null }));
  const last = points[points.length - 1] ?? null;
  return {
    state: 'ready',
    label: block.label ?? null,
    seriesIds: block.series_ids ?? (block.series_id ? [block.series_id] : []),
    firstMonth: monthText(block.first_month) ?? DASH,
    lastMonth: last ? monthText(last.date) : DASH,
    months: count(block.months),
    note: block.note ?? null,
    lastValue: last ? formatUnitValue(last.value, block.unit ?? unit) : DASH,
    unit: block.unit ?? unit,
    points,
  };
}

/**
 * La vue d'une réponse. États : `pending`, `failed` (transport, 422), `none`
 * (`source: "none"` et sa raison), `ready`.
 */
export function seriesDetailView(response, { isLoading = false, isError = false } = {}) {
  if (isLoading) return { state: 'pending' };
  if (isError) return { state: 'failed' };
  if (!response) return { state: 'failed' };
  const d = response.data;
  if (!d) {
    const reason = response.unavailable_reason ?? null;
    return { state: 'none', reason, reasonLabel: DETAIL_REASONS[reason] ?? null };
  }
  const key = String(d.key ?? '').toLowerCase();
  const unit = displayUnit(key, d.unit);
  const freq = d.frequency ?? null;
  const changeUnit = d.change_unit ?? null;
  const ext = d.extremes ?? {};
  return {
    state: 'ready',
    key: d.key ?? null,
    shortLabel: indicatorShortLabel(key) ?? d.label ?? d.key ?? null,
    label: d.label ?? null,
    seriesId: d.series_id ?? null,
    unit,
    frequencyText: frequencyText(freq),
    firstDate: observationDateText(d.first_date, freq),
    lastDate: observationDateText(d.last_date, freq),
    values: count(d.values),
    lastValue: formatUnitValue(d.last_value, unit),
    note: d.note ?? null,
    sampling: SAMPLING_LABELS[d.sampling] ?? (d.sampling ? `courbe : échantillon « ${d.sampling} »` : null),
    cached: response.cached ?? null,
    changeInPoints: changeUnit === 'percentage_points',
    changes: DETAIL_HORIZONS.map(({ key: h, label }) => {
      const c = d.changes?.[h] ?? null;
      return c
        ? {
            key: h,
            label,
            text: signedPoints(c.change, changeUnit ?? unit),
            since: `depuis ${sinceText(c.from_date, freq)} (${formatUnitValue(c.from_value, unit)})`,
          }
        : { key: h, label, text: DASH, since: 'historique trop court pour cet horizon' };
    }),
    extremes: {
      max: ext.max ? { value: formatUnitValue(ext.max.value, unit), date: sinceText(ext.max.date, freq) } : null,
      min: ext.min ? { value: formatUnitValue(ext.min.value, unit), date: sinceText(ext.min.date, freq) } : null,
    },
    percentile: percentileRows(d.percentile),
    gaps: (d.gaps ?? []).map((g) => ({
      key: g.from,
      text: `Du ${formatDateShort(g.from)} au ${formatDateShort(g.to)} (${count(g.days)} jours) : aucune valeur publiée, la courbe s’interrompt.`,
    })),
    points: chartPoints(d.points, d.gaps ?? []),
    episodes: episodesView(d.episodes_below_zero),
    monthlyLong: monthlyBlock(d.monthly_long, unit),
    approxRealRate: monthlyBlock(d.approx_real_rate, 'percent'),
  };
}
