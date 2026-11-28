/**
 * Splits et regroupements à venir, toutes places (R57-2).
 *
 * Entrée : `GET /api/v1/markets/splits-calendar?days=7..31` (back `#369`,
 * enveloppe `{source, data}`, toujours 200 sauf `days` hors bornes). Source :
 * le calendrier INTERNE de Yahoo, non documenté et non officiel — le corps le
 * dit (`source_status`, `source_note`) et sert, avec les lignes, la réserve du
 * témoin (`witness_caveat`) ; l'écran rend ces phrases telles que servies.
 *
 * Règles :
 *  - la source non officielle et la réserve passent AVANT le tableau ;
 *  - l'ordre est celui servi (date de paiement croissante), jamais retrié ;
 *  - le sens est SERVI (`split` / `reverse_split`) : 174 lignes sur 266 sont des
 *    regroupements, le mot « split » seul les confondrait ; rien n'est déduit
 *    du rapport ici ;
 *  - un rapport `null` porte sa raison servie (`zero_value`, `one_for_one`,
 *    `not_a_number`) et n'est jamais un « 1 pour 1 » ni un zéro affiché ;
 *  - la date est la date « Payable On » de Yahoo, pas la date d'annonce : la
 *    phrase servie (`date_meaning`) est rendue telle quelle ;
 *  - la place est le suffixe de cotation servi (`US` sans suffixe), jamais
 *    traduit ni déduit ;
 *  - une réponse sans ligne n'est JAMAIS « aucun split » : le back ne la sert pas
 *    (il rend `yahoo_empty_response`), donc une liste vide dans un 200 est un
 *    corps illisible ;
 *  - `complete: false` (lignes lues ≠ lignes déclarées) et `duplicates_dropped`
 *    sont dits ; `0` est une mesure, `null` une absence : `??` partout.
 */

import { dayText, readAtText } from './alsoViewed.js';
import { formatNumber } from './format.js';

/** Les deux fenêtres proposées ; le back accepte 7 à 31. */
export const SPLIT_WINDOWS = [
  { days: 31, label: '31 jours' },
  { days: 7, label: '7 jours' },
];

const UNAVAILABLE_REASONS = {
  client_missing: 'le service de lecture des splits n’est pas configuré sur le serveur',
  yahoo_unreachable: 'Yahoo n’a pas répondu',
  yahoo_crumb_refused: 'Yahoo a refusé l’accès au calendrier',
  yahoo_http_error: 'Yahoo a répondu par une erreur',
  yahoo_shape_changed: 'Yahoo a changé la forme de sa réponse : le calendrier n’est plus lisible tel quel',
  yahoo_empty_response: 'Yahoo a rendu une réponse sans aucune ligne, ce qui n’est pas une absence de splits',
};

const RATIO_REASONS = {
  zero_value: 'une des deux quantités servies vaut 0 : pas un vrai rapport',
  one_for_one: 'rapport servi 1 pour 1 : ce n’est pas un fractionnement',
  not_a_number: 'quantités non numériques servies',
};

const DIRECTION_LABELS = {
  split: 'Division',
  reverse_split: 'Regroupement',
};

function isNumber(v) {
  return typeof v === 'number' && Number.isFinite(v);
}

/** Raison servie → phrase ; une raison inconnue garde son code. */
export function splitsReasonLabel(reason) {
  if (typeof reason !== 'string' || reason === '') return null;
  return UNAVAILABLE_REASONS[reason] ?? reason;
}

/** Raison de rapport nul → phrase ; une raison inconnue garde son code. */
export function ratioReasonLabel(reason) {
  if (typeof reason !== 'string' || reason === '') return null;
  return RATIO_REASONS[reason] ?? reason;
}

/** Sens servi → mot ; un sens inconnu garde son code, `null` n'est rien. */
export function directionLabel(direction) {
  if (typeof direction !== 'string' || direction === '') return null;
  return DIRECTION_LABELS[direction] ?? direction;
}

/**
 * « 1 → 4 » : quantités SERVIES, de l'ancienne action à la nouvelle. Aucune
 * quantité n'est calculée ni arrondie ; une absente s'écrit « — ».
 */
export function exchangeText(oldShares, newShares) {
  const a = isNumber(oldShares) ? formatNumber(oldShares, Number.isInteger(oldShares) ? 0 : 2) : '—';
  const b = isNumber(newShares) ? formatNumber(newShares, Number.isInteger(newShares) ? 0 : 2) : '—';
  return `${a} → ${b}`;
}

/**
 * Rapport au format français, en chiffres SIGNIFICATIFS : le back en sert sept,
 * et deux décimales écriraient « 0,00 » pour 1 pour 2 975 211 (`3676.T`,
 * 3,361106e-07). `Intl` écrit toujours en notation décimale.
 */
export function ratioText(ratio) {
  if (!isNumber(ratio)) return null;
  return new Intl.NumberFormat('fr-FR', { maximumSignificantDigits: 7 }).format(ratio);
}

