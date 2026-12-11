/**
 * Sur quoi reposent le plus haut et le plus bas sur un an (F100, back D133).
 *
 * Deux bases portaient le même libellé : la liste suivie et les marchés servent
 * les extrêmes des CLÔTURES, la cotation et la fiche ceux touchés EN SÉANCE
 * (2,3 % d'écart médian sur 11 titres, ARDX 7,99 contre 8,40, le 2026-12-07).
 * La base est LUE dans `high_low_52w_basis` ; `null` garde sa raison ; les deux
 * absentes (serveur d'avant D133) ne donnent rien.
 */

const BASES = {
  close: { line: 'ceux des clôtures, pas des cours touchés en séance', note: 'en clôture, pas en séance' },
  intraday: { line: 'touchés en séance, pas en clôture', note: 'touché en séance, pas en clôture' },
};

// `build_enriched_quote` compte le cours du moment parmi les clôtures, sauf
// quand `last_row.is_price` vaut `false` (devises, le soir : back D116, F105).
const MARKET_CLOSE = 'ceux des clôtures (cours du moment compris), pas des cours touchés en séance';

const REASONS = {
  basis_not_measured_for_source: 'pas mesuré pour cette source',
  not_served_by_source: 'plus haut et plus bas non servis par la source',
  fx_daily_bar_near_open: 'les lignes lues portent un cours proche de l’ouverture, pas une clôture',
  futures_contract_unavailable: 'la source ne dit pas de façon fiable quel contrat à terme elle cote',
};

function textOf(basis, reason, field) {
  if (basis) return BASES[basis]?.[field] ?? `base servie « ${basis} »`;
  return reason ? `clôtures ou séance, non établi (${REASONS[reason] ?? reason})` : null;
}

/** La phrase d'un écran à une seule base, ou `null` quand rien n'est servi. */
export function yearRangeLine(basis, reason) {
  const text = textOf(basis, reason, 'line');
  return text && `Plus haut et plus bas sur 52 semaines : ${text}.`;
}

/** La note courte sous UN des deux chiffres (fiche synthèse). */
export function yearRangeNote(basis, reason) {
  return textOf(basis, reason, 'note');
}

/**
 * Les bases d'un bloc de marchés, servies par ligne : `[{ text, labels, all }]`.
 * `all` = la base vaut pour tout le bloc ; sinon les lignes sont nommées.
 */
export function yearRangeGroups(items) {
  const list = items ?? [];
  const byText = new Map();
  for (const { label, entry } of list) {
    const basis = entry?.high_low_52w_basis;
    const text =
      basis === 'close' && entry.last_row?.is_price !== false
        ? MARKET_CLOSE
        : textOf(basis, entry?.high_low_52w_basis_unavailable_reason, 'line');
    if (!text) continue;
    if (!byText.has(text)) byText.set(text, []);
    byText.get(text).push(label);
  }
  return [...byText].map(([text, labels]) => ({ text, labels, all: labels.length === list.length }));
}
