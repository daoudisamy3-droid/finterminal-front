/**
 * DE QUEL JOUR DATE LE COURS DE L'INDICE (F61, back D91-1, `/portfolio/benchmark`
 * v4) — des phrases construites sur les champs servis, AUCUN calcul de date.
 *
 * Mesuré le 2026-12-05 : sur les cinq points reportés d'ISDW.L, quatre étaient
 * des fériés de Londres et un une clôture pas encore publiée. `carried_forward`
 * ne les distingue pas ; `session_check.close_behind` le fait, au calendrier
 * publié de la place. `null` n'est jamais « à jour ».
 */
import { formatDateShort } from './date';

/** Seule la place configurée est nommée ; une autre reste « la place de cotation ». */
const PLACES = { XLON: 'Londres' };

/** L'heure TRANCHÉE dans l'ISO servi, et seulement si l'ISO dit qu'elle est UTC. */
function utcTime(iso) {
  const match = /T(\d{2}:\d{2})(?::\d{2}(?:\.\d+)?)?(?:Z|\+00:00)$/.exec(iso ?? '');
  return match ? `${match[1]} UTC` : null;
}

/** La ligne écrite sous la comparaison, ou `null` quand il n'y a rien à dater. */
export function benchmarkPriceLine(view) {
  const check = view?.sessionCheck;
  // Serveur d'avant la forme v4 : rien, plutôt qu'un « non vérifié » permanent.
  if (!check) return null;

  const { lastPriceDate, lastPriceSource, lastPricePricedAt, finalValueEur } = view.benchmark;
  if (!lastPriceDate) {
    return finalValueEur === null ? null : 'Date du cours de l’indice non vérifiée.';
  }

  const base = `Cours de l’indice du ${formatDateShort(lastPriceDate)}`;
  if (lastPriceSource === 'official_quote') {
    const time = utcTime(lastPricePricedAt);
    return `${base} : cotation officielle${time ? ` de ${time}` : ''}, la clôture n’est pas encore publiée.`;
  }
  // F111 (back D150, v6) : cotation prise avant la cloche, jamais une clôture.
  if (lastPriceSource === 'session_quote') {
    const time = utcTime(lastPricePricedAt);
    return `${base} : ${time ? `pris à ${time}, ` : ''}séance pas encore close.`;
  }
  if (check.closeBehind === true) {
    const place = PLACES[check.exchangeCalendar] ?? 'la place de cotation';
    return `${base} : ${place} n’a pas encore publié la clôture du ${formatDateShort(check.session)}.`;
  }
  if (check.closeBehind === null) return `${base} : retard de clôture non vérifié.`;
  return `${base}.`;
}

/**
 * La phrase des reports sous la courbe. Un retard de clôture compte dans le même
 * total que les fériés : l'écran ne met alors plus tout sur le calendrier.
 */
export function carriedBenchmarkSentence(view) {
  const count = view?.carriedForwardPoints ?? 0;
  if (!(count > 0)) return null;
  const late =
    view.sessionCheck?.closeBehind === true
      ? `, ou n’a pas encore publié la clôture du ${formatDateShort(view.sessionCheck.session)}`
      : '';
  return `${count} séance${count > 1 ? 's' : ''} du benchmark dans le même cas — la place de cotation de ${view.symbol ?? 'l’ETF'} n’ouvre pas les mêmes jours que celles du portefeuille${late}.`;
}
