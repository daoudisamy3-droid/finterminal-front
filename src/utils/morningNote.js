/**
 * `GET /api/v1/morning-note` (back R66 `#1023`, D154 `#1025`), forme v1 : six
 * blocs rendus dans l'ordre servi, sans tri. Logique pure, aucun rendu.
 *
 * Route : `pending` → `failed` → `malformed` → `content`. Bloc : `unavailable`
 * (source muette, avec sa raison) → `empty` (la source a répondu, rien dans la
 * fenêtre) → `content`. Les deux ne se disent pas pareil.
 */
import { actionLabel, targetActionLabel } from '../components/analysts/labels.js';
import { COMMODITY_LABELS } from '../components/markets/labels.js';
import { HORIZON_REASON_LABELS } from '../components/markets/sectorPerformance/sectorPerformanceLabels.js';
import * as L from '../components/news/morningNoteLabels.js';
import { formatNumber, formatPercent } from './format.js';
import { changeReason, missingChanges, sessionLabel } from './marketSession.js';
import { calendarRow } from './watchlistCalendar.js';

const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const list = (v) => (Array.isArray(v) ? v : []);

// Jour et heure tranchés dans la chaîne ISO : aucun fuseau du navigateur.
const ISO = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}:\d{2}))?/;
const day = (iso) => {
  const m = typeof iso === 'string' ? ISO.exec(iso) : null;
  return m ? `${m[3]}/${m[2]}` : null;
};
const moment = (iso) => {
  const m = typeof iso === 'string' ? ISO.exec(iso) : null;
  if (!m?.[4]) return null;
  const utc = /(Z|\+00:00)$/.test(iso) ? ' UTC' : '';
  return `${m[3]}/${m[2]} à ${m[4]}${utc}`;
};

function unavailableReason(code) {
  const http = /^panel_http_(\d+)$/.exec(code ?? '');
  if (http) return L.HTTP_REFUSED(http[1]);
  return L.UNAVAILABLE[code] ?? L.UNKNOWN_REASON(code ?? 'sans raison');
}

const horizon = (h) => {
  const value = num(h?.value);
  return {
    text: formatPercent(value),
    reason: value === null ? HORIZON_REASON_LABELS[h?.unavailable_reason] ?? h?.unavailable_reason ?? null : null,
  };
};

const sectorRow = (s) => ({
  key: s.symbol,
  name: s.gics_sector ?? s.symbol,
  day: horizon(s.horizons?.day),
  week: horizon(s.horizons?.week),
  month: horizon(s.horizons?.month),
});

// `decimals` : quatre pour une paire de change, deux pour une matière.
const quoteRow = (decimals, label) => (q) => ({
  key: q.key,
  name: label(q.key),
  price: formatNumber(num(q.price), decimals),
  currency: q.currency ?? null,
  change: formatPercent(num(q.percent_change), { alreadyPercent: true }),
  changeReason: changeReason(q),
  date: day(q.price_date),
});

const quotes = (decimals, label) => (b) => {
  const items = list(b.items);
  return {
    rows: items.map(quoteRow(decimals, label)),
    // Les variations absentes, une phrase par raison, sous le tableau.
    missing: missingChanges(items.map((q) => ({ label: label(q.key), entry: q }))),
  };
};

const note = (n) => {
  const target = num(n.price_target);
  const prior = num(n.prior_price_target);
  // Le montant est servi sans devise : il est écrit nu.
  const amount = (v) => formatNumber(v, Number.isInteger(v) ? 0 : 2);
  return {
    day: day(n.date),
    firm: n.firm ?? null,
    action: actionLabel(n.action)?.label ?? null,
    grade: n.from_grade && n.to_grade && n.from_grade !== n.to_grade ? `${n.from_grade} → ${n.to_grade}` : n.to_grade ?? null,
    target:
      target === null
        ? null
        : prior !== null && prior !== target && prior > 0
          ? `${amount(prior)} → ${amount(target)}`
          : amount(target),
    targetAction: targetActionLabel(n.price_target_action)?.label ?? null,
  };
};

const symbolNotes = (s) => ({
  symbol: s.symbol,
  state: !s.served ? 'unavailable' : list(s.items).length === 0 ? 'empty' : 'content',
  known: num(s.rows_available),
  notes: list(s.items).map(note),
});

const BODIES = {
  marches_secteurs: (b) => ({ rows: list(b.items).map(sectorRow) }),
  matieres_premieres: quotes(2, (k) => COMMODITY_LABELS[k] ?? null),
  devises: quotes(4, (k) => k),
  notes_analystes: (b) => ({
    symbols: list(b.items).map(symbolNotes),
    skipped: Object.keys(b.window?.skipped_symbols ?? {}),
    months: num(b.window?.months),
    limit: num(b.window?.limit_per_symbol),
  }),
  resultats_a_venir: (b) => ({ rows: list(b.items).map(calendarRow) }),
  agenda_macro: (b) => ({
    start: day(b.window?.start),
    end: day(b.window?.end),
    rows: list(b.items).map((r) => ({
      key: `${r.date}|${r.key}`,
      day: day(r.date),
      label: r.label ?? r.fred_name ?? null,
      daysAhead: num(r.days_ahead),
    })),
  }),
};

function blockView(b) {
  const state = !b.served ? 'unavailable' : b.empty_reason === 'nothing_in_window' ? 'empty' : 'content';
  const body = BODIES[b.id];
  return {
    id: b.id,
    title: b.libelle ?? b.id,
    state,
    reason: state === 'unavailable' ? unavailableReason(b.unavailable_reason) : null,
    session: b.session ? sessionLabel(b.session) : null,
    otherSession: b.aligned_on_anchor === false,
    // Le bloc des notes garde ses titres même sans aucune note : chaque zéro
    // se lit titre par titre, et les cotations écartées restent nommées.
    ...(body && b.served ? body(b) : {}),
  };
}

export function morningNoteView(data, { isLoading = false, isError = false } = {}) {
  if (isLoading) return { state: 'pending' };
  if (isError) return { state: 'failed' };
  if (!Array.isArray(data?.blocks) || data.blocks.length === 0) return { state: 'malformed' };
  const code = data.as_of_unavailable_reason;
  return {
    state: 'content',
    asOf: day(data.as_of),
    asOfReason: data.as_of ? null : L.AS_OF_REASONS[code] ?? code ?? null,
    generated: moment(data.generated_at),
    blocks: data.blocks.map(blockView),
    gaps: list(data.known_gaps).map((g) => ({
      id: g.id,
      title: g.libelle ?? g.id,
      reason: L.GAP_REASONS[g.reason] ?? g.reason ?? null,
    })),
  };
}
