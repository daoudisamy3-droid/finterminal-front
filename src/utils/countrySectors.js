/**
 * Marchés › Secteurs d'un pays (P30 étape 2 : France, Allemagne).
 *
 * Lit `GET /api/v1/markets/sector-performance?market=fr|de` et son détail
 * `…/sector-performance/{clé GICS}?market=fr|de` (back #1465, #1466). Pas d'ETF : le
 * serveur CALCULE la performance de chaque secteur sur ses captures des
 * sociétés cotées sur la place du pays (Paris, Xetra), pondérée par la capitalisation de début de période.
 *
 * Rien n'est recalculé ici : valeurs, dates, comptes, poids et drapeaux sont
 * SERVIS. Le seul calcul est l'intensité de la teinte d'une case (la même règle
 * que la vue US, `tileTone`). Une case marquée `sample_too_small` ne montre
 * JAMAIS de performance, même si un chiffre arrivait ; une valeur `null` dit sa
 * raison, jamais 0. Un code inconnu garde son code.
 */

import { formatLargeNumber, formatNumber, formatPercent, currencySymbol, formatCurrency } from './format.js';
import { dayDisplay, tileTone } from './marketsSectorPerformance.js';
import { HORIZON_LABELS } from '../components/markets/sectorPerformance/sectorPerformanceLabels.js';
import {
  ATTACHMENT_EXCLUDED_LABELS,
  COUNTRY_EXCLUDED_LABELS,
  COUNTRY_HORIZON_REASON_LABELS,
  COUNTRY_RESPONSE_REASON_LABELS,
  INDUSTRY_REASON_LABELS,
} from '../components/markets/sectorPerformance/sectorMarketLabels.js';

const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const str = (v) => (typeof v === 'string' && v.trim() !== '' ? v : null);
const count = (n) => (isNum(n) ? formatNumber(n, 0) : '—');

/** La phrase d'un horizon sans valeur ; `capture_too_recent` dit la date de début servie. */
export function countryHorizonReason(h, captureStartedOn) {
  const reason = h?.unavailable_reason ?? null;
  if (reason == null) return null;
  if (reason === 'capture_too_recent') {
    const started = dayDisplay(captureStartedOn) ?? str(h?.unavailable_detail);
    return started
      ? `la capture a commencé le ${started} ; la performance apparaît dès la deuxième séance capturée`
      : 'la performance apparaît dès la deuxième séance capturée';
  }
  return COUNTRY_HORIZON_REASON_LABELS[reason] ?? reason;
}

/** Les sociétés écartées d'un calcul, par motif servi, en phrases. Vide → []. */
export function excludedList(excluded) {
  if (!excluded || typeof excluded !== 'object') return [];
  return Object.entries(excluded)
    .filter(([, n]) => isNum(n) && n > 0)
    .map(([code, n]) => ({ code, count: n, label: COUNTRY_EXCLUDED_LABELS[code] ?? code }));
}

/** Une ligne servie (secteur ou industrie), pour un horizon. */
export function groupView(row, horizon, { captureStartedOn = null, maxAbs = null } = {}) {
  const h = row?.horizons?.[horizon] ?? null;
  const tooSmall = row?.sample_too_small === true;
  // Moins de cinq sociétés : jamais de performance, quel que soit le chiffre servi.
  const value = !tooSmall && isNum(h?.value) ? h.value : null;
  const top = row?.top_company ?? null;
  const topWeight = isNum(top?.weight) ? top.weight : null;
  return {
    companiesCount: isNum(row?.companies_count) ? row.companies_count : null,
    companiesCountDisplay: count(row?.companies_count),
    sampleTooSmall: tooSmall,
    topCompany: top
      ? {
          symbol: str(top.symbol),
          name: str(top.name) ?? str(top.symbol),
          weight: topWeight,
          weightDisplay: formatPercent(topWeight, { withSign: false }),
        }
      : null,
    // Tri-état servi : seul `true` est signalé ; sur un échantillon trop petit
    // aucune performance n'est montrée, la phrase « suit d'abord la sienne » non plus.
    topOverHalf: !tooSmall && row?.top_over_half === true,
    currency: str(row?.currency),
    marketCapTotal: isNum(row?.market_cap_total) ? row.market_cap_total : null,
    marketCapDisplay: formatLargeNumber(row?.market_cap_total, currencySymbol(row?.market_cap_unit) ?? ''),
    value,
    valueDisplay: formatPercent(value),
    refDate: dayDisplay(h?.ref_date ?? null),
    companiesUsed: isNum(h?.companies_used) ? h.companies_used : null,
    excluded: excludedList(h?.excluded),
    reasonLabel: tooSmall
      ? COUNTRY_HORIZON_REASON_LABELS.sample_too_small
      : value == null
        ? (countryHorizonReason(h, captureStartedOn) ?? 'valeur non servie')
        : null,
    tone: tileTone(value, maxAbs),
  };
}

