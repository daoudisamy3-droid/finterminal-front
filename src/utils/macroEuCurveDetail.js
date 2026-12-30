/**
 * Macro — une maturité de la courbe zone euro en détail (F186).
 *
 * Logique pure au-dessus de `GET /macro/eu/curve/{variante}/{clé}/detail` (back
 * R89-5c, `euro_curve_detail.py`, Phase 0 `docs/phase0/detail-serie-niveau-autres.md`,
 * partie BCE). Rien n'est recalculé ; ce module écrit ce qui est servi. Ce que
 * la Phase 0 a tranché et que l'écran garde :
 *
 * - la variante est DITE et jamais substituée : 72 pb séparent « AAA » de
 *   « toutes notations » au 10 ans ;
 * - toute variation en POINTS (19 séries sur 22 sont passées sous zéro) ;
 * - UN seul rang, sur tout l'historique depuis 2004, avec la note servie ;
 * - un modèle de Svensson, des taux zéro-coupon : pas des points cotés ;
 * - pour un écart, les épisodes sous zéro datés et comptés, AUCUNE suite
 *   datée (`recessions_dated: false`), aucune moyenne de durée.
 */

import { formatDateShort } from './date.js';
import { formatNumber } from './format.js';
import { formatUnitValue } from './macroExtended.js';
import { chartPoints, signedChange, sinceText } from './macroSeriesDetail.js';
import { tenorLabel } from './macroEuCurve.js';
import {
  EU_CURVE_DETAIL_HORIZONS,
  EU_CURVE_DETAIL_KEYS,
  EU_CURVE_DETAIL_REASONS,
  EU_CURVE_DETAIL_SPREADS,
  EU_CURVE_METHOD_SENTENCE,
  EU_CURVE_VARIANTS,
} from '../components/macro/euCurveLabels.js';

const DASH = '—';
const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const count = (n) => (isNum(n) ? n.toLocaleString('fr-FR') : DASH);

/** Les clés qu'une variante peut ouvrir, dans l'ordre : maturités servies puis écarts. */
export function detailKeysFor(tenors) {
  const served = (Array.isArray(tenors) ? tenors : []).map((t) => t?.tenor);
  return [...EU_CURVE_DETAIL_KEYS.filter((k) => served.includes(k)), ...Object.keys(EU_CURVE_DETAIL_SPREADS)];
}

/** « 10Y » → « 10 ans » ; « 10Y_2Y » → « Écart 10 ans − 2 ans ». */
export function detailKeyLabel(key) {
  const spread = EU_CURVE_DETAIL_SPREADS[key];
  return spread ? `Écart ${tenorLabel(spread[0])} − ${tenorLabel(spread[1])}` : tenorLabel(key);
}

/** La paire ouverte d'une adresse `?courbe=aaa:10Y` ; `null` si elle n'est pas servie. */
export function parseOpenCurve(raw, allowedKeys) {
  const [variant, key] = String(raw ?? '').split(':');
  if (!EU_CURVE_VARIANTS.includes(variant) || !allowedKeys.includes(key)) return null;
  return { variant, key };
}

function episodesView(block) {
  if (!block) return null;
  return {
    rule:
      `${count(block.runs_count)} suites de séances sous zéro, regroupées en ${count(block.merged_count)} épisodes ` +
      `(deux suites séparées par au plus ${block.merge_gap_sessions} séances au-dessus n’en font qu’une) ; ` +
      `servis à partir de ${block.min_sessions} séances sous zéro.`,
    note: block.note ?? null,
    items: (block.episodes ?? []).map((e) => ({
      key: e.start,
      start: formatDateShort(e.start),
      end: e.ongoing ? 'en cours' : formatDateShort(e.end),
      endNote: e.ongoing ? `dernière séance servie le ${formatDateShort(e.end)}, encore sous zéro` : null,
      sessions: count(e.sessions_below_zero),
    })),
  };
}

/**
 * États : `pending`, `failed` (transport, 422), `none` (`source: "none"` et sa
 * raison), `ready`.
 */
export function euCurveDetailView(response, { isLoading = false, isError = false } = {}) {
  if (isLoading) return { state: 'pending' };
  if (isError || !response) return { state: 'failed' };
  const d = response.data;
  if (!d) {
    const reason = response.unavailable_reason ?? null;
    return { state: 'none', reason, reasonLabel: EU_CURVE_DETAIL_REASONS[reason] ?? null };
  }
  const unit = d.unit ?? null;
  const changeUnit = d.change_unit ?? unit;
  const full = d.percentile?.full ?? null;
  const ext = d.extremes ?? {};
  return {
    state: 'ready',
    key: d.key ?? null,
    variant: d.variant ?? null,
    keyLabel: detailKeyLabel(d.key),
    label: d.label ?? null,
    instrument: d.instrument ?? null,
    kind: d.kind ?? null,
    unit,
    firstDate: d.first_date ? formatDateShort(d.first_date) : DASH,
    lastDate: d.last_date ? formatDateShort(d.last_date) : DASH,
    values: count(d.values),
    lastValue: formatUnitValue(d.last_value, unit),
    methodSentence: d.method?.quoted_points === false ? EU_CURVE_METHOD_SENTENCE : null,
    model: d.method?.model ?? null,
    notComparableTo: d.method?.not_directly_comparable_to ?? null,
    sampling: 'courbe : dernière séance de chaque semaine (les chiffres ci-dessous portent sur toutes les séances)',
    cached: typeof response.cached === 'boolean' ? response.cached : null,
    changes: EU_CURVE_DETAIL_HORIZONS.map(({ key: h, label }) => {
      const c = d.changes?.[h] ?? null;
      return c
        ? {
            key: h,
            label,
            text: signedChange(c.change, changeUnit),
            since: `depuis ${sinceText(c.from_date, 'daily')} (${formatUnitValue(c.from_value, unit)})`,
          }
        : { key: h, label, text: DASH, since: 'historique trop court pour cet horizon' };
    }),
    extremes: {
      max: ext.max ? { value: formatUnitValue(ext.max.value, unit), date: sinceText(ext.max.date, 'daily') } : null,
      min: ext.min ? { value: formatUnitValue(ext.min.value, unit), date: sinceText(ext.min.date, 'daily') } : null,
    },
    rank: full
      ? {
          text: isNum(full.rank) ? `${formatNumber(full.rank, 1)}ᵉ centile` : DASH,
          base: `sur tout l’historique, depuis le ${formatDateShort(full.since)} (${count(full.values)} valeurs)`,
        }
      : null,
    rankNote: d.percentile_note ?? null,
    gaps: (d.gaps ?? []).map((g) => ({
      key: g.from,
      text: `Du ${formatDateShort(g.from)} au ${formatDateShort(g.to)} (${count(g.days)} jours) : aucune valeur publiée, la courbe s’interrompt.`,
    })),
    points: chartPoints(d.points, d.gaps ?? []),
    episodes: episodesView(d.episodes_below_zero),
  };
}
