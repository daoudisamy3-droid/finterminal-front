/**
 * Listes d'exclusion publiées — `/exclusions/check`, `/exclusions/sources`,
 * `/exclusions`.
 *
 * Logique PURE, sans React : `npm run check:exclusions` la rejoue sur des
 * payloads sortis des vraies routes du back (`scripts/fixtures/`) et sur les
 * réponses de production lues par le MCP.
 *
 * ## Ce qu'est une exclusion, et ce qu'elle n'est pas
 *
 * L'appartenance LITTÉRALE d'un nom à une liste publiée par un tiers, servie
 * avec le motif écrit par la source, la date de la liste et l'URL de la pièce.
 * Aucun avis du terminal, aucun statut de conformité religieuse. L'écran ne
 * colore rien, ne classe rien, et ne traduit aucun motif.
 *
 * ## « Sur aucune liste » ne se lit jamais seul
 *
 * Le back sert `excluded: false` À CÔTÉ de `coverage` : un « non » adossé à six
 * sources sur sept n'est pas le « non » des sept. L'écran dit combien de listes
 * ont été lues pour CHAQUE réponse négative, et nomme celles qui manquent.
 * Mesuré sur la base d'exemple : `un_sc` jamais ingérée → `verdict_is_complete:
 * false`, et la phrase le dit avant les titres.
 *
 * ## Quatre réponses distinctes, toutes en 200
 *
 * `source: "none"` + `store_unreachable` (base fermée — PAS une absence
 * d'exclusion), `no_rows` (aucune liste ingérée), `unknown_source` (filtre sur
 * une source sans liste), `no_symbol` (rien à vérifier). Aucune ne se confond
 * avec une liste vide ni avec un « non ».
 */
import { formatNumber } from './format.js';
import { formatDateShort } from './date.js';
import {
  EXCLUSION_SOURCES,
  MATCH_METHODS,
  REFUSED_SOURCES,
  REVERIFICATION_NOT_SAID,
  SOURCE_NEVER_READ,
  SOURCE_OUTCOMES,
} from '../components/exclusions/exclusionLabels.js';

export const EXCL_PENDING = 'pending';
export const EXCL_FAILED = 'failed';
export const EXCL_UNREACHABLE = 'unreachable';
export const EXCL_MALFORMED = 'malformed';
export const EXCL_READY = 'ready';
/** Aucune saisie : rien n'est demandé, donc rien n'est affiché comme une réponse. */
export const EXCL_IDLE = 'idle';

/**
 * Le back coupe EN SILENCE au-delà de 50 symboles (`MAX_SYMBOLS` de
 * `app/routes/exclusions.py`, non servi dans le payload) : la coupe se fait
 * donc ici, où elle peut être DITE.
 */
export const MAX_SYMBOLS = 50;

const isMissing = (v) => v === null || v === undefined;
const int = (n) => (isMissing(n) ? '—' : formatNumber(n, 0));
const day = (iso) => (typeof iso === 'string' && iso.length >= 10 ? formatDateShort(iso.slice(0, 10)) : '—');

/** Le nom court d'une source servie par sa seule clé ; clé inconnue → null. */
export function sourceName(key) {
  return EXCLUSION_SOURCES[key] ?? null;
}

/**
 * « rio, eog  RIO » → `{ symbols: ['RIO', 'EOG'], dropped: 0 }`.
 * Même normalisation que la route (majuscules, blancs retirés), plus le
 * dédoublonnage, et la coupe à 50 comptée.
 */
export function parseSymbols(input) {
  const seen = [];
  for (const raw of String(input ?? '').split(/[\s,;]+/)) {
    const s = raw.trim().toUpperCase();
    if (s && !seen.includes(s)) seen.push(s);
  }
  return { symbols: seen.slice(0, MAX_SYMBOLS), dropped: Math.max(0, seen.length - MAX_SYMBOLS) };
}

/** L'enveloppe commune des trois routes. */
export function readEnvelope(payload, { isLoading, isError } = {}) {
  if (isLoading) return { state: EXCL_PENDING };
  if (isError) return { state: EXCL_FAILED };
  if (!payload || typeof payload !== 'object') return { state: EXCL_MALFORMED };
  if (payload.source === 'none') {
    return { state: EXCL_UNREACHABLE, reason: payload.data?.unavailable_reason ?? null };
  }
  if (payload.source !== 'database' || !payload.data || typeof payload.data !== 'object') {
    return { state: EXCL_MALFORMED };
  }
  return null;
}

