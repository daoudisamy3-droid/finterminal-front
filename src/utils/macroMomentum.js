/**
 * Élan 3 mois contre 12 mois (`momentum_3m_vs_12m`, back 10b-1) — logique pure.
 *
 * Tout est SERVI : le front ne calcule ni moyenne ni écart. Les deux
 * pourcentages sont déjà en pour cent. Clé absente (serveur d'avant, ou autre
 * série) → `null`, rien à l'écran.
 */
import { formatPercent } from './format.js';
import { MOMENTUM_REASONS } from '../components/macro/momentumLabels.js';

const MONTHS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];

/** Mois tranché dans la chaîne ISO : aucune conversion de fuseau. */
export function monthText(iso) {
  const match = /^(\d{4})-(\d{2})/.exec(iso ?? '');
  const month = match ? MONTHS[Number(match[2]) - 1] : null;
  return month ? `${month} ${match[1]}` : null;
}

const pct = (value) => formatPercent(value, { alreadyPercent: true });

export function momentumView(entry) {
  const m = entry?.momentum_3m_vs_12m;
  if (!m) return null;
  const start = monthText(m.window_start);
  const end = monthText(m.window_end);
  const code = m.unavailable_reason ?? null;
  return {
    windowText: start && end ? `Fenêtre : ${start} – ${end}` : null,
    reasonText: code ? MOMENTUM_REASONS[code] ?? `Élan non calculé (${code})` : null,
    gapText: pct(m.level_avg_gap_pct),
    pace3Text: pct(m.monthly_change_avg_3m_pct),
    pace12Text: pct(m.monthly_change_avg_12m_pct),
    note: m.note ?? null,
  };
}
