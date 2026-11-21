/**
 * Marchés › Séances (F13) — lecture pure de `GET /api/v1/markets/sessions`
 * (back `#399`, enveloppe `{source: "computed", data}`).
 *
 * Le back CONSTATE un calendrier publié (`exchange_calendars`) ; il n'observe
 * pas la place. Le front ne calcule aucune heure : chaque heure est TRANCHÉE
 * dans l'ISO servi (`local` puis `utc`), jamais convertie au fuseau du lecteur.
 * Les neuf places de `exchanges` ont un état (F22 : `#430`, `#432`, `#433`,
 * `#440`) ; celles de `not_served` (Séoul) n'ont QUE leur cause. Deux mentions
 * servies, `opening_note` (Sydney) et `closing_note` (Paris), se rendent telles
 * quelles : jamais une heure corrigée par le front.
 */

import {
  CLOSED_REASON_LABELS,
  NEXT_CHANGE_LABELS,
  SESSION_STATUS_LABELS,
  UNAVAILABLE_REASON_LABELS,
} from '../components/markets/sessions/sessionsLabels.js';

const ISO_RE = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::\d{2}(?:\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/;

/** Découpe un ISO servi sans le convertir. Forme inattendue → `null`. */
export function isoParts(iso) {
  if (typeof iso !== 'string') return null;
  const m = ISO_RE.exec(iso);
  if (!m) return null;
  const [, y, mo, d, h, mi, off] = m;
  return {
    date: `${d}/${mo}/${y}`,
    dayMonth: `${d}/${mo}`,
    time: `${h}:${mi}`,
    offset: off === 'Z' ? '+00:00' : off,
  };
}

/** « 27/11 09:30 » à l'heure de la place, tel que servi. */
export function localDisplay(iso) {
  const p = isoParts(iso);
  return p ? `${p.dayMonth} ${p.time}` : null;
}

/** « 27/11 14:30 UTC », tranché dans le champ `utc` servi. */
export function utcDisplay(iso) {
  const p = isoParts(iso);
  return p ? `${p.dayMonth} ${p.time} UTC` : null;
}

/** « UTC-05:00 » : le décalage que l'ISO local porte, jamais déduit du fuseau. */
export function offsetDisplay(iso) {
  const p = isoParts(iso);
  return p ? `UTC${p.offset}` : null;
}

function dateDisplay(ymd) {
  if (typeof ymd !== 'string') return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : ymd;
}

/** Libellé d'un code servi ; code inconnu → `null` (le code s'affiche tel quel). */
function label(table, code) {
  return code != null && Object.prototype.hasOwnProperty.call(table, code) ? table[code] : null;
}

/** Sortie de pause vers `open` = « Reprise » : la séance continue le même jour. */
export function nextChangeLabel(status, to) {
  if (status === 'break' && to === 'open') return 'Reprise';
  return label(NEXT_CHANGE_LABELS, to);
}

/** Mention servie, rendue telle quelle ; absente ou vide → `null`. */
function noteText(value) {
  return typeof value === 'string' && value.trim() !== '' ? value : null;
}

function timePair(block) {
  if (!block || typeof block !== 'object') return null;
  return { local: localDisplay(block.local), utc: utcDisplay(block.utc) };
}

function sessionView(s, status) {
  if (!s || typeof s !== 'object') return null;
  const brk = s.break_start && s.break_end
    ? { start: timePair(s.break_start), end: timePair(s.break_end) }
    : null;
  return {
    date: dateDisplay(s.date),
    // La séance servie est celle en cours si la place est ouverte ou en pause,
    // sinon la suivante (contrat de `#399`).
    current: status === 'open' || status === 'break',
    open: timePair(s.open),
    close: timePair(s.close),
    break: brk,
    earlyClose: s.early_close === true,
    lateOpen: s.late_open === true,
  };
}

function exchangeView(e) {
  const status = e.status ?? null;
  const next = e.next_change && typeof e.next_change === 'object' ? e.next_change : null;
  return {
    mic: e.exchange ?? null,
    name: e.name ?? e.exchange ?? null,
    timezone: e.timezone ?? null,
    localTime: localDisplay(e.local_time),
    offset: offsetDisplay(e.local_time),
    status,
    statusLabel: label(SESSION_STATUS_LABELS, status),
    closedReason: e.closed_reason ?? null,
    closedReasonLabel: label(CLOSED_REASON_LABELS, e.closed_reason),
    next: next
      ? {
          to: next.to ?? null,
          label: nextChangeLabel(status, next.to),
          at: timePair(next.at),
        }
      : null,
    session: sessionView(e.session, status),
    openingNote: noteText(e.opening_note),
    closingNote: noteText(e.closing_note),
    unavailableReason: e.unavailable_reason ?? null,
    unavailableLabel: label(UNAVAILABLE_REASON_LABELS, e.unavailable_reason),
    lastSession: dateDisplay(e.calendar_bounds?.last_session ?? null),
  };
}

/**
 * États : `pending` → `failed` (requête en erreur, corps absent ou illisible)
 * → `ready`. La route rend toujours 200 sans `at` ; le front n'en envoie pas.
 */
export function sessionsView(body, { isLoading = false, isError = false } = {}) {
  if (isLoading) return { state: 'pending' };
  if (isError || !body || typeof body !== 'object') return { state: 'failed' };
  const d = body.data;
  if (!d || typeof d !== 'object' || !Array.isArray(d.exchanges)) return { state: 'failed' };
  return {
    state: 'ready',
    asOf: utcDisplay(d.as_of),
    exchanges: d.exchanges.map(exchangeView),
    notServed: Array.isArray(d.not_served)
      ? d.not_served.map((n) => ({
          mic: n.exchange ?? null,
          name: n.name ?? n.exchange ?? null,
          reason: n.reason ?? null,
          reasonText: n.reason_text ?? null,
        }))
      : [],
    scope: typeof d.scope === 'string' ? d.scope : null,
    unscheduledClosures: typeof d.unscheduled_closures === 'string' ? d.unscheduled_closures : null,
    calendar: d.calendar && typeof d.calendar === 'object'
      ? { library: d.calendar.library ?? null, version: d.calendar.version ?? null }
      : null,
  };
}
