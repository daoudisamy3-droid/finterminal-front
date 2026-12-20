/**
 * Lecture pure de la fiche d'ordre — `GET /api/v1/portfolio/order-ticket`
 * (forme v4, lots 8b-1 à 8c-1 du back).
 *
 * CE QUE L'ÉCRAN FAIT, ET RIEN DE PLUS : il relaie des calculs. Le frais est la
 * médiane OBSERVÉE de ce que le compte a payé par ordre ; le barème publié est
 * servi À CÔTÉ ; l'écart acheteur-vendeur est une ESTIMATION avec sa bande. Le
 * front ne recalcule aucun de ces nombres (aucune division, aucune somme) et
 * n'en tire aucune consigne.
 *
 * TROIS RÈGLES QUE LA ROUTE IMPOSE :
 *
 * 1. **`limit_exceeded` vaut `true` ou `null`, jamais `false`.** Le coût connu
 *    n'est qu'une borne BASSE du coût complet : au-dessus de la limite, le
 *    coût complet l'est aussi ; en dessous, il n'est pas connu. Un `null` est
 *    donc dit avec sa raison servie, et jamais traduit par « sous la limite ».
 * 2. **Deux montants d'équilibre, et le bon dépend de la conversion.** Une
 *    majoration proportionnelle mange la limite : 99,71 € sans conversion,
 *    199,41 € avec (mesuré en production le 2026-11-16). Les trois sont servis
 *    côte à côte, aucun n'est choisi à la place du lecteur.
 * 3. **Un `null` du barème n'est jamais zéro.** Devises non déclarées, place
 *    sans ligne au barème et taux nul sortent trois phrases différentes.
 */

import {
  COMMISSION_TIER_LABELS,
  EXCHANGE_LABELS,
  FX_REASONS,
  LIMIT_VERDICT_REASONS,
  LOCAL_TAX_REASONS,
  MISSING_COMPONENT_LABELS,
  SESSION_REASONS,
  SPREAD_REASONS,
  TICKET_UNAVAILABLE,
} from '../components/portfolio/orderTicketLabels.js';
import { formatCurrency, formatNumber, formatPercent } from './format.js';
import { formatDateShort } from './date.js';

const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const eur = (v, decimals = 2) => (isNum(v) ? formatCurrency(v, 'EUR', decimals) : '—');
const pct = (v, decimals = 2) => (isNum(v) ? formatPercent(v, { withSign: false, decimals }) : '—');
const day = (d) => (d ? formatDateShort(d) : '—');

/** Heure « HH:MM » lue dans l'ISO servi — jamais convertie au fuseau du lecteur. */
export function clockOf(iso) {
  if (typeof iso !== 'string' || iso.length < 16) return '—';
  return iso.slice(11, 16);
}

/**
 * Le formulaire → les paramètres de la route. Une case vide n'envoie RIEN :
 * `amount_eur=0` serait refusé, et une devise vide n'est pas une devise.
 * Le montant accepte la virgule française. Rien n'est déduit : ni la place
 * d'après le symbole, ni la devise d'après la place.
 */
export function buildOrderTicketParams(form = {}) {
  const params = {};
  const errors = [];
  const raw = String(form.amount ?? '').trim().replace(/\s/g, '').replace(',', '.');
  if (raw !== '') {
    const n = Number(raw);
    if (Number.isFinite(n) && n > 0) params.amount_eur = n;
    else errors.push('amount');
  }
  if (form.exchange && form.exchange in EXCHANGE_LABELS) params.exchange = form.exchange;
  const symbol = String(form.symbol ?? '').trim().toUpperCase();
  if (symbol) params.symbol = symbol;
  if (form.accountCurrency) params.account_currency = String(form.accountCurrency).toUpperCase();
  if (form.orderCurrency) params.order_currency = String(form.orderCurrency).toUpperCase();
  if (form.sessionDate && /^\d{4}-\d{2}-\d{2}$/.test(form.sessionDate)) params.session_date = form.sessionDate;
  return { params, errors };
}