/** La phrase d'une première société au-dessus de la moitié ; sinon `null`. */
export function topOverHalfSentence(g, groupLabel) {
  if (!g?.topOverHalf || !g.topCompany) return null;
  return `${g.topCompany.name} pèse à elle seule ${g.topCompany.weightDisplay} de la capitalisation ${groupLabel} : la performance du groupe suit d’abord la sienne.`;
}

/** La règle de rattachement servie, ses exceptions et ses comptes. `null` si absente. */
export function attachmentView(a) {
  if (!a || typeof a !== 'object') return null;
  const excluded = a.excluded && typeof a.excluded === 'object' ? a.excluded : {};
  return {
    rule: str(a.rule),
    exceptions: Array.isArray(a.exceptions)
      ? a.exceptions.map((e) => ({ isin: str(e?.isin), reason: str(e?.reason) }))
      : [],
    asOf: dayDisplay(a.as_of ?? null),
    listed: isNum(a.listed) ? a.listed : null,
    retained: isNum(a.retained) ? a.retained : null,
    // Chaque motif servi, même à zéro : un zéro compté se dit.
    excluded: Object.entries(excluded).map(([code, n]) => ({
      code,
      count: isNum(n) ? n : null,
      label: ATTACHMENT_EXCLUDED_LABELS[code] ?? code,
    })),
    withoutPrice: isNum(a.retained_without_price) ? a.retained_without_price : null,
    withoutMarketCap: isNum(a.retained_without_market_cap) ? a.retained_without_market_cap : null,
  };
}

function rootView(body) {
  const data = body?.data ?? {};
  return {
    market: str(body?.market),
    marketLabel: str(body?.market_label),
    classification: str(body?.classification),
    classificationNote: str(body?.classification_note),
    calendarMic: str(body?.calendar_mic),
    method: str(body?.method),
    captureStartedOn: str(body?.capture_started_on),
    captureStartedDisplay: dayDisplay(body?.capture_started_on ?? null),
    capturesCount: isNum(body?.captures_count) ? body.captures_count : null,
    survivorshipNote: str(body?.survivorship_note),
    attachment: attachmentView(body?.attachment),
    asOf: dayDisplay(data.as_of ?? null),
    basis: str(data.basis),
    weighting: str(data.weighting),
    composition: str(data.composition),
    horizonsDefinition: data.horizons_definition ?? {},
    dDefinition: str(data.d_definition),
    currency: str(data.currency),
    currencyNote: str(data.currency_note),
    minCompanies: isNum(data.min_companies) ? data.min_companies : null,
    source: str(data.source),
    sourceNote: str(data.source_note),
  };
}

function unavailable(body, state) {
  if (state.isLoading) return { state: 'pending' };
  if (state.isError || !body || typeof body !== 'object') return { state: 'failed' };
  if (body.source === 'none' || body.data == null) {
    const reason = str(body.unavailable_reason);
    return {
      state: 'none',
      reason,
      reasonLabel: COUNTRY_RESPONSE_REASON_LABELS[reason] ?? null,
      marketLabel: str(body.market_label),
    };
  }
  return null;
}

