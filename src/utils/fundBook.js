/**
 * Livre fictif de l'équipe du fonds — `/fund/book` et `/fund/scorecard`.
 *
 * Logique PURE, sans React : `npm run check:fund` la rejoue sur des payloads
 * sortis des vraies routes du back (`scripts/fixtures/`).
 *
 * ## Ce que ces deux routes ne sont PAS
 *
 * **Aucun ordre n'a jamais été passé.** Ce livre n'existe que dans la base du
 * back : il sert à NOTER un dispositif dans le temps. Il ne s'additionne
 * jamais au portefeuille réel, et l'écran ne le présente jamais comme une
 * position détenue ni comme une idée à suivre.
 *
 * ## Trois réponses distinctes, toutes en 200
 *
 * 1. `source: "none"` + `unavailable_reason: "store_unreachable"` — le back n'a
 *    pas pu OUVRIR la base. Ce n'est pas un livre vide : le confondre servirait
 *    un livre parfaitement vide à quelqu'un dont les lignes existent.
 * 2. `lines: []` — la base a répondu, et le livre est vide. C'est l'état de la
 *    production au 2026-11-16 (aucune proposition inscrite).
 * 3. des lignes.
 *
 * ## Un total n'est jamais lu sans `unpriced_lines`
 *
 * Une ligne ouverte non valorisée SORT de la somme. Un total servi sans ce
 * compteur se lirait comme un livre complet.
 *
 * ## Le tableau de bord : tout y est `null` au début, et c'est la bonne réponse
 *
 * Taux de réussite (25 soldes), coefficient d'information (17 horizons
 * écoulés), bêta (378 séances), alpha (756) : en dessous du seuil le back sert
 * `null` avec `observations` et `observations_required`. L'écran dit « disponible
 * à partir de … — … aujourd'hui » (helper partagé `pendingText`), jamais
 * « aucune performance ». Les seuils viennent du payload, aucun n'est écrit ici.
 */
import { formatCurrency, formatNumber, formatPercent } from './format.js';
import { formatDateShort } from './date.js';
import { pendingText } from './riskMetrics.js';
import {
  FUND_LINE_STATUS,
  FUND_PENDING_REASONS,
  FUND_METRIC_REASONS,
} from '../components/fund/fundLabels.js';

export const FUND_PENDING = 'pending';
export const FUND_FAILED = 'failed';
export const FUND_UNREACHABLE = 'unreachable';
export const FUND_MALFORMED = 'malformed';
export const FUND_EMPTY = 'empty';
export const FUND_READY = 'ready';

const isMissing = (v) => v === null || v === undefined || Number.isNaN(v);

/** « 2026-11-09T14:00:00 » → « 09/11/2026 ». Le jour SERVI, sans fuseau du lecteur. */
export function servedDay(raw) {
  if (typeof raw !== 'string' || raw.length < 10) return '—';
  return formatDateShort(raw.slice(0, 10));
}

/** Un montant du livre : toujours en euros, c'est la monnaie de compte du livre. */
export function eur(value) {
  return formatCurrency(value, 'EUR');
}

/**
 * Le prix d'entrée ou de sortie est dans la devise de COTATION de la ligne.
 * Une devise absente (ligne en attente) laisse le montant nu, jamais un dollar.
 */
function quoted(value, currency) {
  return formatCurrency(value, currency ?? null);
}

/** Les routes `/fund/*` ont la même enveloppe de refus : on la lit avant tout. */
export function readEnvelope(payload, expectedSource, { isLoading, isError }) {
  if (isLoading) return { state: FUND_PENDING };
  if (isError) return { state: FUND_FAILED };
  if (!payload || typeof payload !== 'object') return { state: FUND_MALFORMED };
  if (payload.source === 'none') {
    const reason = payload.data?.unavailable_reason ?? null;
    return { state: FUND_UNREACHABLE, reason };
  }
  if (payload.source !== expectedSource || !payload.data) return { state: FUND_MALFORMED };
  return null;
}

/** Une ligne du livre, telle que l'écran la lit. */
export function lineView(line) {
  const status = FUND_LINE_STATUS[line.status] ?? null;
  const pendingReason =
    line.status === 'PENDING_ENTRY'
      ? FUND_PENDING_REASONS[line.pending_reason] ?? null
      : null;
  return {
    key: line.position_id,
    symbol: line.symbol,
    role: line.role ?? null,
    statusKey: line.status,
    statusLabel: status,
    pendingReason,
    pendingReasonRaw: line.status === 'PENDING_ENTRY' ? line.pending_reason ?? null : null,
    // Échelle bornée 1 à 5 servie par le back : un signal de classement, pas un avis.
    conviction: isMissing(line.conviction) ? '—' : `${formatNumber(line.conviction, 0)} / 5`,
    horizon: isMissing(line.horizon_days) ? '—' : `${formatNumber(line.horizon_days, 0)} j`,
    thesis: line.thesis ?? null,
    proposedOn: servedDay(line.proposed_at),
    entry: line.entry_date
      ? `${quoted(line.entry_price, line.currency)} le ${formatDateShort(line.entry_date)}`
      : '—',
    exit: line.exit_date
      ? `${quoted(line.exit_price, line.currency)} le ${formatDateShort(line.exit_date)}`
      : null,
    lastSession: line.last_session ? formatDateShort(line.last_session) : null,
    value: eur(line.value_eur),
    // Une ligne en attente n'a rien acheté : le back y sert le montant PROPOSÉ
    // (`notional_eur`) sous `cost_eur` (Z3-5). Il se nomme, hors de la colonne.
    cost: line.status === 'PENDING_ENTRY' ? '—' : eur(line.cost_eur),
    proposedAmount:
      line.status === 'PENDING_ENTRY' && !isMissing(line.cost_eur)
        ? `montant proposé : ${eur(line.cost_eur)}`
        : null,
    pnl: isMissing(line.pnl_eur) ? '—' : signedEur(line.pnl_eur),
  };
}