function rowView(s) {
  const ratio = isNumber(s.ratio) ? s.ratio : null;
  return {
    symbol: typeof s.symbol === 'string' ? s.symbol : null,
    name: typeof s.name === 'string' ? s.name : null,
    place: typeof s.place === 'string' ? s.place : null,
    payableOn: typeof s.payable_on === 'string' ? s.payable_on : null,
    payableOnText: dayText(s.payable_on),
    oldShares: isNumber(s.old_shares) ? s.old_shares : null,
    newShares: isNumber(s.new_shares) ? s.new_shares : null,
    exchange: exchangeText(s.old_shares, s.new_shares),
    ratio,
    ratioText: ratioText(ratio),
    direction: typeof s.direction === 'string' ? s.direction : null,
    directionLabel: directionLabel(s.direction),
    // Un rapport lisible ne porte pas de raison ; un rapport nul porte la sienne.
    ratioReasonCode: ratio === null && typeof s.ratio_unavailable_reason === 'string' ? s.ratio_unavailable_reason : null,
    ratioReason: ratio === null ? ratioReasonLabel(s.ratio_unavailable_reason) : null,
  };
}

function countsView(c) {
  if (!c || typeof c !== 'object') return null;
  return {
    splits: isNumber(c.splits) ? c.splits : null,
    reverseSplits: isNumber(c.reverse_splits) ? c.reverse_splits : null,
    ratioUnavailable: isNumber(c.ratio_unavailable) ? c.ratio_unavailable : null,
    places: isNumber(c.places) ? c.places : null,
  };
}

/**
 * La vue. États : `pending`, `failed` (requête en erreur, corps illisible ou
 * liste vide dans un 200), `none` (200 sans données : Yahoo muet, forme changée
 * ou service absent), `ready`.
 */
export function splitsView(body, { isLoading = false, isError = false } = {}) {
  if (isLoading) return { state: 'pending' };
  if (isError || !body || typeof body !== 'object') return { state: 'failed' };
  if (body.data === null || body.data === undefined) {
    return {
      state: 'none',
      reason: splitsReasonLabel(body.unavailable_reason),
      reasonCode: typeof body.unavailable_reason === 'string' ? body.unavailable_reason : null,
    };
  }
  const data = body.data;
  if (typeof data !== 'object' || !Array.isArray(data.splits) || data.splits.length === 0) {
    return { state: 'failed' };
  }
  const w = data.window && typeof data.window === 'object' ? data.window : null;
  return {
    state: 'ready',
    rows: data.splits.map(rowView),
    from: w && typeof w.from === 'string' ? w.from : null,
    to: w && typeof w.to === 'string' ? w.to : null,
    fromText: w ? dayText(w.from) : null,
    toText: w ? dayText(w.to) : null,
    days: w && isNumber(w.days) ? w.days : null,
    readAtText: readAtText(data.read_at),
    sourceStatus: typeof data.source_status === 'string' ? data.source_status : null,
    sourceNote: typeof data.source_note === 'string' ? data.source_note : null,
    witnessCaveat: typeof data.witness_caveat === 'string' ? data.witness_caveat : null,
    dateMeaning: typeof data.date_meaning === 'string' ? data.date_meaning : null,
    rowsDeclared: isNumber(data.rows_declared) ? data.rows_declared : null,
    rowsRead: isNumber(data.rows_read) ? data.rows_read : null,
    // `complete` est servi : `true`, `false` ou absent (jamais lu comme « complet »).
    complete: typeof data.complete === 'boolean' ? data.complete : null,
    duplicatesDropped: isNumber(data.duplicates_dropped) ? data.duplicates_dropped : null,
    counts: countsView(data.counts),
  };
}

/** « 266 lignes lues sur 266 déclarées par Yahoo » ; une déclaration absente se dit. */
export function readLine(view) {
  const read = view.rowsRead ?? view.rows.length;
  const lignes = `${formatNumber(read, 0)} ligne${read > 1 ? 's' : ''} lue${read > 1 ? 's' : ''}`;
  if (view.rowsDeclared === null) return `${lignes} · nombre de lignes déclaré par Yahoo non servi`;
  return `${lignes} sur ${formatNumber(view.rowsDeclared, 0)} déclarée${view.rowsDeclared > 1 ? 's' : ''} par Yahoo`;
}

/** Phrase d'incomplétude, ou `null` : seul `complete: false` en porte une. */
export function incompleteLine(view) {
  if (view.complete !== false) return null;
  return 'La lecture est incomplète : Yahoo a déclaré plus de lignes que celles lues, la liste ci-dessous peut en manquer.';
}

/** Décompte par sens, tel que servi ; un compte absent n'est pas un zéro. */
export function countsLine(counts) {
  if (!counts) return null;
  const parts = [];
  if (counts.splits !== null) parts.push(`${formatNumber(counts.splits, 0)} division${counts.splits > 1 ? 's' : ''}`);
  if (counts.reverseSplits !== null) {
    parts.push(`${formatNumber(counts.reverseSplits, 0)} regroupement${counts.reverseSplits > 1 ? 's' : ''}`);
  }
  if (counts.ratioUnavailable !== null) {
    parts.push(`${formatNumber(counts.ratioUnavailable, 0)} sans rapport lisible`);
  }
  if (counts.places !== null) parts.push(`${formatNumber(counts.places, 0)} places`);
  return parts.length === 0 ? null : parts.join(' · ');
}
