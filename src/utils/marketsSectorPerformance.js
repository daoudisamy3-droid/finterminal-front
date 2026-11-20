/**
 * Marchés › Secteurs — carte des performances des onze secteurs (F14).
 *
 * Lit `GET /api/v1/markets/sector-performance` (back `#401`, enveloppe
 * `{source, data}`, toujours 200). Rien n'est recalculé : chaque valeur, chaque
 * date de référence et la date `D` sont SERVIES. Le seul calcul de ce module
 * est l'INTENSITÉ de la teinte d'une case : |valeur| rapportée à la plus grande
 * |valeur| de l'horizon choisi, parmi les cases servies. Ce rapport n'est jamais
 * affiché comme un chiffre ; l'écran dit la règle et l'écart qui sert d'échelle.
 */

import { formatPercent } from './format.js';
import {
  AS_OF_REASON_LABELS,
  HORIZON_LABELS,
  HORIZON_REASON_LABELS,
  HORIZONS,
  RESPONSE_REASON_LABELS,
  ROW_REASON_LABELS,
  WEIGHT_REASON_LABELS,
} from '../components/markets/sectorPerformance/sectorPerformanceLabels.js';

const isNum = (v) => typeof v === 'number' && Number.isFinite(v);

/** « 2026-11-18 » → « 18/11/2026 », tranché dans la chaîne servie ; autre forme → telle quelle. */
export function dayDisplay(iso) {
  if (typeof iso !== 'string') return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : iso;
}

/** Libellé d'un horizon sans valeur ; la borne et le manque servis sont dits. */
export function horizonReasonLabel(h) {
  if (!h || h.unavailable_reason == null) return null;
  const base = HORIZON_REASON_LABELS[h.unavailable_reason];
  if (!base) return h.unavailable_reason;
  if (h.unavailable_reason === 'window_starts_after_bound' && h.bound) {
    const missing = isNum(h.missing_days) ? ` (${h.missing_days} jours manquent avant le début de la série)` : '';
    return `${base} : borne au ${dayDisplay(h.bound)}${missing}`;
  }
  return base;
}

/** Teinte d'une case : côté de zéro et intensité dans [0 ; 1]. `null` → aucune teinte. */
export function tileTone(value, maxAbs) {
  if (!isNum(value)) return null;
  if (value === 0) return { side: 'zero', intensity: 0 };
  const intensity = isNum(maxAbs) && maxAbs > 0 ? Math.abs(value) / maxAbs : 0;
  return { side: value > 0 ? 'above' : 'below', intensity };
}

function rowView(row, horizon, maxAbs, asOf) {
  const h = row?.horizons?.[horizon] ?? null;
  const value = isNum(h?.value) ? h.value : null;
  const served = row?.served === true;
  return {
    symbol: row?.symbol ?? null,
    gicsSector: row?.gics_sector ?? null,
    served,
    rowReason: served ? null : (row?.unavailable_reason ?? null),
    rowReasonLabel: served ? null : (ROW_REASON_LABELS[row?.unavailable_reason] ?? row?.unavailable_reason ?? null),
    value,
    valueDisplay: formatPercent(value),
    refDate: dayDisplay(h?.ref_date ?? null),
    horizonReason: h?.unavailable_reason ?? null,
    horizonReasonLabel: horizonReasonLabel(h),
    // La date D de la case n'est dite à part que si elle n'est pas la date commune.
    d: dayDisplay(row?.d ?? null),
    dDiffers: row?.d != null && row.d !== asOf,
    excludedPartial: dayDisplay(row?.excluded_partial ?? null),
    droppedRows: isNum(row?.dropped_rows) ? row.dropped_rows : null,
    yahooSectorName: row?.yahoo_sector_name ?? null,
    weight: isNum(row?.yahoo_market_weight) ? row.yahoo_market_weight : null,
    weightDisplay: isNum(row?.yahoo_market_weight)
      ? formatPercent(row.yahoo_market_weight, { withSign: false })
      : null,
    weightReason: row?.yahoo_market_weight_unavailable_reason ?? null,
    weightReasonLabel: WEIGHT_REASON_LABELS[row?.yahoo_market_weight_unavailable_reason]
      ?? row?.yahoo_market_weight_unavailable_reason ?? null,
    tone: tileTone(value, maxAbs),
  };
}

/**
 * La vue entière, pour un horizon. États : `pending`, `failed` (requête en
 * erreur ou forme illisible), `none` (réponse sans chiffre, raison servie),
 * `ready`.
 */
export function sectorPerformanceView(body, { isLoading = false, isError = false } = {}, horizon = 'day') {
  if (isLoading) return { state: 'pending' };
  if (isError || !body || typeof body !== 'object') return { state: 'failed' };
  const data = body.data;
  if (body.source === 'none' || data == null) {
    const reason = body.unavailable_reason ?? null;
    return {
      state: 'none',
      reason,
      reasonLabel: RESPONSE_REASON_LABELS[reason] ?? null,
    };
  }
  if (!Array.isArray(data.sectors)) return { state: 'failed' };
  const hz = HORIZONS.includes(horizon) ? horizon : 'day';
  const values = data.sectors
    .map((r) => r?.horizons?.[hz]?.value)
    .filter(isNum);
  const maxAbs = values.length ? Math.max(...values.map((v) => Math.abs(v))) : null;
  const asOf = data.as_of ?? null;
  const basisReason = data.basis_unavailable_reason ?? null;
  return {
    state: 'ready',
    source: body.source ?? null,
    horizon: hz,
    horizonLabel: HORIZON_LABELS[hz],
    horizonDefinition: data.horizons_definition?.[hz] ?? null,
    asOf: dayDisplay(asOf),
    asOfReason: data.as_of_unavailable_reason ?? null,
    asOfReasonLabel: AS_OF_REASON_LABELS[data.as_of_unavailable_reason]
      ?? data.as_of_unavailable_reason ?? null,
    dDefinition: data.d_definition ?? null,
    basis: data.basis ?? null,
    // `close_basis_not_adjusted:<règle>` : la règle servie est gardée telle quelle.
    basisReason,
    unit: data.unit ?? null,
    weightLabel: data.weight_label ?? null,
    weightDisclaimer: body.weight_disclaimer ?? null,
    unreachableSectors: Array.isArray(data.pairing?.unreachable_sectors) ? data.pairing.unreachable_sectors : [],
    unmatchedEtfs: Array.isArray(data.pairing?.unmatched_etfs) ? data.pairing.unmatched_etfs : [],
    pairingRule: data.pairing?.rule ?? null,
    served: isNum(data.served) ? data.served : null,
    of: isNum(data.of) ? data.of : null,
    scaleMaxAbs: maxAbs,
    scaleDisplay: maxAbs == null ? null : formatPercent(maxAbs, { withSign: false }),
    valuedCount: values.length,
    // Ordre SERVI (celui du panel du back), jamais retrié par la valeur.
    tiles: data.sectors.map((r) => rowView(r, hz, maxAbs, asOf)),
  };
}
