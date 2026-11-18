/**
 * Lecture de `/macro/fomc/meetings` et `/macro/fomc/meetings/{date}` (back
 * `#391`) — logique pure, aucune mise en forme React. Vérifiée par
 * `npm run check:fomc`.
 *
 * CE QUE LE PAYLOAD COMMANDE À L'ÉCRAN :
 *
 * 1. **L'ordre est celui de la Fed, la plus récente d'abord**, réunions à
 *    venir comprises : la liste est seulement partagée en « à venir » et
 *    « tenues » sur `held`, servi (calculé au jour du serveur), jamais retriée.
 * 2. **La fraîcheur a deux horloges** : la page du calendrier (cachée 3 h) et
 *    le flux (15 min). Un communiqué venu du flux le dit
 *    (`statement_source: "feed"`), et un communiqué que la page ne rattache à
 *    aucune réunion est montré à part, jamais rangé de force.
 * 3. **Un document sans texte porte sa raison servie**, jamais un blanc ; le
 *    texte est rendu tel que servi, en anglais, en-tête compris.
 * 4. **Aucune lecture du ton** : ni mot de jugement, ni couleur, ni résumé.
 *
 * Les dates sont tranchées dans la chaîne servie (« 2026-09-16 » →
 * « 16/09/2026 »), jamais passées par un fuseau.
 */

import { formatNumber } from './format.js';
import {
  FOMC_DOC_UNAVAILABLE,
  FOMC_FEED_UNAVAILABLE,
  FOMC_UNAVAILABLE,
} from '../components/news/fomcLabels.js';

const DASH = '—';
const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const ISO_TIME = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/;
const isHttps = (u) => typeof u === 'string' && u.startsWith('https://');

/** « 2026-09-16 » → « 16/09/2026 » ; une forme inattendue est rendue telle quelle. */
export function dateText(iso) {
  const m = typeof iso === 'string' ? iso.match(ISO_DATE) : null;
  if (m) return `${m[3]}/${m[2]}/${m[1]}`;
  return iso ?? DASH;
}

/** « 2026-11-18T10:57:09Z » → « 18/11/2026 10:57 UTC », tranché dans la chaîne. */
export function readAtText(iso) {
  const m = typeof iso === 'string' ? iso.match(ISO_TIME) : null;
  if (!m) return iso ?? null;
  return `${m[3]}/${m[2]}/${m[1]} ${m[4]}:${m[5]} UTC`;
}

/** Nombre de caractères servi → « 35 961 caractères ». */
export function charsText(n) {
  return Number.isInteger(n) ? `${formatNumber(n, 0)} caractères` : null;
}

/** Une réunion de la liste, lue champ par champ ; aucun lien deviné. */
export function meetingView(m) {
  const links = [
    ['statement', 'Communiqué', m?.statement_url],
    ['minutes', 'Minutes', m?.minutes_url],
    ['press', 'Conférence de presse', m?.press_conference_url],
    ['projections', 'Projections', m?.projections_url],
  ]
    .filter(([, , url]) => isHttps(url))
    .map(([kind, label, url]) => ({ kind, label, url }));
  return {
    key: m?.meeting_date ?? `${m?.year}-${m?.month}-${m?.days}`,
    meetingDate: m?.meeting_date ?? null,
    dateText: dateText(m?.meeting_date),
    // Tels que la page de la Fed les écrit (« September », « 15-16* »).
    monthDays: [m?.month, m?.days].filter(Boolean).join(' ') || null,
    projections: m?.projections === true,
    // Tri-état : seul `false` servi dit « non programmée ».
    unscheduled: m?.scheduled === false,
    held: m?.held === true,
    links,
    statementFromFeed: m?.statement_source === 'feed',
    minutesReleasedText: m?.minutes_released ? dateText(m.minutes_released) : null,
    // Tenue, sans lien de minutes : la page ne les porte pas encore.
    minutesMissing: m?.held === true && !isHttps(m?.minutes_url),
    // Seule une réunion tenue ou dont un lien est servi se lit.
    readable: links.some((l) => l.kind === 'statement' || l.kind === 'minutes'),
  };
}

