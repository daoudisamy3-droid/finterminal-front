/**
 * Journal des propositions de l'équipe du fonds — `/fund/proposals`.
 *
 * Logique PURE, sans React : `npm run check:fund` la rejoue sur des payloads
 * sortis de la vraie route du back (`scripts/fixtures/fund_proposals_2026_11_16.json`).
 *
 * ## Ce que le journal est
 *
 * Une ligne par ACTE, du plus récent au plus ancien, dans l'ordre SERVI : une
 * ligne fictive s'ouvre (`BUY`) ou se solde (`EXIT`). Rien n'y est jamais modifié
 * ni supprimé. Solder ne réécrit pas la proposition d'origine : c'est un acte de
 * plus. L'horodatage est celui de l'horloge de la base, pas celui de l'équipe.
 *
 * ## Trois réponses distinctes, toutes en 200
 *
 * Même enveloppe que le livre (`readEnvelope` de `fundBook.js`) : base muette
 * (`source: "none"`), journal vide (`proposals: []`, l'état de la production au
 * 2026-11-16), des lignes.
 *
 * ## Une coupe se dit
 *
 * `window.truncated` et `rows_available` sont servis à côté de `rows_served` :
 * un journal coupé sans le dire ferait croire à une équipe moins active.
 */
import { formatNumber } from './format.js';
import { formatDateShort } from './date.js';
import {
  FUND_EMPTY,
  FUND_MALFORMED,
  FUND_READY,
  eur,
  readEnvelope,
} from './fundBook.js';
import { FUND_PROPOSAL_ACTIONS, FUND_REFUSAL_MOTIFS } from '../components/fund/fundLabels.js';

const isMissing = (v) => v === null || v === undefined || Number.isNaN(v);

/**
 * « 2026-11-13T22:00:00+00:00 » → « 13/11/2026 22:00 UTC ».
 *
 * Le jour et l'heure SERVIS, jamais convertis dans le fuseau du lecteur. Le
 * décalage n'est nommé que s'il est servi : `+00:00` ou `Z` → « UTC », un autre
 * décalage tel quel, aucun décalage → rien (SQLite rend une heure naïve, et
 * l'écrire « UTC » serait affirmer ce que la chaîne ne dit pas).
 */
export function servedStamp(raw) {
  if (typeof raw !== 'string') return '—';
  const m = raw.match(/^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})(?::\d{2}(?:\.\d+)?)?(Z|[+-]\d{2}:\d{2})?$/);
  if (!m) return '—';
  const [, day, time, offset] = m;
  let zone = '';
  if (offset === 'Z' || offset === '+00:00') zone = ' UTC';
  else if (offset) zone = ` ${offset}`;
  return `${formatDateShort(day)} ${time}${zone}`;
}

/** Une proposition, telle que l'écran la lit. Un acte inconnu n'a aucun libellé. */
export function proposalView(p) {
  return {
    key: p.id,
    stamp: servedStamp(p.recorded_at),
    symbol: p.symbol ?? '—',
    role: p.role ?? '—',
    actionKey: p.action ?? null,
    actionLabel: FUND_PROPOSAL_ACTIONS[p.action] ?? null,
    // Échelle bornée 1 à 5 servie par le back : un signal de classement, pas un avis.
    conviction: isMissing(p.conviction) ? '—' : `${formatNumber(p.conviction, 0)} / 5`,
    horizon: isMissing(p.horizon_days) ? '—' : `${formatNumber(p.horizon_days, 0)} j`,
    notional: eur(p.notional_eur),
    thesis: p.thesis ?? null,
    notes: p.notes ?? null,
  };
}

/** « 5 propositions » / « 2 servies sur 5 ». La coupe se dit avec les deux comptes servis. */
export function windowText(w) {
  if (!w) return null;
  const n = w.rows_served;
  const s = n > 1 ? 's' : '';
  if (w.truncated) {
    return `${formatNumber(n, 0)} proposition${s} affichée${s} sur ${formatNumber(w.rows_available, 0)} : les plus anciennes ne sont pas affichées.`;
  }
  return `${formatNumber(n, 0)} proposition${s}, de la plus récente à la plus ancienne.`;
}

/**
 * Comment une proposition entre au journal, lu dans `write_path` et non écrit
 * en dur : le jour où le back changerait de chemin, la phrase changerait seule.
 * Rien n'est affirmé sur un champ absent.
 */
export function writePathText(wp) {
  if (!wp) return null;
  const parts = [];
  if (wp.mcp_write_tool === null && wp.http_write_route === null) {
    parts.push('Aucune route ni aucun outil ne permet d’écrire dans ce journal depuis l’extérieur.');
  }
  if (wp.timestamp_source === 'database_server_clock') {
    parts.push('L’heure est prise par l’horloge de la base, pas par l’équipe.');
  }
  if (wp.append_only === true) {
    parts.push('Une ligne inscrite n’est jamais modifiée ni supprimée.');
  }
  return parts.length ? parts.join(' ') : null;
}

/** Un refus. Un motif inconnu garde son code ; la preuve est la chaîne servie. */
export function refusalRowView(r) {
  return {
    key: r.id,
    stamp: servedStamp(r.refused_at),
    symbol: r.symbol ?? '—',
    role: r.role ?? '—',
    notional: eur(r.notional_eur),
    motifs: (Array.isArray(r.motifs) ? r.motifs : []).map((m) => FUND_REFUSAL_MOTIFS[m] ?? m),
    // Une preuve par motif, jointes par « | » à l'écriture.
    details: typeof r.detail === 'string' ? r.detail.split(' | ') : [],
  };
}

export function refusalsWindowText(block) {
  const n = block.rows_served;
  if (block.truncated === true) {
    return `${formatNumber(n, 0)} refus affichés sur ${formatNumber(block.rows_available, 0)} : les plus anciens ne sont pas affichés.`;
  }
  return `${formatNumber(n, 0)} refus, du plus récent au plus ancien.`;
}

/**
 * Les achats refusés, portés par le MÊME payload que le journal (`refusals`).
 *
 * `null` = rien à l'écran : l'enveloppe n'est pas lisible (le journal au-dessus
 * le dit déjà) ou le serveur est d'avant R90 et ne sert pas le bloc, ce qui
 * n'est pas « aucun refus ».
 */
export function refusalsView(payload, { isLoading = false, isError = false } = {}) {
  if (readEnvelope(payload, 'fund_journal', { isLoading, isError })) return null;
  const block = payload.data.refusals;
  if (block === undefined) return null;
  if (!Array.isArray(block?.rows)) return { state: FUND_MALFORMED };
  if (block.rows.length === 0) return { state: FUND_EMPTY };
  return {
    state: FUND_READY,
    rows: block.rows.map(refusalRowView),
    window: refusalsWindowText(block),
    truncated: block.truncated === true,
  };
}

export function proposalsView(payload, { isLoading = false, isError = false } = {}) {
  const refusal = readEnvelope(payload, 'fund_journal', { isLoading, isError });
  if (refusal) return refusal;
  const data = payload.data;
  if (!Array.isArray(data.proposals) || !data.window) return { state: FUND_MALFORMED };
  const base = {
    writePath: writePathText(data.write_path),
    filter: {
      role: data.window.role ?? null,
      symbol: data.window.symbol ?? null,
    },
  };
  if (data.proposals.length === 0) return { ...base, state: FUND_EMPTY };
  return {
    ...base,
    state: FUND_READY,
    // L'ordre SERVI (du plus récent au plus ancien), jamais retrié.
    rows: data.proposals.map(proposalView),
    window: windowText(data.window),
    truncated: data.window.truncated === true,
  };
}
