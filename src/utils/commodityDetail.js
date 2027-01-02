/**
 * Marchés › Matières premières — un contrat en détail (F180).
 *
 * Lit `GET /api/v1/markets/commodities/{symbol}` (back R89-3b, `#1501`), servie
 * par le même moteur que le détail d'un secteur ou d'une paire : ce module
 * reprend les lectures de `sectorDetail.js` et n'ajoute que ce qui diffère.
 * Rien n'est calculé ici, chaque chiffre est SERVI.
 *
 * Ce qui diffère, et chaque point vient de la Phase 0 du back
 * (`docs/phase0/detail-matiere.md`, puis `echeances-seances-sans-echange.md`) :
 *   - les neuf contrats ont une vue quotidienne depuis R89-3d (`#1504`, F181) :
 *     les cinq refus de R89-3b sont tombés, et ce qui les fondait est SERVI
 *     NOMMÉ sous la courbe, jamais coupé — allers-retours au-delà de 15 %
 *     (`round_trips`, « fin d'échéance » seulement quand un règlement publié la
 *     place), clôture négative du WTI (`non_positive_closes`), séances sans
 *     échange des trois métaux (`no_trade_sessions`, une information, pas un
 *     refus) ;
 *   - la base nomme le prix : contrat le plus proche, changements d'échéance
 *     sans raccord (« Chicago » pour le blé et le maïs) ;
 *   - la moyenne mensuelle de la Banque mondiale est un NIVEAU seul, dans son
 *     unité, à part : une moyenne lisse les variations, elle n'a ni rendement
 *     ni baisse, et ne se pose jamais sur l'axe de la base 100.
 */

import { formatNumber } from './format.js';
import { dayDisplay } from './marketsSectorPerformance.js';
import {
  distributionView,
  drawdownView,
  monthDisplay,
  monthRow,
  pairs,
  pct,
  rollingView,
  seriesLine,
} from './sectorDetail.js';
import { ROLLING_KEYS } from '../components/markets/sectorPerformance/sectorDetailLabels.js';
import { COMMODITY_LABELS } from '../components/markets/labels.js';
import {
  COMMODITY_DAILY_REASON_LABELS,
  COMMODITY_REFERENCE_REASON_LABELS,
  NO_TRADE_REASON_LABELS,
} from '../components/markets/commodities/commodityDetailLabels.js';
import { psReason } from '../components/markets/commodities/pinkSheetLabels.js';

const isNum = (v) => typeof v === 'number' && Number.isFinite(v);

/**
 * F207 — les treize contrats que la route du détail sert en plus des neuf
 * cartes (back R164, `#1621`), sans carte ni ligne dans `/markets/commodities` :
 * une liste sous les cartes ouvre la même vue. `code` est ce que la route
 * accepte (`normalise` du back : `CC` → `CC=F`, `TTF` → `TTF=F`), `label` le nom
 * servi (`PANEL`), `cftc` le contrat lu par `cot_positioning.CONTRACTS` — huit
 * des treize y sont, `null` = non lu par le terminal (rien n'en est déduit).
 * Ordre : celui du `PANEL` du back.
 */
export const EXTRA_COMMODITIES = [
  { code: 'TTF', label: 'Gaz naturel (Europe, TTF)', cftc: null },
  { code: 'PA', label: 'Palladium', cftc: 'PA' },
  { code: 'ALI', label: 'Aluminium', cftc: null },
  { code: 'ZS', label: 'Soja', cftc: 'ZS' },
  { code: 'ZR', label: 'Riz', cftc: null },
  { code: 'SB', label: 'Sucre', cftc: 'SB' },
  { code: 'KC', label: 'Café arabica', cftc: 'KC' },
  { code: 'CC', label: 'Cacao', cftc: 'CC' },
  { code: 'CT', label: 'Coton', cftc: 'CT' },
  { code: 'ZL', label: 'Huile de soja', cftc: null },
  { code: 'LE', label: 'Bovins vivants', cftc: 'LE' },
  { code: 'GF', label: 'Bovins d’engraissement', cftc: 'GF' },
  { code: 'HE', label: 'Porcs maigres', cftc: null },
];

