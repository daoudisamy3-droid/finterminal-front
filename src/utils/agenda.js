/**
 * `GET /api/v1/agenda` (back R71 `#1031`), forme v1 : six calendriers en une
 * liste déjà datée et ordonnée. Logique pure, aucun rendu.
 *
 * Route : `pending` → `failed` → `malformed` → `content`. L'ordre servi n'est
 * jamais retouché ; le filtre par famille retire des lignes, il n'en déplace pas.
 * Une famille muette a `count: null`, jamais zéro.
 */
import * as L from '../components/news/agendaLabels.js';
import { parseIpoPrice, priceLabel } from './ipoCalendar.js';

const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const list = (v) => (Array.isArray(v) ? v : []);

// Tranché dans la chaîne : aucun fuseau du navigateur.
const ISO = /^(\d{4})-(\d{2})-(\d{2})/;
const fullDay = (iso) => {
  const m = typeof iso === 'string' ? ISO.exec(iso) : null;
  return m ? `${m[3]}/${m[2]}/${m[1]}` : null;
};
const WEEKDAY = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', timeZone: 'UTC' });
const weekday = (iso) => {
  const m = typeof iso === 'string' ? ISO.exec(iso) : null;
  return m ? WEEKDAY.format(Date.UTC(+m[1], +m[2] - 1, +m[3])) : null;
};
const when = (n) => (n === null ? null : n === 0 ? L.TODAY : n === 1 ? L.TOMORROW : L.IN_DAYS(n));
const join = (parts) => parts.filter(Boolean).join(' · ') || null;

// Z1-17 : « 14.00-16.00 » posé tel que Finnhub l'écrit — point anglais, aucune
// devise. L'onglet Introductions lit la même fourchette par `parseIpoPrice` ;
// l'agenda fait de même, et dit comme lui que la devise n'est pas servie. Une
// fourchette illisible garde son texte brut plutôt que de s'effacer.
const ipoPrice = (price) => {
  if (!price) return null;
  const range = parseIpoPrice(price);
  return L.IPO_PRICE(range ? priceLabel(range) : String(price));
};

const DETAILS = {
  earnings: (e) =>
    e.status === 'estimated'
      ? L.ESTIMATED(list(e.candidate_dates).map(fullDay))
      : L.EARNINGS_STATUS[e.status] ?? null,
  ex_dividend: (e) => (list(e.details?.lines).length > 1 ? L.LINES(e.details.lines) : null),
  fomc_meeting: (e) => join([e.details?.days && L.MEETING(e.details.days), e.details?.projections && L.PROJECTIONS]),
  ipo: (e) =>
    join([
      e.details?.exchange,
      ipoPrice(e.details?.price),
      L.IPO_STATUS[e.details?.status] ?? e.details?.status,
    ]),
  split: (e) => {
    const d = e.details ?? {};
    return join([
      d.name,
      d.ratio_unavailable_reason || d.ratio === null ? L.RATIO_UNREADABLE : L.SHARES(d.old_shares, d.new_shares),
    ]);
  },
};
DETAILS.dividend_payment = DETAILS.ex_dividend;
DETAILS.reverse_split = DETAILS.split;
DETAILS.split_unreadable = DETAILS.split;

const event = (e, i) => {
  const owner = e.held ? L.HELD : e.watched ? L.WATCHED : null;
  return {
    key: `${i}|${e.family}|${e.kind}|${e.symbol ?? ''}`,
    family: e.family,
    familyLabel: L.SHORT[e.family] ?? e.family,
    kind: e.kind,
    label: e.label,
    symbol: e.symbol ?? null,
    owner,
    // Seuls les titres détenus ou suivis ont une fiche à ouvrir : un symbole
    // d'introduction n'est pas encore coté.
    link: owner && e.symbol ? `/actions/${encodeURIComponent(e.symbol)}` : null,
    detail: DETAILS[e.kind]?.(e) ?? null,
  };
};

function familyNotes(f, end) {
  if (!f.served) return [L.MUTE(L.REASON(f.unavailable_reason))];
  const notes = [];
  const covered = f.covered_until;
  const last = f.last_date;
  if (f.empty_reason === 'nothing_in_window') notes.push(L.EMPTY);
  if (f.covers_window === false && covered) notes.push(L.COVERS_UNTIL(fullDay(covered)));
  // Comparaison de chaînes ISO : une source peut s'arrêter avant la fin de la période.
  if (last && end && last < end) notes.push(L.NOTHING_AFTER(fullDay(last)));
  for (const code of list(f.partial)) notes.push(L.PARTIAL[code] ?? L.UNKNOWN_PARTIAL(code));
  if (list(f.silent_symbols).length) notes.push(L.SILENT(f.silent_symbols));
  if (num(f.rows_out_of_scope)) notes.push(L.OUT_OF_SCOPE(f.rows_out_of_scope));
  if (num(f.rows_undated)) notes.push(L.UNDATED(f.rows_undated));
  return notes;
}

export function agendaView(data, { isLoading = false, isError = false, family = null } = {}) {
  if (isLoading) return { state: 'pending' };
  if (isError) return { state: 'failed' };
  if (!Array.isArray(data?.entries) || !Array.isArray(data?.families)) return { state: 'malformed' };

  const days = [];
  data.entries.forEach((e, i) => {
    if (family && e.family !== family) return;
    if (days.at(-1)?.date !== e.date) {
      days.push({
        date: e.date,
        label: join([weekday(e.date), fullDay(e.date)]),
        when: when(num(e.days_until)),
        events: [],
      });
    }
    days.at(-1).events.push(event(e, i));
  });

  const end = data.window?.end ?? null;
  return {
    state: 'content',
    window: { start: fullDay(data.window?.start), end: fullDay(end), days: num(data.window?.days) },
    days,
    total: data.entries.length,
    families: data.families.map((f) => ({
      id: f.id,
      title: f.libelle ?? f.id,
      short: L.SHORT[f.id] ?? f.id,
      count: f.served ? data.entries.filter((e) => e.family === f.id).length : null,
      notes: familyNotes(f, end),
    })),
  };
}