/** Une ligne de liste qui atteint un symbole, telle que l'écran la lit. */
export function membershipView(m) {
  return {
    key: `${m.source}|${m.company_name}`,
    source: sourceName(m.source),
    companyName: m.company_name ?? '—',
    // Le motif PUBLIÉ, mot pour mot.
    reason: m.reason ?? null,
    method: MATCH_METHODS[m.match_method] ?? null,
    // « éventail 17 » : le nom résout 17 symboles, servi pour que le lien se conteste.
    notes: m.match_notes ?? null,
    validatedOn: m.match_validated_at ? day(m.match_validated_at) : null,
    listDate: day(m.list_date),
    snapshotDate: day(m.snapshot_date),
    isin: m.isin ?? null,
    evidenceUrl: typeof m.evidence_url === 'string' && /^https?:\/\//.test(m.evidence_url) ? m.evidence_url : null,
  };
}

/**
 * Lue ne veut pas dire relue (F74, back D101) : la dernière liste d'une source
 * muette reste servie. Une phrase par source SERVIE ; liste vide ou champ absent
 * (serveur d'avant D101) → rien ; `null` ou forme illisible → non dit, jamais
 * « toutes relues ».
 */
function notReverifiedLines(coverage) {
  const list = coverage.sources_not_reverified;
  if (list === undefined) return [];
  if (!Array.isArray(list)) return [REVERIFICATION_NOT_SAID];
  return list.map((s) => {
    const name = sourceName(s.source) ?? 'source non répertoriée par l’écran';
    const when = isMissing(s.checked_on)
      ? 'date de dernière vérification inconnue'
      : `dernière vérification le ${day(s.checked_on)}${isMissing(s.age_days) ? '' : ` (il y a ${int(s.age_days)} j)`}`;
    return `${name} : ${when}. Sa dernière liste lue reste celle utilisée.`;
  });
}

/**
 * Combien de LISTES, pas combien d'entrées (F171, Z1-10). Le back sert une
 * entrée `memberships` par couple (source, nom rapproché) : deux entités d'un
 * même émetteur sur la liste GPFG font deux entrées pour une seule liste. Le
 * nombre de listes est `sources_hit`, servi à côté et dédoublonné par le back ;
 * sans lui (forme illisible), les sources distinctes des entrées. Le nombre
 * d'entrées n'est dit que s'il diffère.
 */
function listsHitText(symbolRow, entries) {
  const lists = Array.isArray(symbolRow.sources_hit)
    ? symbolRow.sources_hit.length
    : new Set((symbolRow.memberships ?? []).map((m) => m?.source)).size;
  const base = `sur ${int(lists)} liste(s) publiée(s)`;
  return entries > lists ? `${base} — ${int(entries)} entrées` : base;
}

/** `/exclusions/check` : une réponse par titre, et ce que vaut chaque « non ». */
export function checkView(payload, query = {}) {
  if (query.idle) return { state: EXCL_IDLE };
  const env = readEnvelope(payload, query);
  if (env) return env;
  const d = payload.data;
  const cov = d.coverage;
  if (!Array.isArray(d.symbols) || !cov || !Array.isArray(cov.sources_checked) || !Array.isArray(cov.sources_missing)) {
    return { state: EXCL_MALFORMED };
  }
  const checked = cov.sources_checked.length;
  const total = cov.sources_total ?? null;
  const missingNames = cov.sources_missing.map((k) => sourceName(k) ?? 'source non répertoriée par l’écran');
  const complete = cov.verdict_is_complete === true;
  const coverage = complete
    ? `Les ${int(total)} listes suivies ont été lues.`
    : `Réponse incomplète : ${int(checked)} liste(s) lue(s) sur ${int(total)}. Manque : ${missingNames.join(', ')}. Pour ces listes-là, rien n’a été vérifié.`;
  const rows = d.symbols.map((s) => {
    const memberships = Array.isArray(s.memberships) ? s.memberships.map(membershipView) : [];
    let status;
    if (s.excluded === true) status = listsHitText(s, memberships.length);
    // Aucune liste lue : ce n'est pas un « non », rien n'a été regardé.
    else if (s.excluded === false && checked === 0) status = 'aucune liste lue : rien n’a été vérifié';
    else if (s.excluded === false)
      status = complete
        ? `sur aucune des ${int(checked)} listes lues`
        : `sur aucune des ${int(checked)} listes lues — ${missingNames.length} non lue(s)`;
    else status = null;
    return { symbol: s.symbol, excluded: s.excluded ?? null, status, memberships };
  });
  return {
    state: EXCL_READY,
    asOf: day(d.as_of),
    complete,
    coverage,
    notReverified: notReverifiedLines(cov),
    rows,
    definition: d.convention?.what_an_exclusion_is ?? null,
    outOfScope: d.convention?.halal_verdict ?? null,
    caveats: Array.isArray(d.caveats) ? d.caveats : [],
  };
}