function feeView(fee) {
  const values = Array.isArray(fee.observed_fee_eur_values) ? fee.observed_fee_eur_values : [];
  const excluded = Array.isArray(fee.orders_excluded) ? fee.orders_excluded : [];
  return {
    observed: fee.observed_fee_eur ?? null,
    // La médiane servie garde ses quatre décimales : arrondie à deux, 0,9971 €
    // s'écrirait « 1,00 € » et ne se recouperait plus avec l'équilibre servi.
    observedText: eur(fee.observed_fee_eur, 4),
    valuesText: values.length ? values.map((v) => eur(v)).join(' · ') : '—',
    reconciled: fee.orders_reconciled ?? null,
    paid: fee.orders_paid ?? null,
    free: fee.orders_free ?? null,
    freeRuleKnown: fee.free_rule_known ?? null,
    paidOverLimit: fee.paid_orders_over_limit ?? null,
    periodText: `du ${day(fee.first_order_date)} au ${day(fee.last_order_date)}`,
    excluded: excluded.map((e) => ({ id: e?.id ?? null, reason: e?.reason ?? '—' })),
    breakEven: [
      { key: 'plain', label: 'Sans conversion de change', value: fee.break_even_amount_eur ?? null, text: eur(fee.break_even_amount_eur) },
      {
        key: 'conversion',
        label: 'Avec conversion de change',
        value: fee.break_even_amount_eur_with_conversion ?? null,
        text: eur(fee.break_even_amount_eur_with_conversion),
      },
      {
        key: 'weekend',
        label: 'Avec conversion, week-end et jours fériés',
        value: fee.break_even_amount_eur_with_weekend_conversion ?? null,
        text: eur(fee.break_even_amount_eur_with_weekend_conversion),
      },
    ],
  };
}

function scheduleView(s) {
  if (!s || typeof s !== 'object') return null;
  const c = s.commission ?? {};
  const fx = s.fx_conversion ?? {};
  const tax = s.local_tax ?? {};
  const officialList = tax.rates_needing_an_official_list && typeof tax.rates_needing_an_official_list === 'object'
    ? Object.keys(tax.rates_needing_an_official_list)
    : [];
  return {
    sourceName: s.source?.name ?? null,
    sourceDateText: day(s.source?.effective_date),
    commission: {
      // « 2026-11 » servi → « 11/2026 », sans passer par une date (aucun fuseau).
      month: /^\d{4}-\d{2}$/.test(c.turnover_month ?? '') ? `${c.turnover_month.slice(5)}/${c.turnover_month.slice(0, 4)}` : null,
      turnoverText: eur(c.turnover_eur),
      thresholdText: eur(c.threshold_eur, 0),
      tierLabel: COMMISSION_TIER_LABELS[c.tier] ?? null,
      rateText: pct(c.rate),
      minimumText: eur(c.minimum_eur),
      feeText: c.fee_eur === null || c.fee_eur === undefined ? null : eur(c.fee_eur),
      contradictsObserved: c.contradicts_observed_fee ?? null,
    },
    fx: {
      applies: fx.applies ?? null,
      pairText: fx.account_currency && fx.order_currency ? `${fx.account_currency} → ${fx.order_currency}` : null,
      markupText: pct(fx.markup),
      weekendMarkupText: pct(fx.markup_weekend_and_holidays),
      feeText: fx.fee_eur === null || fx.fee_eur === undefined ? null : eur(fx.fee_eur),
      reason: fx.unavailable_reason ?? null,
      reasonLabel: fx.unavailable_reason ? FX_REASONS[fx.unavailable_reason] ?? null : null,
      isLowerBound: fx.is_lower_bound ?? null,
      weekendRuleEvaluated: fx.weekend_rule_evaluated ?? null,
    },
    tax: {
      exchange: tax.exchange ?? null,
      rate: tax.rate_on_buy ?? null,
      rateText: isNum(tax.rate_on_buy) ? pct(tax.rate_on_buy) : null,
      feeText: tax.fee_eur === null || tax.fee_eur === undefined ? null : eur(tax.fee_eur),
      reason: tax.unavailable_reason ?? null,
      reasonLabel: tax.unavailable_reason ? LOCAL_TAX_REASONS[tax.unavailable_reason] ?? null : null,
      officialListCountries: officialList,
    },
    totalText: s.total_eur === null || s.total_eur === undefined ? null : eur(s.total_eur, 4),
  };
}

function sessionView(s) {
  if (!s || typeof s !== 'object') return null;
  const reason = s.unavailable_reason ?? null;
  const inner = s.session ?? null;
  return {
    exchange: s.exchange ?? null,
    exchangeLabel: s.exchange ? EXCHANGE_LABELS[s.exchange] ?? s.exchange : null,
    timezone: s.timezone ?? null,
    askedDateText: day(s.date),
    isSession: s.is_session ?? null,
    reason,
    reasonLabel: reason ? SESSION_REASONS[reason] ?? null : null,
    session: inner
      ? {
          dateText: day(inner.date),
          openLocal: clockOf(inner.open?.local),
          closeLocal: clockOf(inner.close?.local),
          openUtc: clockOf(inner.open?.utc),
          closeUtc: clockOf(inner.close?.utc),
          earlyClose: inner.early_close ?? null,
        }
      : null,
  };
}