/** Un écart en euros garde son signe, sans couleur : la position du signe suffit. */
export function signedEur(value) {
  if (isMissing(value)) return '—';
  const sign = value > 0 ? '+' : '';
  return `${sign}${eur(value)}`;
}

/** L'ordre SERVI est gardé : le back range les lignes par identifiant de position. */
export function bookView(payload, { isLoading = false, isError = false } = {}) {
  const refusal = readEnvelope(payload, 'fund_book', { isLoading, isError });
  if (refusal) return refusal;
  const data = payload.data;
  if (!Array.isArray(data.lines) || !data.totals) return { state: FUND_MALFORMED };
  const totals = data.totals;
  const base = {
    currencies: Array.isArray(data.book_currencies) ? data.book_currencies : [],
  };
  if (data.lines.length === 0) return { ...base, state: FUND_EMPTY };

  const lines = data.lines.map(lineView);
  return {
    ...base,
    state: FUND_READY,
    lines,
    counts: {
      lines: totals.lines,
      open: totals.open,
      unpriced: totals.unpriced_lines,
      pending: data.lines.filter((l) => l.status === 'PENDING_ENTRY').length,
      closed: data.lines.filter((l) => l.status === 'CLOSED').length,
    },
    totals: {
      value: eur(totals.value_eur),
      cost: eur(totals.cost_eur),
      pnl: signedEur(totals.pnl_eur),
      // `null` côté back quand AUCUNE ligne ouverte n'est valorisée : on le dit.
      served: !isMissing(totals.value_eur),
    },
    unpricedNotice: unpricedNotice(totals.unpriced_lines),
  };
}

/** Le complément honnête du total. Rien quand il vaut 0 : un zéro mesuré se tait. */
export function unpricedNotice(count) {
  if (isMissing(count) || count === 0) return null;
  const s = count > 1 ? 's' : '';
  return `${formatNumber(count, 0)} ligne${s} ouverte${s} sans valorisation, exclue${s} du total.`;
}

/**
 * Une mesure à seuil du tableau de bord → { value, note }.
 *
 * La raison se lit AVANT la valeur. `insufficient_history` donne la phrase du
 * seuil ; une autre raison connue sa traduction ; une raison inconnue son code
 * brut, pour rester diagnosticable sans rien inventer.
 */
export function metricView(block, unit, counted = 'observations') {
  if (!block) return { value: '—', note: null };
  if (isMissing(block.value)) {
    const pending = pendingNote(block, counted);
    if (pending) return { value: '—', note: pending };
    const reason = block.unavailable_reason ?? null;
    return { value: '—', note: reason ? FUND_METRIC_REASONS[reason] ?? reason : null };
  }
  return { value: formatMetric(block.value, unit), note: null };
}

/**
 * Même phrase que `pendingText` de l'onglet Risque, avec ce que le seuil COMPTE :
 * des lignes soldées, des horizons écoulés ou des séances ne s'additionnent pas,
 * et « 25 observations » laisserait croire qu'il suffit d'attendre 25 jours.
 */
export function pendingNote(block, counted) {
  const generic = pendingText(block);
  if (!generic) return null;
  return generic.replace(' observations', ` ${counted}`);
}

function formatMetric(value, unit) {
  if (unit === 'pct') return formatPercent(value, { alreadyPercent: true });
  if (unit === 'fraction') return formatPercent(value);
  return formatNumber(value, 2);
}

/** Les quatre grandeurs qui NE SE FUSIONNENT PAS, avec leur unité servie. */
export const SCORE_METRICS = [
  { key: 'hit_rate', label: 'Taux de réussite (lignes soldées)', unit: 'fraction', counted: 'lignes soldées' },
  { key: 'hit_rate_vs_benchmark', label: 'Réussite contre la référence', unit: 'fraction', counted: 'lignes soldées' },
  { key: 'mean_realized_return_pct', label: 'Rendement moyen réalisé', unit: 'pct', counted: 'lignes soldées' },
  { key: 'information_coefficient', label: 'Coefficient d’information (rangs)', unit: 'number', counted: 'horizons écoulés' },
];

