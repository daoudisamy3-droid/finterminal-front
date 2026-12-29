/**
 * `GET /api/v1/portfolio/close-check` (back 20-2, forme v1), corps PLAT : les
 * clôtures qui valorisent chaque ligne ouverte, confrontées à une seconde
 * source sur les dernières séances closes.
 *
 * Contrôle, jamais verdict. Rien n'est recalculé : les comptes, l'écart
 * maximal et les séances signalées sont ceux que le back sert. Trois règles :
 *
 * - une ligne `checked: false` n'a NI écart NI compte (« — ») : le back sert
 *   `max_abs_bps: null` et `compared: 0`, et un zéro se lirait « rien à
 *   signaler » là où rien n'a été regardé ;
 * - une ligne vérifiée sans séance signalée dit « aucune séance au-delà du
 *   seuil », jamais que les cours sont bons — laquelle des deux sources a
 *   raison ne se déduit pas de leur écart ;
 * - les cours n'ont pas de devise dans la réponse : ils s'écrivent nus.
 */
import { formatNumber } from './format.js';
import {
  EMPTY_PORTFOLIO,
  NOT_CHECKED,
  NOT_CHECKED_REASONS,
  SOURCE_NAMES,
} from '../components/portfolio/closeCheckLabels.js';

// « 2026-12-21 » → « 21/12/2026 », sans conversion de fuseau.
const day = (iso) =>
  typeof iso === 'string' && /^\d{4}-\d{2}-\d{2}/.test(iso)
    ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`
    : '—';

const isNum = (v) => typeof v === 'number' && Number.isFinite(v);

// En français, zéro prend le singulier : « 0 ligne recoupée ».
export const plural = (n, one, many) => `${n} ${n <= 1 ? one : many}`;

// Écart brut en points de base, signé sur la valeur ARRONDIE (comme
// `formatPercent`) : jamais « +0,00 ». Rapporté à la clôture de référence.
function signedBps(v) {
  if (!isNum(v)) return '—';
  const text = formatNumber(v, 2);
  const rounded = Math.round(v * 100) / 100;
  return `${rounded > 0 ? '+' : ''}${text} pb`;
}

// L'écart maximal, en valeur absolue. Mesuré en production le 29/12 : 0,00036
// à 0,00054 pb — écrit « 0,00 », il se lirait comme une égalité exacte.
function maxGapText(v) {
  if (!isNum(v)) return '—';
  if (v > 0 && v < 0.01) return 'moins de 0,01 pb';
  return `${formatNumber(v, 2)} pb`;
}

function rowOf(line, secondName) {
  const base = { ticker: line.ticker ?? '—', window: null };
  if (Array.isArray(line.window) && line.window.length === 2) {
    base.window = `du ${day(line.window[0])} au ${day(line.window[1])}`;
  }
  if (line.checked !== true) {
    return {
      ...base,
      checked: false,
      status: NOT_CHECKED,
      // Clé inconnue : rien, la ligne reste « Non vérifiée ».
      reason: NOT_CHECKED_REASONS[line.unavailable_reason] ?? null,
      compared: '—',
      maxGap: '—',
      flagged: '—',
      notes: [],
      disagreements: [],
    };
  }
  const disagreements = (Array.isArray(line.disagreements) ? line.disagreements : []).map((d) => ({
    ticker: line.ticker,
    session: day(d.session_date),
    reference: formatNumber(d.reference_close, 2),
    second: formatNumber(d.second_close, 2),
    gap: signedBps(d.ecart_bps),
  }));
  const notes = [];
  const list = (v) => (Array.isArray(v) ? v.map(day).join(', ') : '');
  if (Array.isArray(line.only_reference) && line.only_reference.length > 0) {
    notes.push(`Séances sans cours chez ${secondName} : ${list(line.only_reference)}`);
  }
  if (Array.isArray(line.only_second) && line.only_second.length > 0) {
    notes.push(`Séances sans cours de référence : ${list(line.only_second)}`);
  }
  if (Array.isArray(line.frozen_reference_sessions) && line.frozen_reference_sessions.length > 0) {
    notes.push(
      `Cours de référence inchangé alors que ${secondName} bouge : ${list(line.frozen_reference_sessions)}`
    );
  }
  return {
    ...base,
    checked: true,
    status: 'Recoupée',
    reason: null,
    compared: isNum(line.compared) && isNum(line.sessions) ? `${line.compared} sur ${line.sessions}` : '—',
    maxGap: maxGapText(line.max_abs_bps),
    flagged: String(disagreements.length),
    notes,
    disagreements,
  };
}

/**
 * La vue du bloc : `loading`, `failed`, `malformed`, `empty`, `ready`.
 * `query` : `{ isLoading, isError }` du hook.
 */
export function closeCheckView(body, { isLoading = false, isError = false } = {}) {
  if (isLoading) return { state: 'loading' };
  if (isError || body === null || body === undefined) return { state: 'failed' };
  if (typeof body !== 'object' || !Array.isArray(body.lines)) return { state: 'malformed' };
  if (body.lines.length === 0) return { state: 'empty', text: EMPTY_PORTFOLIO };

  // Un fournisseur inconnu garde « la seconde source » : jamais son code brut.
  const secondName = 'la seconde source';
  const rows = body.lines.map((line) => rowOf(line, secondName));
  const flagged = rows.flatMap((r) => r.disagreements);
  // Les comptes servis ; à défaut, ceux des lignes listées.
  const checkedCount = isNum(body.lines_checked) ? body.lines_checked : rows.filter((r) => r.checked).length;
  return {
    state: 'ready',
    asOf: day(body.as_of),
    referenceName: SOURCE_NAMES[body.reference_source] ?? null,
    secondSourceName: SOURCE_NAMES[body.second_source] ?? null,
    windowSessions: isNum(body.window_sessions) ? body.window_sessions : null,
    tolerance: isNum(body.tolerance_bps) ? formatNumber(body.tolerance_bps, 0) : null,
    tolerancePct: isNum(body.tolerance_bps) ? formatNumber(body.tolerance_bps / 100, 2) : null,
    lineCount: rows.length,
    checkedCount,
    flaggedCount: isNum(body.disagreements) ? body.disagreements : flagged.length,
    checkedSummary: `${plural(checkedCount, 'ligne recoupée', 'lignes recoupées')} sur ${rows.length}`,
    rows,
    flagged,
  };
}
