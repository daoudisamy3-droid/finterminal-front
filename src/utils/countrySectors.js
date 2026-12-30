/**
 * Marchés › Secteurs d'un pays (P30 étape 2 : France, Allemagne, Royaume-Uni, Japon, Australie, Arabie saoudite).
 *
 * Lit `GET /api/v1/markets/sector-performance?market=fr|de|uk|jp|au|sa` et son détail
 * `…/sector-performance/{clé GICS}?market=fr|de|uk|jp|au|sa` (back #1465, #1466, #1469, #1473, #1523, #1528). Pas d'ETF : le
 * serveur CALCULE la performance de chaque secteur sur ses captures des
 * sociétés cotées sur la place du pays (Paris, Xetra, Londres, Tokyo, ASX, Tadawul), pondérée par la capitalisation de début de période.
 * Hors zone euro (Londres, Tokyo, ASX), la réponse sert `fx_convention` : chaque horizon
 * porte alors la valeur en devise locale (`value`) ET en euros (`value_eur`),
 * avec les deux fixings BCE (`fx`) ou la raison de leur absence. Tadawul sert
 * `fx_convention` SANS taux (`unavailable_reason: fx_not_published`) : la valeur en
 * euros y est absente avec sa raison, jamais 0.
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
  ATTACHMENT_ATTACHED_LABELS,
  ATTACHMENT_EXCLUDED_LABELS,
  CROWN_DEPENDENCIES,
  EUR_VALUE_REASON_LABELS,
  FX_SOURCE_LABELS,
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

/** Les deux fixings servis d'un horizon (`fx`), en mots ; `null` si absents. */
export function fxView(fx) {
  if (!fx || typeof fx !== 'object') return null;
  const rate = (r) => (isNum(r) ? formatNumber(r, 4) : '—');
  return {
    source: FX_SOURCE_LABELS[fx.source] ?? str(fx.source) ?? 'source non servie',
    unit: str(fx.unit),
    startDate: dayDisplay(fx.start_date ?? null),
    startRate: rate(fx.start_rate),
    endDate: dayDisplay(fx.end_date ?? null),
    endRate: rate(fx.end_rate),
  };
}

/** La phrase des deux taux d'un horizon converti. */
export function fxSentence(fx) {
  if (!fx) return null;
  const unit = fx.unit ? ` ${fx.unit}` : '';
  return `${fx.source} : ${fx.startRate}${unit} le ${fx.startDate ?? '—'}, ${fx.endRate}${unit} le ${fx.endDate ?? '—'}`;
}

/**
 * La valeur en euros d'un horizon, seulement sur un marché qui la sert à part
 * (`dual`, racine `fx_convention`). Sans valeur locale, rien à convertir : `null`.
 * Une valeur en euros absente garde sa raison, jamais la valeur locale recopiée.
 */
function eurView(h, value, dual) {
  if (!dual || value == null) return null;
  const eur = isNum(h?.value_eur) ? h.value_eur : null;
  const reason = str(h?.value_eur_unavailable_reason);
  return {
    value: eur,
    display: formatPercent(eur),
    fx: eur == null ? null : fxView(h?.fx),
    reasonLabel:
      eur == null ? (reason ? (EUR_VALUE_REASON_LABELS[reason] ?? reason) : 'valeur en euros non servie') : null,
  };
}