/** Un des treize, par son code exact ; sinon `null`. */
export function extraCommodity(code) {
  return typeof code === 'string' ? (EXTRA_COMMODITIES.find((c) => c.code === code) ?? null) : null;
}

/**
 * Code tel que la route du détail l'accepte : les neuf noms de la liste
 * (« BRENT ») et les treize codes de F207 (« CC »), et rien d'autre.
 */
export function commodityCode(key) {
  if (typeof key !== 'string') return null;
  return Object.hasOwn(COMMODITY_LABELS, key) || extraCommodity(key) ? key : null;
}

/** Un niveau de la référence : deux décimales sous 100 (Brent 1960 : 1,6 $/bbl), aucune au-delà. */
export function referenceNumber(v) {
  if (!isNum(v)) return '—';
  return formatNumber(v, Math.abs(v) < 100 ? 2 : 0);
}

export function referenceView(block) {
  if (!block || typeof block !== 'object') return null;
  const common = {
    label: block.label ?? null,
    definition: block.definition ?? null,
    price: block.price ?? null,
    // F207 : palladium, riz, bovins et porcs — la raison servie, telle quelle.
    notPaired: block.not_paired ?? null,
  };
  const reason = block.unavailable_reason ?? null;
  if (reason) {
    return {
      ...common,
      available: false,
      reason,
      reasonLabel: COMMODITY_REFERENCE_REASON_LABELS[reason] ?? psReason(reason) ?? null,
    };
  }
  const points = pairs(block, 'month');
  const last = [...points].reverse().find((p) => p.value != null) ?? null;
  return {
    ...common,
    available: true,
    unit: block.unit ?? null,
    vintage: block.vintage ?? null,
    sourceUrl: typeof block.source_url === 'string' && /^https:\/\//.test(block.source_url) ? block.source_url : null,
    line: seriesLine(block),
    n: isNum(block.n) ? block.n : null,
    latest: last ? { value: referenceNumber(last.value), month: monthDisplay(last.month) } : null,
    points,
  };
}

/**
 * Les allers-retours au-delà du seuil servi. « Fin d'échéance » et sa règle
 * seulement quand `expiry` est servi ; sinon la `note` servie telle quelle (le
 * back y dit « non qualifié » et ce qui a été mesuré). Liste servie vide = une
 * mesure (« aucun »), bloc absent = rien.
 */
export function roundTripsView(block) {
  if (!block || typeof block !== 'object' || !Array.isArray(block.events)) return null;
  return {
    threshold: isNum(block.threshold_pct) ? formatNumber(block.threshold_pct, 0) : null,
    definition: block.definition ?? null,
    events: block.events.map((e) => ({
      date: dayDisplay(e?.date) ?? '—',
      move: pct(e?.move_pct),
      next: pct(e?.next_move_pct),
      expiry: e?.expiry
        ? {
            qualification: e.expiry.qualification ?? null,
            rule: e.expiry.rule ?? null,
            assumption: e.expiry.assumption ?? null,
          }
        : null,
      note: e?.expiry ? null : (e?.note ?? null),
    })),
  };
}

/** Les clôtures nulles ou négatives, nommées ; rien quand la liste est vide. */
export function nonPositiveView(block) {
  if (!block || !Array.isArray(block.sessions) || block.sessions.length === 0) return null;
  return {
    rule: block.rule ?? null,
    sessions: block.sessions.map((s) => ({
      date: dayDisplay(s?.date) ?? '—',
      close: isNum(s?.close) ? formatNumber(s.close, 2) : '—',
    })),
  };
}

/**
 * La part de séances sans échange par année (or, argent, platine) : une
 * information, pas un refus. `null` servi (les six autres) = rien.
 */
