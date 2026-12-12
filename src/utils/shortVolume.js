/**
 * `GET /ticker/{s}/short-volume` (back P7) : le volume vendu à découvert de
 * chaque séance, déclaré à FINRA. Logique pure, aucun rendu.
 *
 * États : `pending` → `refused` (404 `out_of_coverage`, avant l'erreur) →
 * `failed` → `silent` (`source: "none"`, FINRA muet) → `empty` (`no_rows`,
 * jamais un zéro) → `malformed` → `content`.
 */
import { refusalView } from './nonUsCoverage.js';
import { formatNumber, formatPercent } from './format.js';
import { formatDateShort } from './date.js';

const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const text = (v) => (typeof v === 'string' && v.trim() !== '' ? v : null);

const sessionView = (p) => ({
  date: formatDateShort(text(p.date)),
  key: text(p.date),
  short: formatNumber(num(p.short_volume), 0),
  total: formatNumber(num(p.total_volume), 0),
  // La part est celle servie (la division du back), jamais recalculée ici.
  ratio: formatPercent(num(p.short_ratio), { withSign: false }),
});

export function shortVolumeView(response, { isLoading = false, isError = false } = {}) {
  if (isLoading) return { state: 'pending' };
  const refusal = refusalView(response);
  if (refusal) return { ...refusal, state: 'refused' };
  if (isError) return { state: 'failed' };
  if (response?.source === 'none') return { state: 'silent' };
  const d = response?.data;
  if (!d) return { state: 'malformed' };
  if (d.status === 'no_rows') return { state: 'empty' };
  if (!Array.isArray(d.series) || d.series.length === 0 || !d.latest) return { state: 'malformed' };

  const gaps = Array.isArray(d.coverage?.gaps) ? d.coverage.gaps : [];
  return {
    state: 'content',
    // Ordre servi (du plus ancien au plus récent), aucun tri.
    sessions: d.series.map(sessionView),
    latest: sessionView(d.latest),
    gaps: gaps.map(formatDateShort),
    ageDays: num(d.coverage?.data_age_days),
    // Phrases du back, telles quelles.
    notes: [text(d.notes?.no_verdict), text(d.notes?.publication)].filter(Boolean),
  };
}
