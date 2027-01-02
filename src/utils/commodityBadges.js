/**
 * Marchés › Matières premières — badges de catégorie et vue agrandie.
 *
 * Lectures PURES des réponses servies ; rien n'est calculé ici au-delà du
 * découpage d'une série servie en fenêtres (jour, semaine, mois).
 *
 * Trois séries, trois bases, jamais raccordées entre elles :
 *   - `/markets/commodities-performance` et la courbe Yahoo (`/ticker/GC=F/ohlcv`)
 *     lisent le contrat le plus proche, changements d'échéance sans raccord ;
 *   - les cartes lisent le contrat coté (`listed_contract`) ;
 *   - la Banque mondiale publie une MOYENNE mensuelle (lissée), tracée à part.
 */

import { formatNumber, formatPercent } from './format.js';
import { dayDisplay, horizonReasonLabel } from './marketsSectorPerformance.js';

const isNum = (v) => typeof v === 'number' && Number.isFinite(v);

export const HORIZONS = ['day', 'week', 'month', 'year'];
export const HORIZON_LABELS = { day: 'Jour', week: 'Semaine', month: 'Mois', year: 'Un an' };

/** Contrats Yahoo des neuf cartes (`YAHOO_COMMODITIES` du back). */
export const YAHOO_SYMBOL = {
  GOLD: 'GC=F', SILVER: 'SI=F', PLATINUM: 'PL=F',
  WTI: 'CL=F', BRENT: 'BZ=F', NATGAS: 'NG=F',
  COPPER: 'HG=F', WHEAT: 'ZW=F', CORN: 'ZC=F',
};

/** Série du Pink Sheet appariée par le back (`commodity_detail.PANEL`). */
export const PINK_KEY = {
  GOLD: 'gold', SILVER: 'silver', PLATINUM: 'platinum',
  WTI: 'crude_oil_wti', BRENT: 'crude_oil_brent', NATGAS: 'natural_gas_us',
  COPPER: 'copper', WHEAT: 'wheat_us_srw', CORN: 'maize',
};

/** Contrat CFTC lu par le back (`cot_positioning.CONTRACTS`). */
export const CFTC_CONTRACT = {
  GOLD: 'GC', SILVER: 'SI', PLATINUM: 'PL', WTI: 'CL', NATGAS: 'NG', COPPER: 'HG', WHEAT: 'ZW', CORN: 'ZC',
};

/**
 * Contrats CFTC voisins lus À PART sur la même carte, jamais additionnés au
 * principal : le blé tendre de Chicago (`ZW`, celui de la carte) et le blé dur
 * d'hiver de Kansas City (`KE`) sont deux contrats, deux populations, deux
 * tableaux.
 */
export const CFTC_SEPARATE = { WHEAT: ['KE'] };

/** Pourquoi une matière n'a pas d'onglet de positionnement : dit, jamais deviné. */
export const CFTC_ABSENT = {
  BRENT:
    'Le Brent se négocie à l’ICE Futures Europe : la CFTC américaine ne publie pas son positionnement (l’ICE publie le sien, non lu par le terminal).',
};

/** Stocks hebdomadaires de l'EIA rattachés à une matière (énergie seule). */
export const STOCKS = { WTI: 'petroleum', BRENT: 'petroleum', NATGAS: 'gas' };

export const RESPONSE_REASON_LABELS = {
  yfinance_not_configured: 'Le service de cours n’est pas configuré côté serveur : aucune série n’a été lue.',
  no_commodity_series_served: 'Aucune des neuf séries n’a été rendue par la source de cours.',
};

export const LINE_REASON_LABELS = {
  ticker_not_found: 'Contrat inconnu de la source',
  yfinance_rate_limited: 'Source saturée, à relire plus tard',
  yfinance_unreachable: 'Source injoignable à la lecture',
  empty_series: 'Série vide',
};

function cell(h, served) {
  const value = isNum(served?.value) ? served.value : null;
  return {
    horizon: h,
    label: HORIZON_LABELS[h],
    value,
    text: value === null ? '—' : formatPercent(value),
    refDate: dayDisplay(served?.ref_date) ?? null,
    reason: value === null ? (horizonReasonLabel(served) ?? 'Non servi') : null,
  };
}

/**
 * Réponse de `/markets/commodities-performance` → catégories prêtes à rendre.
 * États : `unavailable` (toute la réponse muette), `malformed`, `ready`.
 */
export function commoditiesPerformanceView(body) {
  if (!body || typeof body !== 'object') return { state: 'malformed' };
  if (body.source === 'none' || body.data == null) {
    const reason = body.unavailable_reason ?? null;
    return { state: 'unavailable', reason, reasonLabel: RESPONSE_REASON_LABELS[reason] ?? reason };
  }
  const data = body.data;
  if (!Array.isArray(data.categories)) return { state: 'malformed' };
  return {
    state: 'ready',
    horizonRule: data.horizon_rule ?? null,
    categoryNote: data.category_note ?? null,
    categories: data.categories.map((c) => ({
      key: c.key,
      label: c.label ?? c.key,
      members: (Array.isArray(c.members) ? c.members : []).map((m) => ({
        key: m.key,
        symbol: m.symbol ?? null,
        name: m.name ?? m.key,
        contract: m.contract ?? null,
        basis: m.basis ?? null,
        served: m.served === true,
        reasonLabel: m.served ? null : (LINE_REASON_LABELS[m.unavailable_reason] ?? m.unavailable_reason ?? 'Non servi'),
        asOf: dayDisplay(m.d) ?? null,
        excludedPartial: dayDisplay(m.excluded_partial) ?? null,
        cells: HORIZONS.map((h) => cell(h, m.served ? m.horizons?.[h] : null)),
      })),
    })),
  };
}