export function noTradeView(block) {
  if (!block || typeof block !== 'object') return null;
  const reason = block.unavailable_reason ?? null;
  return {
    definition: block.definition ?? null,
    measured: block.measured ?? null,
    reason,
    reasonLabel: reason ? (NO_TRADE_REASON_LABELS[reason] ?? null) : null,
    years: reason || !Array.isArray(block.by_year)
      ? []
      : block.by_year.map((y) => ({
          year: y?.year ?? '—',
          flat: isNum(y?.flat) ? y.flat.toLocaleString('fr-FR') : '—',
          sessions: isNum(y?.sessions) ? y.sessions.toLocaleString('fr-FR') : '—',
          share: pct(y?.share_pct, { withSign: false }),
        })),
  };
}

/**
 * États : `pending`, `failed`, `none` (réponse sans chiffre), `reference` (vue
 * quotidienne muette, référence seule), `ready`. L'état `refused` de F180 est
 * retiré avec F181 : un `refused_by_measure` encore servi tomberait dans
 * `reference`, son code affiché tel quel.
 */
export function commodityDetailView(body, { isLoading = false, isError = false } = {}) {
  if (isLoading) return { state: 'pending' };
  if (isError || !body || typeof body !== 'object') return { state: 'failed' };
  const data = body.data;
  if (body.source === 'none' || data == null) {
    const reason = body.unavailable_reason ?? null;
    const referenceReason = body.reference_unavailable_reason ?? null;
    return {
      state: 'none',
      reason,
      reasonLabel: COMMODITY_DAILY_REASON_LABELS[reason] ?? null,
      referenceReason,
      referenceReasonLabel: referenceReason
        ? (COMMODITY_REFERENCE_REASON_LABELS[referenceReason] ?? psReason(referenceReason) ?? null)
        : null,
    };
  }
  const head = {
    symbol: data.symbol ?? null,
    name: data.name ?? null,
    reference: referenceView(data.reference_monthly_level),
  };
  const dailyReason = data.detail_unavailable_reason ?? null;
  if (dailyReason) {
    return {
      state: 'reference',
      ...head,
      // F207 : cacao et coton (`no_continuous_series`) nomment leur contrat et
      // ce que la mesure a lu des échéances datées.
      contract: data.contract ?? null,
      datedContracts: data.dated_contracts?.measured ?? null,
      reason: dailyReason,
      reasonLabel: COMMODITY_DAILY_REASON_LABELS[dailyReason] ?? null,
    };
  }
  if (!data.level || !data.drawdown) return { state: 'failed' };
  const level = data.level;
  return {
    state: 'ready',
    ...head,
    contract: data.contract ?? null,
    firstSession: dayDisplay(data.first_session),
    asOf: dayDisplay(data.as_of),
    sessions: isNum(data.sessions) ? data.sessions : null,
    excludedPartial: dayDisplay(data.excluded_partial),
    droppedRows: isNum(data.dropped_rows) ? data.dropped_rows : null,
    basis: data.basis ?? null,
    roundTrips: roundTripsView(data.round_trips),
    nonPositive: nonPositiveView(data.non_positive_closes),
    noTrade: noTradeView(data.no_trade_sessions),
    monthDefinition: data.month_definition ?? null,
    level: {
      line: seriesLine(level),
      latest: isNum(level.latest?.level) ? formatNumber(level.latest.level, 1) : '—',
      latestDate: dayDisplay(level.latest?.date),
      points: pairs(level, 'date'),
    },
    running: data.running_month
      ? { month: monthDisplay(data.running_month.month), asOf: dayDisplay(data.running_month.as_of), value: pct(data.running_month.return_pct) }
      : null,
    missingMonths: Array.isArray(data.monthly_returns?.missing_months) ? data.monthly_returns.missing_months.map(monthDisplay) : [],
    returnsLine: seriesLine(data.monthly_returns),
    rolling: ROLLING_KEYS.map((key) => rollingView(key, data.rolling_returns?.[key])),
    rollingSampled: ROLLING_KEYS.some((key) => data.rolling_returns?.[key]?.sampling),
    drawdown: drawdownView(data.drawdown),
    months: Array.isArray(data.seasonality?.months) ? data.seasonality.months.map(monthRow) : [],
    seasonalityNote: data.seasonality?.note ?? null,
    distribution: distributionView(data.distribution),
  };
}
