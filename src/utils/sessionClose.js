/**
 * QUELLE LIGNE ATTEND SA CLÔTURE (F64, back D90-1 à D90-3, bloc
 * `session_check`) — des phrases sur les champs servis, AUCUN calcul de date.
 *
 * Mesuré le 2026-12-05 : `AIXA` et `AIXA.DE` au 03/12 sous un risque et un
 * stress datés du 04/12, sans que l'écran en dise rien. La phrase ne nomme pas
 * « la clôture du 04/12 » comme manquante : `session` est la séance de la clé,
 * et la place de la ligne a coté APRÈS sa dernière clôture, pas forcément ce
 * jour-là. `null` n'est jamais « à jour ».
 */
import { formatDateShort } from './date.js';

const REASONS = {
  no_series: 'aucune série lue',
  timezone_unavailable: 'fuseau de la place non servi',
  exchange_not_tabulated: 'place sans calendrier ici',
  outside_calendar_bounds: 'date hors du calendrier publié',
};

/** Tickers regroupés par `key`, dans l'ordre servi. */
function grouped(rows, key) {
  const groups = new Map();
  for (const row of rows) {
    groups.set(row[key], [...(groups.get(row[key]) ?? []), row.ticker]);
  }
  return [...groups];
}

/**
 * Les phrases à écrire ; `[]` quand il n'y a rien à dire, serveur d'avant le
 * bloc compris. `subject` : ce que la carte a lu à cette clôture.
 */
export function sessionCloseLines(check, subject = 'Calculé') {
  if (!check || check.complete === true) return [];

  const session = formatDateShort(check.session);
  const lines = grouped(check.lines_behind ?? [], 'last_close').map(
    ([close, tickers]) =>
      `${subject} avec la clôture du ${formatDateShort(close)} pour ${tickers.join(', ')} : ` +
      `sa place a coté depuis (séance de référence : ${session}), aucune clôture plus récente n’est publiée.`,
  );
  for (const [reason, tickers] of grouped(check.lines_not_checked ?? [], 'reason')) {
    lines.push(
      `Retard de clôture non vérifié pour : ${tickers.join(', ')} (${REASONS[reason] ?? reason}).`,
    );
  }
  if (lines.length === 0 && check.complete === null) lines.push('Retard de clôture non vérifié.');
  return lines;
}
