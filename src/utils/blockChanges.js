import {
  CHANGE_STATUS_TEXT,
  CHANGE_STATUS_UNKNOWN,
  CHANGE_WINDOW_FULL_NOTE,
} from '../components/smart-money/blockChangesLabels.js';

// R16-2 : `block_changes` est servi À CÔTÉ de `blocks` (back #298) et se joint
// par `accession_number`. Un serveur d'avant #298 ne porte pas la clé : le bloc
// est alors `null` (comparaison non servie), jamais « aucun changement ».
export function extractBlockChanges(raw) {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.rows)) return null;
  const byAccession = new Map();
  for (const r of raw.rows) {
    if (!r || !r.accession_number) continue;
    byAccession.set(r.accession_number, {
      status: r.status ?? null,
      previousFiledDate: r.previous_filed_date ?? null,
      scheduleBefore: r.schedule_before ?? null,
      scheduleAfter: r.schedule_after ?? null,
      sharesBefore: r.shares_before ?? null,
      sharesAfter: r.shares_after ?? null,
      deltaShares: r.delta_shares ?? null,
      percentBefore: r.percent_before ?? null,
      percentAfter: r.percent_after ?? null,
      deltaPercentPoints: r.delta_percent_points ?? null,
    });
  }
  return {
    basis: raw.basis ?? null,
    windowFull: Boolean(raw.window?.full),
    windowRows: raw.window?.rows ?? null,
    byAccession,
  };
}

// Vue d'une ligne : `compared` porte les DEUX écarts ensemble (jamais l'un
// seul) ; tout autre statut porte sa phrase, jamais un zéro.
export function changeView(changes, accessionNumber) {
  if (!changes) return { state: 'not_served', text: 'Comparaison non servie' };
  const c = changes.byAccession.get(accessionNumber);
  if (!c) return { state: 'absent', text: CHANGE_STATUS_UNKNOWN };
  if (
    c.status === 'compared' &&
    c.deltaShares !== null &&
    c.deltaPercentPoints !== null
  ) {
    return {
      state: 'compared',
      deltaShares: c.deltaShares,
      deltaPercentPoints: c.deltaPercentPoints,
      previousFiledDate: c.previousFiledDate,
      scheduleChanged:
        c.scheduleBefore !== null &&
        c.scheduleAfter !== null &&
        c.scheduleBefore !== c.scheduleAfter
          ? `${c.scheduleBefore} → ${c.scheduleAfter}`
          : null,
    };
  }
  const base = CHANGE_STATUS_TEXT[c.status] ?? CHANGE_STATUS_UNKNOWN;
  const cut = c.status === 'no_previous_in_window' && changes.windowFull;
  return {
    state: 'named_absence',
    status: c.status,
    text: cut ? `${base} (${CHANGE_WINDOW_FULL_NOTE})` : base,
    previousFiledDate: c.previousFiledDate,
  };
}

// Écart signé à la française, « + » explicite, vrai moins typographique.
export function signed(value, decimals) {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  const text = new Intl.NumberFormat('fr-FR', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(Math.abs(value));
  if (value > 0) return `+${text}`;
  if (value < 0) return `−${text}`;
  return text;
}
