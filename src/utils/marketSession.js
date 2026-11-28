/**
 * Séance d'un cours et variation absente, pages Marchés (F28, back D59/D60).
 *
 * Le back sert `price_date` (date locale de la place) et, quand
 * `percent_change` est `null`, `change_unavailable_reason`. La date est
 * tranchée dans la chaîne servie, jamais convertie dans le fuseau du lecteur.
 */

const ISO_DAY = /^(\d{4})-(\d{2})-(\d{2})/;

const CHANGE_REASONS = {
  official_quote_unavailable: 'cotation officielle non servie par la source',
  previous_close_unavailable: 'clôture précédente non servie par la source',
};

const isNumber = (v) => typeof v === 'number' && Number.isFinite(v);

/** « Séance du 27/11 » ; sans date lisible, une phrase, jamais un jour deviné. */
export function sessionLabel(priceDate) {
  const m = typeof priceDate === 'string' ? ISO_DAY.exec(priceDate) : null;
  return m ? `Séance du ${m[3]}/${m[2]}` : 'Séance non datée';
}

/** La même date seule, pour une colonne intitulée « Séance ». */
export function sessionDay(priceDate) {
  const m = typeof priceDate === 'string' ? ISO_DAY.exec(priceDate) : null;
  return m ? `${m[3]}/${m[2]}` : 'non datée';
}

/**
 * Pourquoi la variation manque ; `null` quand elle est servie. Un code inconnu
 * reste écrit tel quel, une raison absente est dite absente.
 */
export function changeReason(entry) {
  if (!entry || isNumber(entry.percent_change)) return null;
  const code = entry.change_unavailable_reason;
  if (!code) return 'aucun motif servi';
  return CHANGE_REASONS[code] ?? code;
}

/**
 * Les variations absentes d'un bloc, regroupées par raison.
 * `items` : `[{ label, entry }]` ; une entrée sans cours n'est pas comptée.
 */
export function missingChanges(items) {
  const byReason = new Map();
  for (const { label, entry } of items ?? []) {
    if (!entry || !isNumber(entry.price)) continue;
    const reason = changeReason(entry);
    if (!reason) continue;
    if (!byReason.has(reason)) byReason.set(reason, []);
    if (!byReason.get(reason).includes(label)) byReason.get(reason).push(label);
  }
  return [...byReason].map(([reason, labels]) => ({ reason, labels }));
}