/** L'âge d'une liste, sur la date que la SOURCE publie — jamais sur notre lecture. */
function listAge(s) {
  if (isMissing(s.list_date)) return null;
  return isMissing(s.list_age_days) ? day(s.list_date) : `${day(s.list_date)} (il y a ${int(s.list_age_days)} j)`;
}

/** `/exclusions/sources` : ce que vaut chaque liste, et celles qui ont été écartées. */
export function sourcesView(payload, query = {}) {
  const env = readEnvelope(payload, query);
  if (env) return env;
  const d = payload.data;
  if (!Array.isArray(d.sources)) return { state: EXCL_MALFORMED };
  const sources = d.sources.map((s) => {
    const neverRead = isMissing(s.snapshot_date) && isMissing(s.last_outcome);
    return {
      key: s.source,
      // Le libellé complet est SERVI ; à défaut, le nom court de la table.
      label: s.label ?? sourceName(s.source),
      kind: s.kind ?? null,
      url: typeof s.url === 'string' && /^https?:\/\//.test(s.url) ? s.url : null,
      listDate: listAge(s) ?? '—',
      // Le drapeau servi, dit tel quel : la date de liste ne vient pas toujours du fichier.
      datesItsFile: s.dates_its_file === true ? 'oui' : s.dates_its_file === false ? 'non' : '—',
      snapshotDate: day(s.snapshot_date),
      // Le jour du dernier téléchargement : `snapshot_date` ne bouge que si la liste change.
      checkedOn: day(s.checked_on),
      rows: int(s.rows),
      outcome: neverRead ? SOURCE_NEVER_READ : SOURCE_OUTCOMES[s.last_outcome] ?? null,
      neverRead,
      error: s.last_error ?? null,
      licence: s.licence ?? null,
      note: s.note ?? null,
    };
  });
  const refused = Array.isArray(d.refused)
    ? d.refused.map((r) => ({ key: r.source, label: REFUSED_SOURCES[r.source] ?? 'source écartée', reason: r.reason ?? null }))
    : [];
  return {
    state: EXCL_READY,
    sources,
    refused,
    readCount: sources.filter((s) => !s.neverRead).length,
    twoDates: d.convention?.two_date_regimes ?? null,
  };
}

/** Une entrée de liste. */
export function entryView(e) {
  return {
    key: e.id ?? `${e.source}|${e.company_name}`,
    companyName: e.company_name ?? '—',
    source: sourceName(e.source),
    reason: e.reason ?? null,
    listDate: day(e.list_date),
    snapshotDate: day(e.snapshot_date),
    ids: [e.isin && `ISIN ${e.isin}`, e.ticker && `symbole ${e.ticker}`, e.lei && `LEI ${e.lei}`, e.country && `pays ${e.country}`]
      .filter(Boolean)
      .join(' · ') || null,
    evidenceUrl: typeof e.evidence_url === 'string' && /^https?:\/\//.test(e.evidence_url) ? e.evidence_url : null,
  };
}

/** `/exclusions` : les entrées dans l'ordre SERVI (par nom), et ce que la fenêtre cache. */
export function entriesView(payload, query = {}, filters = {}) {
  const env = readEnvelope(payload, query);
  if (env) return env;
  const d = payload.data;
  if (!Array.isArray(d.entries) || !d.window) return { state: EXCL_MALFORMED };
  const w = d.window;
  const served = w.rows_served ?? d.entries.length;
  const available = w.rows_available ?? null;
  const truncated = w.truncated === true;
  let window;
  if (served === 0) {
    window = filters.q
      ? `Aucun nom publié ne contient « ${filters.q} »${filters.source ? ` dans ${sourceName(filters.source) ?? 'cette source'}` : ''}.`
      : 'Aucune entrée.';
  } else if (truncated) {
    window = `${int(served)} entrées affichées sur ${int(available)} : la liste est coupée. Cherche un nom ou choisis une source pour voir le reste.`;
  } else {
    window = `${int(served)} entrée(s), toutes affichées.`;
  }
  return { state: EXCL_READY, rows: d.entries.map(entryView), truncated, window };
}
