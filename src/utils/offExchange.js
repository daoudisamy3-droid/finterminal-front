// Lecture de `/ticker/{s}/off-exchange` (back #352, R41-2) — logique pure.
//
// Règles (mesures du back, `docs/phase0/volumes-hors-bourse.md`) :
//  - les deux totaux sont ceux que FINRA PUBLIE ; rien n'est additionné,
//    recalculé ni trié ici, les semaines gardent l'ordre servi ;
//  - la part du volume total est SERVIE (`share_of_consolidated`) ; `null`
//    porte sa raison, jamais un 0 % ;
//  - l'âge de la dernière semaine s'explique par le PALIER : Tier 1 publié
//    17 j après le vendredi, Tier 2 31 j — un calendrier, pas une panne ;
//  - `status: "no_rows"` n'est pas un volume nul, `source: "none"` n'est pas
//    une absence de volume : deux phrases distinctes.

import { SHARE_REASONS, TIER_LABELS } from '../components/smart-money/offExchangeLabels.js';
import { formatLargeNumber, formatPercent } from './format.js';

const ISO_DAY = /^(\d{4})-(\d{2})-(\d{2})$/;

/** « 2026-10-26 » → « 26/10/2026 » ; autre forme → servie telle quelle. */
export function dayText(iso) {
  if (typeof iso !== 'string' || !iso) return null;
  const m = ISO_DAY.exec(iso);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : iso;
}

/** Fraction servie → « 24,94 % », sans signe ; `null` → `null`. */
export function shareText(v) {
  return typeof v === 'number' ? formatPercent(v, { withSign: false }) : null;
}

/** Nombre d'actions → « 2,80 M » ; `null` → « — ». FINRA sert des fractions d'action. */
export function sharesText(v) {
  return formatLargeNumber(typeof v === 'number' ? v : null);
}

function revised(leg) {
  return !!(leg && leg.published_on && leg.updated_on && leg.updated_on !== leg.published_on);
}

function weekView(w) {
  const share = w.share_of_consolidated;
  const reason = w.share_unavailable_reason ?? null;
  return {
    week: w.week_start ?? null,
    weekText: dayText(w.week_start),
    atsShares: w.ats?.shares ?? null,
    otcShares: w.otc?.shares ?? null,
    atsSharesText: sharesText(w.ats?.shares),
    otcSharesText: sharesText(w.otc?.shares),
    consolidatedText: sharesText(w.consolidated_volume),
    atsShareText: share ? shareText(share.ats) : null,
    otcShareText: share ? shareText(share.otc) : null,
    shareServed: !!share,
    reasonCode: share ? null : reason,
    reasonText: share ? null : SHARE_REASONS[reason] ?? null,
    revised: revised(w.ats) || revised(w.otc),
  };
}

function tierView(tier) {
  if (!tier) return null;
  return {
    code: tier.code ?? null,
    // Un palier inconnu garde sa description servie.
    label: TIER_LABELS[tier.code] ?? tier.description ?? tier.code ?? null,
    lagDays: tier.measured_publication_lag_days ?? null,
  };
}

/**
 * Corps servi (enveloppe `{source, data}`, ou `{unavailable, detail}` de
 * `fetchTickerData` sur le 404 `out_of_coverage`) → vue. `null` pendant le
 * chargement.
 */
export function offExchangeView(body) {
  if (body == null) return null;
  if (body.unavailable === true) return { state: 'refused', detail: body.detail ?? null };
  if (body.source === 'none') return { state: 'source_down' };
  const d = body.data;
  if (!d || typeof d !== 'object' || !Array.isArray(d.series)) return { state: 'malformed' };

  const common = {
    label: d.label ?? null,
    notServed: d.not_served ?? null,
    sources: d.sources ?? null,
    window: d.coverage?.window
      ? { from: dayText(d.coverage.window.from), to: dayText(d.coverage.window.to) }
      : null,
  };
  if (d.status === 'no_rows') return { ...common, state: 'no_rows' };
  if (d.status !== 'ok') return { ...common, state: 'unknown_status', statusCode: d.status ?? null };

  const weeks = d.series.map(weekView);
  const splits = (d.coverage?.splits_in_window ?? []).map(dayText);
  return {
    ...common,
    state: 'content',
    tier: tierView(d.tier),
    latest: d.latest
      ? {
          weekText: dayText(d.latest.week_start),
          publishedText: dayText(d.latest.published_on),
          ageDays: d.latest.age_days ?? null,
        }
      : null,
    weeks,
    weeksServed: d.coverage?.weeks_served ?? weeks.length,
    weeksRequested: d.coverage?.weeks_requested ?? null,
    splits,
    revisedCount: weeks.filter((w) => w.revised).length,
    shareMissingCount: weeks.filter((w) => !w.shareServed).length,
  };
}
