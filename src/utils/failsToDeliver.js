/**
 * `GET /ticker/{s}/fails-to-deliver` (back R40-1b) : un an de défauts de
 * livraison de la SEC, une entrée par date de règlement couverte, lu dans un jeu
 * reconstruit chaque mercredi. Logique pure, aucun rendu.
 *
 * Trois valeurs à ne pas confondre : la quantité publiée, le zéro CITÉ (date
 * couverte, aucune ligne) et `null` (deux CUSIP le même jour, jamais sommés).
 *
 * États : `pending` → `refused` (404 `out_of_coverage`, avant l'erreur) →
 * `failed` → `absent` (`data: null` nommé) → `malformed` → `content`.
 */
import { refusalView } from './nonUsCoverage.js';
import { formatCurrency, formatNumber } from './format.js';
import {
  ABSENT_REASONS,
  NO_LINE,
  NO_PRICE,
  NOT_SERVED,
  TWO_CUSIPS,
  UNKNOWN_CODE,
} from '../components/smart-money/failsToDeliverLabels.js';

const text = (v) => (typeof v === 'string' && v.trim() !== '' ? v : null);
const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);

const quantityText = (q) => (num(q) === null ? NOT_SERVED : formatNumber(q, 0));
// Les fichiers sont ceux de la SEC : des titres compensés aux États-Unis, en dollars.
const priceText = (p) => (num(p) === null ? NO_PRICE : formatCurrency(p, 'USD'));

function dayView(d) {
  const records = Array.isArray(d.records) ? d.records : [];
  const date = text(d.settlement_date);
  if (records.length === 0) {
    // Le zéro cité vient d'un `0` servi ; tout autre vide reste « non servi ».
    return { date, quantity: d.quantity === 0 ? NO_LINE : NOT_SERVED, price: null, records: [], line: false };
  }
  if (records.length === 1) {
    return { date, quantity: quantityText(d.quantity), price: priceText(records[0].price), records: [], line: true };
  }
  return {
    date,
    quantity: TWO_CUSIPS,
    price: null,
    records: records.map((r) => ({ cusip: text(r.cusip), quantity: quantityText(r.quantity), price: priceText(r.price) })),
    line: true,
  };
}

export function failsView(response, { isLoading = false, isError = false } = {}) {
  if (isLoading) return { state: 'pending' };
  const refusal = refusalView(response);
  if (refusal) return { ...refusal, state: 'refused' };
  if (isError) return { state: 'failed' };
  const d = response?.data;
  if (!d) {
    const code = text(response?.unavailable_reason);
    if (!code) return { state: 'malformed' };
    return { state: 'absent', reason: text(response.detail) ?? ABSENT_REASONS[code] ?? UNKNOWN_CODE(code) };
  }
  if (!Array.isArray(d.days) || d.days.length === 0) return { state: 'malformed' };

  // Ordre servi (du plus ancien au plus récent), aucun tri.
  const allDays = d.days.map(dayView);
  return {
    state: 'content',
    allDays,
    lineDays: allDays.filter((day) => day.line),
    latest: allDays[allDays.length - 1],
    covered: {
      count: num(d.days_covered),
      from: text(d.first_settlement_date),
      to: text(d.last_settlement_date),
    },
    withLines: num(d.days_with_fails),
    cusips: Array.isArray(d.cusips) ? d.cusips : [],
    checked: {
      on: text(d.checked_on),
      // Tri-état : seul `true` affiche la note d'ancienneté.
      staleDays: d.stale === true ? num(d.checked_age_days) : null,
    },
    notes: Array.isArray(d.notes) ? d.notes : [],
    sourcePage: text(d.source_page),
  };
}