/** La carte d'un pays, pour un horizon. Quatre états : pending, failed, none, ready. */
export function countrySectorView(body, state = {}, horizon = 'day') {
  const off = unavailable(body, state);
  if (off) return off;
  const root = rootView(body);
  const rows = Array.isArray(body.data.sectors) ? body.data.sectors : [];
  const values = rows
    .filter((r) => r?.sample_too_small !== true)
    .map((r) => r?.horizons?.[horizon]?.value)
    .filter(isNum);
  const maxAbs = values.length ? Math.max(...values.map(Math.abs)) : null;
  return {
    state: 'ready',
    ...root,
    horizon,
    horizonLabel: HORIZON_LABELS[horizon] ?? horizon,
    horizonDefinition: str(root.horizonsDefinition?.[horizon]),
    anyValue: values.length > 0,
    // L'écart qui sert d'échelle à la teinte, comme la vue US ; `null` sans valeur.
    scaleDisplay: maxAbs == null ? null : formatPercent(maxAbs, { withSign: false }),
    tiles: rows.map((r) => ({
      sectorKey: str(r?.sector_key),
      label: str(r?.sector_label) ?? str(r?.gics_sector) ?? str(r?.sector_key) ?? '—',
      method: str(r?.method),
      ...groupView(r, horizon, { captureStartedOn: root.captureStartedOn, maxAbs }),
    })),
    absent: Array.isArray(body.absent)
      ? body.absent.map((a) => ({
          key: str(a?.sector_key),
          label: str(a?.label) ?? str(a?.sector_key) ?? '—',
          reason: str(a?.reason),
        }))
      : [],
  };
}

/** Une société du détail : une ligne, telle que servie. */
export function companyView(c) {
  const weight = isNum(c?.weight) ? c.weight : null;
  return {
    symbol: str(c?.symbol),
    name: str(c?.name) ?? str(c?.symbol) ?? '—',
    isin: str(c?.isin),
    industry: str(c?.industry),
    domicile: str(c?.domicile),
    marketCapDisplay: formatLargeNumber(c?.market_cap, currencySymbol(c?.market_cap_unit) ?? ''),
    hasMarketCap: isNum(c?.market_cap),
    weight,
    weightDisplay: formatPercent(weight, { withSign: false }),
    priceDisplay: formatCurrency(isNum(c?.price) ? c.price : null, str(c?.price_unit)),
    // La fiche ne s'ouvre que si le serveur sert sa route.
    opensTicker: str(c?.ticker_route) != null && str(c?.symbol) != null,
  };
}

/** Le détail d'un secteur : sa ligne, ses industries, puis ses sociétés. */
export function countrySectorDetailView(body, state = {}, horizon = 'day') {
  const off = unavailable(body, state);
  if (off) return off;
  const root = rootView(body);
  const data = body.data;
  const sector = data.sector ?? null;
  const industries = Array.isArray(data.industries) ? data.industries : [];
  return {
    state: 'ready',
    ...root,
    horizon,
    horizonLabel: HORIZON_LABELS[horizon] ?? horizon,
    sectorKey: str(body.sector_key) ?? str(sector?.sector_key),
    sectorLabel: str(sector?.sector_label) ?? str(body.sector_key),
    sector: sector ? groupView(sector, horizon, { captureStartedOn: root.captureStartedOn }) : null,
    industrySource: str(data.industry_source),
    industries: industries.map((r, i) => ({
      // Une industrie non renseignée garde sa place, nommée par sa raison servie.
      id: str(r?.industry) ?? `__${r?.industry_unavailable_reason ?? 'inconnue'}_${i}`,
      industry: str(r?.industry),
      label:
        str(r?.industry)
        ?? INDUSTRY_REASON_LABELS[r?.industry_unavailable_reason]
        ?? str(r?.industry_unavailable_reason)
        ?? '—',
      missing: str(r?.industry) == null,
      ...groupView(r, horizon, { captureStartedOn: root.captureStartedOn }),
    })),
    companies: Array.isArray(data.companies) ? data.companies.map(companyView) : [],
  };
}
