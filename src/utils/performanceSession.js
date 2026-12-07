/**
 * À QUELLE SÉANCE S'ARRÊTE LA PERFORMANCE (F62, back D91-2,
 * `/portfolio/performance` v5) — des phrases sur les champs servis, AUCUN
 * calcul de date.
 *
 * Mesuré le 2026-12-05 : au 04/12, AIXA.DE et ISDW.L attendaient leur clôture
 * alors que leurs places avaient coté. Le back retire la séance de toute la
 * comparaison et fait reculer `as_of` ; sans cette ligne, le recul ne se
 * comprend pas. `null` n'est jamais « à jour ».
 */
import { formatDateShort } from './date.js';

const INDEX = 'l’indice';

function waiting(session) {
  const names = [...(session.lines_behind ?? []), ...(session.benchmark_behind ? [INDEX] : [])];
  const list = names.length > 0 ? ` de : ${names.join(', ')}` : '';
  return `la séance du ${formatDateShort(session.date)} attend la clôture${list}`;
}

function notChecked(check) {
  const names = (check.lines_not_checked ?? []).map((line) => line.ticker ?? INDEX);
  if (check.benchmark_not_checked) names.push(INDEX);
  const unique = [...new Set(names)];
  return unique.length > 0
    ? `Retard de clôture non vérifié pour : ${unique.join(', ')}.`
    : 'Retard de clôture non vérifié.';
}

/** Les lignes écrites sous les tuiles ; `[]` quand il n'y a rien à dire. */
export function performanceSessionLines(check) {
  // Serveur d'avant la forme v5 : rien, plutôt qu'un « non vérifié » permanent.
  if (!check || check.complete === true) return [];

  const lines = [];
  const excluded = check.sessions_excluded ?? [];
  if (excluded.length > 0) {
    const text = excluded.map(waiting).join(' ; ');
    lines.push(
      check.settled_session
        ? `Performance arrêtée au ${formatDateShort(check.settled_session)} : ${text}.`
        : `${text.charAt(0).toUpperCase()}${text.slice(1)}.`,
    );
  }
  const unchecked =
    (check.lines_not_checked ?? []).length > 0 || Boolean(check.benchmark_not_checked);
  if (unchecked || check.complete === null) lines.push(notChecked(check));
  return lines;
}
