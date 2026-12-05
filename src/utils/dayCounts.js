// Comptes du jour des bandeaux Marchés (F80). Le compte seul : la part de lignes
// en hausse ne porte ni qualificatif ni seuil, aucun n'étant mesuré ni sourcé.

export function dayCounts(lines) {
  const counts = { total: lines.length, readable: 0, up: 0, down: 0, flat: 0, missing: 0 };
  for (const line of lines) {
    const change = line?.percent_change;
    if (!Number.isFinite(change)) {
      counts.missing += 1;
      continue;
    }
    counts.readable += 1;
    if (change > 0) counts.up += 1;
    else if (change < 0) counts.down += 1;
    else counts.flat += 1;
  }
  return counts;
}

const plural = (n, word) => `${n} ${word}${n > 1 ? 's' : ''}`;

export function dayCountsValue({ readable, up, down }) {
  if (readable === 0) return '—';
  return `${plural(up, 'hausse')} · ${plural(down, 'baisse')}`;
}

/** `flatWord` s'accorde avec ce qui est compté : « inchangé » ou « inchangée ». */
export function dayCountsFooter({ flat, missing }, scope, flatWord) {
  return `Sur ${scope} : ${plural(flat, flatWord)}, ${missing} sans variation`;
}