/**
 * La phrase d'une raison d'écart absent. Celle du plancher porte le plancher
 * servi pour ce titre (jamais un seuil commun) ; sans lui, la phrase reste
 * entière et ne chiffre rien.
 */
function spreadReasonLabel(reason, floor) {
  const label = reason ? SPREAD_REASONS[reason] ?? null : null;
  if (label === null) return null;
  return label.replace('{plancher}', isNum(floor) ? ` (plancher propre à ce titre : ${pct(floor)})` : '');
}

function spreadView(s) {
  if (!s || typeof s !== 'object') return null;
  const reason = s.unavailable_reason ?? null;
  const band = s.simulation_band ?? null;
  return {
    symbol: s.symbol ?? null,
    quoteSymbol: s.quote_symbol ?? null,
    estimate: s.spread_estimate ?? null,
    estimateText: pct(s.spread_estimate),
    reason,
    reasonLabel: spreadReasonLabel(reason, s.measurement_floor),
    sessions: s.sessions ?? null,
    windowSessions: s.window_sessions ?? null,
    windowText: `${day(s.first_session)} → ${day(s.last_session)}`,
    sessionsDropped: s.sessions_dropped ?? null,
    maxAbsDailyReturnText: pct(s.max_abs_daily_return),
    floorText: pct(s.measurement_floor),
    band: band
      ? {
          // La volatilité à laquelle la bande a été simulée : sans elle, la
          // précision lue ne dit pas pour quel genre de titre elle vaut.
          volatilityText: pct(band.daily_volatility),
          trueText: pct(band.true_spread),
          p10Text: pct(band.p10),
          p90Text: pct(band.p90),
        }
      : null,
  };
}

/**
 * La fiche servie → ce que l'écran affiche. Quatre états : `refused` (422,
 * place non recoupée : la phrase du back telle quelle), `malformed`,
 * `unavailable` (aucun ordre payé : un état, pas une panne), `ready`.
 */
export function orderTicketView(body) {
  if (body && body.refused) {
    return { state: 'refused', detail: typeof body.detail === 'string' ? body.detail : null };
  }
  if (!body || typeof body !== 'object' || !body.order_fee || typeof body.order_fee !== 'object') {
    return { state: 'malformed' };
  }
  const unavailable = body.unavailable_reason ?? null;
  const base = {
    shapeVersion: body.shape_version ?? null,
    limitText: pct(body.limit_ratio, 0),
    fee: feeView(body.order_fee),
    schedule: scheduleView(body.published_schedule),
    session: sessionView(body.session),
    spread: spreadView(body.spread),
    missing: (Array.isArray(body.missing_components) ? body.missing_components : []).map((k) => ({
      key: k,
      label: MISSING_COMPONENT_LABELS[k] ?? null,
    })),
  };
  if (unavailable) {
    return { ...base, state: 'unavailable', reason: unavailable, reasonLabel: TICKET_UNAVAILABLE[unavailable] ?? null };
  }
  const verdictReason = body.limit_verdict_reason ?? null;
  return {
    ...base,
    state: 'ready',
    amount: body.amount_eur ?? null,
    amountText: eur(body.amount_eur),
    ratioIfPaidText: pct(body.order_fee_ratio_if_paid),
    lowerBoundText: eur(body.complete_cost_lower_bound_eur, 4),
    lowerBoundRatioText: pct(body.complete_cost_lower_bound_ratio),
    // `true` ou `null`, et rien d'autre : un `false` servi par erreur ne serait
    // pas lu comme « sous la limite ».
    limitExceeded: body.limit_exceeded === true ? true : null,
    verdictReason,
    verdictReasonLabel: verdictReason ? LIMIT_VERDICT_REASONS[verdictReason] ?? null : null,
  };
}

/** Compte « n sur m » sans jamais écrire un compte absent comme 0. */
export function countText(n, m) {
  if (!isNum(n)) return '—';
  return isNum(m) ? `${formatNumber(n, 0)} sur ${formatNumber(m, 0)}` : formatNumber(n, 0);
}