export function fomcMeetingsView(body) {
  if (!body || typeof body !== 'object') return { state: 'malformed' };
  if (body.data === null && body.source === 'none') {
    const reason = body.unavailable_reason ?? null;
    return {
      state: 'unavailable',
      unavailableReason: reason,
      unavailableLabel: reason ? FOMC_UNAVAILABLE[reason] ?? null : null,
    };
  }
  const d = body.data;
  if (!d || typeof d !== 'object' || !Array.isArray(d.meetings) || !d.meetings.length) {
    return { state: 'malformed' };
  }
  const rows = d.meetings.map(meetingView);
  const feed = d.feed ?? {};
  const feedReason = feed.unavailable_reason ?? null;
  const years = Array.isArray(d.years) ? d.years : [];
  return {
    state: 'ready',
    source: body.source ?? null,
    count: Number.isInteger(d.count) ? d.count : rows.length,
    yearsText: years.length ? `${years[0]} à ${years[years.length - 1]}` : null,
    nextMeeting: d.next_meeting ? rows.find((r) => r.meetingDate === d.next_meeting) ?? null : null,
    nextMeetingText: d.next_meeting ? dateText(d.next_meeting) : null,
    latestHeldText: d.latest_held ? dateText(d.latest_held) : null,
    upcoming: rows.filter((r) => !r.held),
    held: rows.filter((r) => r.held),
    undatedCount: Number.isInteger(d.undated_count) ? d.undated_count : null,
    feedOnly: (Array.isArray(d.feed_only_statements) ? d.feed_only_statements : []).map((s, i) => ({
      key: s?.statement_url ?? `flux-${i}`,
      dateText: dateText(s?.statement_date),
      title: s?.title ?? null,
      url: isHttps(s?.statement_url) ? s.statement_url : null,
      pubDate: s?.pub_date ?? null,
    })),
    calendarReadText: readAtText(d.calendar_read_at),
    feed: {
      ok: feed.status === 'ok',
      status: feed.status ?? null,
      readText: readAtText(feed.read_at),
      reason: feedReason,
      reasonLabel: feedReason ? FOMC_FEED_UNAVAILABLE[feedReason] ?? null : null,
    },
    calendarUrl: isHttps(d.calendar_url) ? d.calendar_url : null,
    feedUrl: isHttps(d.feed_url) ? d.feed_url : null,
    citation: d.citation ?? null,
    termsUrl: isHttps(d.terms_url) ? d.terms_url : null,
  };
}

function docView(block, kind) {
  const b = block && typeof block === 'object' ? block : {};
  const text = typeof b.text === 'string' && b.text.length ? b.text : null;
  const reason = text ? null : b.unavailable_reason ?? null;
  return {
    kind,
    url: isHttps(b.url) ? b.url : null,
    text,
    charsText: text ? charsText(b.chars) : null,
    unavailableReason: reason,
    unavailableLabel: reason ? FOMC_DOC_UNAVAILABLE[reason] ?? null : null,
    fromFeed: kind === 'statement' && b.source === 'feed',
    releasedText: kind === 'minutes' && b.released ? dateText(b.released) : null,
  };
}

/**
 * Corps de `/fomc/meetings/{date}`, ou la valeur `{notFound, detail}` que
 * rend `fetchFomcDocuments` sur le 404 `data_unavailable`.
 */
export function fomcDocumentsView(body) {
  if (!body || typeof body !== 'object') return { state: 'malformed' };
  if (body.notFound === true) return { state: 'not_found', detail: body.detail ?? null };
  if (body.data === null && body.source === 'none') {
    const reason = body.unavailable_reason ?? null;
    return {
      state: 'unavailable',
      unavailableReason: reason,
      unavailableLabel: reason ? FOMC_UNAVAILABLE[reason] ?? null : null,
    };
  }
  const d = body.data;
  if (!d || typeof d !== 'object' || !d.meeting || !d.statement || !d.minutes) return { state: 'malformed' };
  return {
    state: 'ready',
    meeting: meetingView(d.meeting),
    statement: docView(d.statement, 'statement'),
    minutes: docView(d.minutes, 'minutes'),
    textNote: d.text_note ?? null,
    calendarReadText: readAtText(d.calendar_read_at),
    citation: d.citation ?? null,
    termsUrl: isHttps(d.terms_url) ? d.terms_url : null,
  };
}
