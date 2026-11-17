/**
 * Bloc `listing` de `/profile` (back #337, R33-1) : place, fuseau et première
 * séance, lus dans `.info` quelle que soit la source de `data`. Logique pure,
 * aucun rendu.
 *
 * Le bloc est servi À CÔTÉ de `data` : `extractProfile` le recopie sous
 * `listing`. Trois issues, comme `secEntityView` :
 *
 *   absent   le payload ne porte pas la clé (serveur d'avant #337) : rien.
 *   refused  `listing: null` + raison servie, une phrase par raison ; une
 *            raison inconnue garde son code, jamais une phrase inventée.
 *   content  les trois champs tels que servis. La première séance est une
 *            date du calendrier DE LA PLACE (`first_trade_date_basis`) : elle
 *            s'écrit sans aucune conversion de fuseau (BHP.AX ouvre le
 *            1988-01-29 à Sydney, le 28 en UTC). Une date `null` dit sa raison
 *            servie, jamais un tiret nu ; le fuseau n'est jamais déduit du
 *            symbole, et `ipoDate` de FMP n'est jamais lu à sa place.
 */
import {
  BASIS_LABELS,
  FIRST_TRADE_REASONS,
  LISTING_REASONS,
  NOT_SERVED,
} from '../components/prices/listingLabels.js';

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

// `timeZone: 'UTC'` sur une date construite en UTC : le jour servi est écrit
// tel quel, jamais décalé par le fuseau du lecteur.
const LONG_DATE = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});

/** `AAAA-MM-JJ` → « 4 octobre 1989 » ; `null` si la forme diffère. */
export function sessionDateText(iso) {
  const m = typeof iso === 'string' ? ISO_DATE.exec(iso) : null;
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const date = new Date(Date.UTC(y, mo - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== mo - 1 || date.getUTCDate() !== d) return null;
  return LONG_DATE.format(date);
}

function textRow(key, value) {
  return value == null
    ? { key, text: NOT_SERVED, served: false, mono: false }
    : { key, text: value, served: true, mono: key === 'exchange_timezone' };
}

function firstTradeRow(block) {
  const iso = block.first_trade_date ?? null;
  if (iso === null) {
    const code = block.first_trade_date_unavailable_reason ?? null;
    return {
      key: 'first_trade_date',
      text: (code && FIRST_TRADE_REASONS[code]) ?? null,
      served: false,
      reasonCode: code,
      mono: false,
    };
  }
  const text = sessionDateText(iso);
  // Une forme inattendue s'écrit telle que servie : jamais une date devinée.
  return { key: 'first_trade_date', text: text ?? iso, served: true, title: iso, mono: text === null };
}

export function listingView(profile) {
  if (!profile) return null;
  if (!profile.listingServed) return { state: 'absent' };

  const block = profile.listing;
  if (!block) {
    const code = profile.listingUnavailableReason ?? null;
    return {
      state: 'refused',
      reasonCode: code,
      reasonText: (code && LISTING_REASONS[code]) ?? null,
      retryable: code === 'source_unavailable',
    };
  }

  const basis = block.first_trade_date_basis ?? null;
  return {
    state: 'content',
    rows: [
      textRow('exchange', block.exchange ?? null),
      textRow('exchange_timezone', block.exchange_timezone ?? null),
      firstTradeRow(block),
    ],
    basisCode: basis,
    basisText: (basis && BASIS_LABELS[basis]) ?? null,
    source: block.source ?? null,
  };
}