/** Bougies servies par `/ticker/{s}/ohlcv` → points `{ t, value }` (clôture). */
export function ohlcvPoints(body) {
  const rows = Array.isArray(body?.data) ? body.data : [];
  return rows
    .map((r) => ({ t: r?.Datetime ?? r?.Date ?? r?.date ?? null, value: r?.Close ?? r?.close ?? null }))
    .filter((p) => typeof p.t === 'string' && isNum(p.value));
}

const dayOf = (t) => t.slice(0, 10);

/**
 * Fenêtre d'une série horaire servie : `day` = les barres de la dernière date
 * servie (date locale de la place, lue sur la ligne), `week` = les sept jours
 * calendaires qui la précèdent, `month` = toute la série (lue sur un mois).
 */
export function intradayWindow(points, range) {
  if (!points.length) return [];
  const last = dayOf(points[points.length - 1].t);
  if (range === 'day') return points.filter((p) => dayOf(p.t) === last);
  if (range === 'week') {
    const bound = new Date(`${last}T00:00:00Z`);
    bound.setUTCDate(bound.getUTCDate() - 7);
    const iso = bound.toISOString().slice(0, 10);
    return points.filter((p) => dayOf(p.t) > iso);
  }
  return points;
}

/** Première et dernière barre d'une fenêtre, datées — aucun pourcentage calculé. */
export function windowBounds(points) {
  if (!points.length) return null;
  const a = points[0];
  const b = points[points.length - 1];
  return { from: dayDisplay(a.t), fromValue: a.value, to: dayDisplay(b.t), toValue: b.value, count: points.length };
}

/** Un instant de barre horaire servi → « jj/mm hh:mm », heure de la place. */
export function barTime(t) {
  const m = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/.exec(t ?? '');
  return m ? `${m[3]}/${m[2]} ${m[4]}:${m[5]}` : (dayDisplay(t) ?? '');
}

export const CFTC_CATEGORY_LABELS = {
  managed_money: 'Gérants de fonds (« managed money » : CTA, hedge funds)',
  leveraged_funds: 'Fonds à levier',
};

export const CFTC_REASON_LABELS = {
  cftc_unreachable: 'La CFTC n’a pas répondu. À relire plus tard.',
  client_missing: 'Le client CFTC n’est pas configuré côté serveur.',
  no_report_rows: 'Aucun rapport servi pour ce contrat.',
  previous_report_missing: 'rapport précédent absent',
};

/** En-tête HTTP (« Wed, 30 Dec 2026 20:30:07 GMT ») → « 30/12/2026 » ; illisible → null. */
export function httpDateDisplay(v) {
  if (typeof v !== 'string') return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : dayDisplay(d.toISOString());
}

const int = (v) => (isNum(v) ? formatNumber(v, 0) : '—');
const signedInt = (v) => (isNum(v) ? `${v > 0 ? '+' : ''}${formatNumber(v, 0)}` : '—');

/** Réponse de `/macro/cftc/positioning/{c}/history` → tableau daté. */
export function cftcHistoryView(body) {
  if (!body || typeof body !== 'object') return { state: 'malformed' };
  if (body.source === 'none' || body.data == null) {
    const reason = body.unavailable_reason ?? null;
    return { state: 'unavailable', reasonLabel: CFTC_REASON_LABELS[reason] ?? reason };
  }
  const d = body.data;
  if (d.status !== 'ok') {
    const reason = d.unavailable_reason ?? null;
    return { state: 'unavailable', reasonLabel: CFTC_REASON_LABELS[reason] ?? reason };
  }
  if (!Array.isArray(d.reports)) return { state: 'malformed' };
  return {
    state: 'ready',
    label: d.label ?? d.key,
    marketName: d.cftc_market_name ?? null,
    units: d.contract_units ?? null,
    category: CFTC_CATEGORY_LABELS[d.category] ?? d.category ?? null,
    lastReport: dayDisplay(d.last_report_date),
    firstReport: dayDisplay(d.first_report_date),
    ageDays: isNum(d.data_age_days) ? d.data_age_days : null,
    datasetModified: httpDateDisplay(d.dataset_last_modified),
    dataset: d.dataset ?? null,
    rows: d.reports.map((r) => ({
      date: dayDisplay(r.report_date) ?? '—',
      long: int(r.long),
      short: int(r.short),
      net: signedInt(r.net),
      change: isNum(r.net_change_1w) ? signedInt(r.net_change_1w) : '—',
      changeReason: isNum(r.net_change_1w) ? null : (CFTC_REASON_LABELS[r.net_change_unavailable_reason] ?? r.net_change_unavailable_reason ?? null),
      openInterest: int(r.open_interest),
      pctOi: isNum(r.net_pct_open_interest) ? formatPercent(r.net_pct_open_interest, { alreadyPercent: true }) : '—',
    })),
  };
}