/** Une ligne servie (secteur ou industrie), pour un horizon. */
export function groupView(row, horizon, { captureStartedOn = null, maxAbs = null, dual = false } = {}) {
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
    eur: eurView(h, value, dual),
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
    // Les sociétés étrangères comptées pour le pays, par motif servi (Allemagne).
    attached:
      a.attached && typeof a.attached === 'object'
        ? Object.entries(a.attached).map(([code, n]) => ({
            code,
            count: isNum(n) ? n : null,
            label: ATTACHMENT_ATTACHED_LABELS[code] ?? code,
          }))
        : [],
    // Les émetteurs que la règle aurait pu compter et qui restent étrangers, avec la raison servie.
    refusals: Array.isArray(a.primary_listing_refusals)
      ? a.primary_listing_refusals.map((e) => ({ isin: str(e?.isin), reason: str(e?.reason) }))
      : [],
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
    priceUnitNote: str(data.price_unit_note),
    // Servie hors zone euro seulement : la performance est alors dite en deux devises.
    fxConvention: data.fx_convention && typeof data.fx_convention === 'object'
      ? {
          currency: str(data.fx_convention.currency),
          source: FX_SOURCE_LABELS[data.fx_convention.source] ?? str(data.fx_convention.source),
          series: str(data.fx_convention.series),
          convention: str(data.fx_convention.convention),
          // Tadawul : aucun taux servi (`fx_not_published`) ; chaque horizon porte la même raison.
          unavailableReason: str(data.fx_convention.unavailable_reason),
          unavailableLabel: data.fx_convention.unavailable_reason
            ? (EUR_VALUE_REASON_LABELS[data.fx_convention.unavailable_reason] ?? str(data.fx_convention.unavailable_reason))
            : null,
        }
      : null,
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
      ...groupView(r, horizon, { captureStartedOn: root.captureStartedOn, maxAbs, dual: root.fxConvention != null }),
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

/**
 * Comment une société compte pour le pays hors de la règle du domicile, si la
 * réponse sert ce motif avec au moins une société (`attachment.attached`) :
 * son ISIN dans les exceptions nommées ; sans domicile, l'ISIN de la Couronne ou
 * celui du pays (`attached_by_isin`) ; un domicile de la Couronne (`crown_dependency`) ; un
 * autre domicile étranger, la cotation d'origine (`attached_primary_listing`).
 * Un motif non servi ou à zéro ne marque rien.
 */
function attachedBy(c, attachment, homeDomicile) {
  const served = new Set((attachment?.attached ?? []).filter((x) => x.count > 0).map((x) => x.code));
  if (served.size === 0) return null;
  const isin = str(c?.isin);
  if (served.has('named_exception') && isin && attachment.exceptions.some((e) => e.isin === isin)) {
    return 'named_exception';
  }
  const domicile = str(c?.domicile);
  if (domicile == null) {
    // Sans domicile, le back compte la Couronne sur l'ISIN JE/GG/IM, le pays sur le sien.
    if (served.has('crown_dependency') && /^(JE|GG|IM)/.test(isin ?? '')) return 'crown_dependency';
    return served.has('attached_by_isin') ? 'attached_by_isin' : null;
  }
  if (!homeDomicile || domicile === homeDomicile) return null;
  if (CROWN_DEPENDENCIES.includes(domicile)) return served.has('crown_dependency') ? 'crown_dependency' : null;
  return served.has('attached_primary_listing') ? 'attached_primary_listing' : null;
}

/** Une société du détail : une ligne, telle que servie. */
export function companyView(c, { attachment = null, homeDomicile = null } = {}) {
  const weight = isNum(c?.weight) ? c.weight : null;
  return {
    attachedBy: attachedBy(c, attachment, homeDomicile),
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

/** La page de sociétés servie (`companies_page`) : chargées sur total, tels que servis. */
function companiesPageView(p) {
  if (!p || typeof p !== 'object') return null;
  const total = isNum(p.total) ? p.total : null;
  const loaded = isNum(p.returned) ? p.returned : null;
  return {
    total,
    loaded,
    complete: total != null && loaded != null ? loaded >= total : null,
  };
}

/** Le détail d'un secteur : sa ligne, ses industries, puis ses sociétés. */
export function countrySectorDetailView(body, state = {}, horizon = 'day', { homeDomicile = null } = {}) {
  const off = unavailable(body, state);
  if (off) return off;
  const root = rootView(body);
  const dual = root.fxConvention != null;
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
    sector: sector ? groupView(sector, horizon, { captureStartedOn: root.captureStartedOn, dual }) : null,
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
      ...groupView(r, horizon, { captureStartedOn: root.captureStartedOn, dual }),
    })),
    companies: Array.isArray(data.companies)
      ? data.companies.map((c) => companyView(c, { attachment: root.attachment, homeDomicile }))
      : [],
    // Servie seulement quand les sociétés arrivent par pages (Japon) : combien
    // sont chargées sur combien. `null` : la liste est entière.
    companiesPage: companiesPageView(data.companies_page),
  };
}
