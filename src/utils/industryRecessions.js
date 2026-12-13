// Douze industries pendant les récessions (back #1089, F130). Rien n'est calculé
// ici : moyennes, erreurs-types, comptes et part du hasard sont servis.
import { formatNumber } from './format.js';
import {
  LINE_REASONS,
  NOT_MEASURED_REASONS,
  SOURCE_REASONS,
  SUMMARY_REASONS,
  VARIANT_LABELS,
} from '../components/markets/industryRecessions/industryRecessionsLabels.js';

const VARIANTS = Object.keys(VARIANT_LABELS);
const isNum = (v) => typeof v === 'number' && Number.isFinite(v);

/** « 1937-06 » → « 06/1937 » ; toute autre forme est écrite telle quelle. */
export function monthLabel(month) {
  const m = /^(\d{4})-(\d{2})$/.exec(month ?? '');
  return m ? `${m[2]}/${m[1]}` : (month ?? '—');
}

/** Des points de pourcentage, signe compris. */
export function points(v) {
  if (!isNum(v)) return '—';
  return `${v > 0 ? '+' : ''}${formatNumber(v, 2)}`;
}

const share = (v) => (isNum(v) ? `${formatNumber(v * 100, 1)} %` : null);

function summaryView(s) {
  if (!s || !isNum(s.mean_pct)) {
    const code = s?.unavailable_reason ?? null;
    return { value: null, reason: SUMMARY_REASONS[code] ?? code ?? 'Non servi.' };
  }
  return {
    value: `${points(s.mean_pct)} ± ${isNum(s.standard_error_pct) ? formatNumber(s.standard_error_pct, 2) : '—'}`,
    reason: null,
    recessions: s.recessions ?? null,
    sameSide: s.same_sign_as_mean ?? null,
    beyond: s.beyond_threshold === true,
    fallsWithout: Array.isArray(s.falls_below_without) ? s.falls_below_without.map(monthLabel) : [],
  };
}

function chanceView(data, windowKey, variant) {
  const measured = data.chance?.windows?.[windowKey]?.[variant];
  const count = data.beyond_threshold_count?.[windowKey]?.[variant];
  if (!measured || !isNum(count)) return null;
  const outdated = count !== measured.beyond_threshold;
  return {
    variant,
    label: VARIANT_LABELS[variant],
    count,
    measuredCount: measured.beyond_threshold,
    outdated,
    expected: isNum(measured.expected_by_chance) ? formatNumber(measured.expected_by_chance, 2) : '—',
    atLeast: outdated ? null : share(measured.chance_at_least_as_many),
  };
}

function industryView(industry, windowKey, recessions) {
  const block = industry.windows?.[windowKey] ?? {};
  return {
    code: industry.code,
    label: industry.label,
    content: industry.content,
    subtracted: summaryView(block.market_subtracted),
    model: summaryView(block.market_model),
    lines: (block.recessions ?? []).map((line) => {
      const episode = recessions.get(line.first_month);
      return {
        month: monthLabel(line.first_month),
        duration: episode?.duration_months ?? null,
        over: episode?.over !== false,
        market: points(episode?.market_sum_pct?.[windowKey]),
        subtracted: points(line.market_subtracted_pct),
        model: points(line.market_model_pct),
        beta: isNum(line.beta) ? formatNumber(line.beta, 2) : '—',
        reason: line.reason ? (LINE_REASONS[line.reason] ?? line.reason) : null,
      };
    }),
  };
}

/** États : `pending`, `failed`, `none` (source muette), `ready`. */
export function industryRecessionsView(body, windowKey, { isLoading = false, isError = false } = {}) {
  if (isLoading) return { state: 'pending' };
  if (isError || !body || typeof body !== 'object') return { state: 'failed' };
  const data = body.data;
  if (body.source === 'none' || data == null) {
    const reason = body.unavailable_reason ?? null;
    return { state: 'none', reason, reasonLabel: SOURCE_REASONS[reason] ?? null };
  }
  if (!Array.isArray(data.industries) || !Array.isArray(data.recessions)) return { state: 'failed' };

  const recessions = new Map(data.recessions.map((r) => [r.first_month, r]));
  const rows = data.industries.map((i) => industryView(i, windowKey, recessions));
  const measuredOn = data.chance?.measured_on?.split('-').reverse().join('/') ?? null;
  return {
    state: 'ready',
    rows,
    total: rows.length,
    recessionCount: data.recessions.length,
    firstMonth: monthLabel(data.coverage?.first_month),
    lastMonth: monthLabel(data.coverage?.last_month),
    knownThrough: monthLabel(data.coverage?.recessions_known_through),
    chance: VARIANTS.map((v) => chanceView(data, windowKey, v)).filter(Boolean),
    chanceMeasuredOn: measuredOn,
    chanceDraws: data.chance?.draws ?? null,
    notMeasured: (data.not_measured ?? [])
      .filter((n) => n.windows?.includes(windowKey))
      .map((n) => ({ month: monthLabel(n.first_month), reason: NOT_MEASURED_REASONS[n.reason] ?? n.reason })),
    sources: {
      returns: data.sources?.returns ?? [],
      page: data.sources?.returns_page ?? null,
      recessions: data.sources?.recessions ?? null,
    },
  };
}