/**
 * Le back sert le NET sous la clé nue et le BRUT sous `<clé>_gross` (D241,
 * `#1329`, demandé au ticket `#1317`). Le suffixe et la liste des grandeurs nettes
 * sont LUS dans `convention.fees` : une grandeur n'est dite « après frais » que si
 * le back le dit, jamais parce que l'écran le suppose.
 */
function feesOf(data) {
  const fees = data.convention?.fees;
  if (!fees || !Array.isArray(fees.net_of_fees) || typeof fees.gross_suffix !== 'string') return null;
  return fees;
}

/** Une grandeur du tableau de bord, avec son brut à côté quand le back en sert un. */
function scoreMetricView(block, m, fees) {
  const net = metricView(block[m.key], m.unit, m.counted);
  if (!fees || !fees.net_of_fees.includes(m.key)) return { ...m, ...net, gross: null };
  const grossBlock = block[`${m.key}${fees.gross_suffix}`];
  const gross = metricView(grossBlock, m.unit, m.counted);
  const served = grossBlock && !isMissing(grossBlock.value);
  return {
    ...m,
    label: `${m.label}, après frais`,
    ...net,
    gross: {
      label: 'avant frais',
      value: gross.value,
      // Sous le seuil, la phrase du net dit déjà tout : la redire deux fois n'apprend rien.
      note: gross.note && gross.note !== net.note ? gross.note : null,
      observations: served && !isMissing(grossBlock.observations)
        ? `${formatNumber(grossBlock.observations, 0)} ${m.counted}`
        : null,
    },
  };
}

/**
 * La convention de frais, en une phrase, ÉCRITE depuis ce que le back sert
 * (`convention.fees`) : le taux, sur quels ordres, sur quel montant. Une
 * combinaison que l'écran ne sait pas dire n'est pas paraphrasée : rien.
 */
export function feesSentence(data) {
  const fees = data.convention?.fees;
  if (!fees || isMissing(fees.assumed_fee_rate)) return null;
  if (fees.charged_on !== 'buy_and_sell' || fees.fee_basis !== 'order_amount') return null;
  const pct = fees.assumed_fee_rate * 100;
  const rate = `${formatNumber(pct, Number.isInteger(pct) ? 0 : 2)} %`;
  const book = typeof fees.book_returns === 'string' && fees.book_returns.startsWith('gross')
    ? ' Le rendement du livre, séance par séance, reste avant frais.'
    : '';
  return `Frais supposés : ${rate} à l’achat et ${rate} à la vente, sur le montant de chaque ordre.${book}`;
}

export const BOOK_METRICS = [
  { key: 'beta', label: 'Bêta contre la référence', unit: 'number', counted: 'séances' },
  { key: 'alpha_annualized_pct', label: 'Alpha annualisé', unit: 'pct', counted: 'séances' },
];

function countsOf(block) {
  return {
    proposals: block.proposals,
    positions: block.positions,
    pending: block.pending_entry,
    open: block.open,
    closed: block.closed,
  };
}

function bookBlockView(book) {
  if (!book) return null;
  const dd = book.drawdown ?? {};
  return {
    sessions: book.sessions,
    window:
      book.first_session && book.last_session
        ? `du ${formatDateShort(book.first_session)} au ${formatDateShort(book.last_session)}`
        : null,
    twr: formatPercent(book.twr_pct, { alreadyPercent: true }),
    value: eur(book.value_eur),
    maxDrawdown: formatPercent(dd.max_drawdown_pct, { alreadyPercent: true }),
    regression: BOOK_METRICS.map((m) => ({
      ...m,
      ...metricView(book.regression?.[m.key], m.unit, m.counted),
    })),
  };
}

export function scorecardView(payload, { isLoading = false, isError = false } = {}) {
  const refusal = readEnvelope(payload, 'fund_scorecard', { isLoading, isError });
  if (refusal) return refusal;
  const data = payload.data;
  if (!data.overall || !Array.isArray(data.by_role)) return { state: FUND_MALFORMED };
  const fees = feesOf(data);
  const metrics = (block) => SCORE_METRICS.map((m) => scoreMetricView(block, m, fees));
  return {
    state: data.overall.proposals === 0 ? FUND_EMPTY : FUND_READY,
    feesSentence: feesSentence(data),
    asOf: data.as_of ? formatDateShort(data.as_of) : null,
    benchmark: data.convention?.benchmark_symbol ?? null,
    benchmarkAvailable: data.benchmark_available ?? null,
    counts: countsOf(data.overall),
    metrics: metrics(data.overall),
    book: bookBlockView(data.book),
    // L'ordre SERVI des postes, jamais retrié : un tri par résultat serait un classement.
    roles: data.by_role.map((r) => ({
      role: r.role,
      counts: countsOf(r),
      metrics: metrics(r),
      book: bookBlockView(r.book),
    })),
    // Phrases du back, rendues telles quelles : elles portent les mesures.
    caveats: Array.isArray(data.caveats) ? data.caveats : [],
  };
}
