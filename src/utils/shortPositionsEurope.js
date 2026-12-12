/**
 * Lecture de `/short-positions/aggregated` (back `#1010`) — logique pure,
 * aucune mise en forme React. Vérifiée par `npm run check:short-positions-europe`.
 *
 * Rien n'est recalculé ni retrié : l'ordre servi est la position décroissante.
 * Une ligne porte SA date ; une société absente n'est jamais rendue à 0 %.
 */

import { formatDateShort } from './date.js';
import { formatPercent } from './format.js';
import { SP_COUNTRY, SP_REGISTER_REASON, SP_UNAVAILABLE } from '../components/macro/shortPositionsEuropeLabels.js';

const ISIN = /^[A-Z]{2}[A-Z0-9]{9}[0-9]$/;

/** Les paramètres de la route pour une saisie : ISIN, nom, ou la tête du classement. */
export function shortPositionsParams(input) {
  const text = (input ?? '').trim();
  if (ISIN.test(text.toUpperCase())) return { isin: text.toUpperCase(), limit: 50 };
  // La route refuse un nom d'un seul caractère (422).
  if (text.length >= 2) return { q: text.slice(0, 80), limit: 50 };
  return { limit: 15 };
}

/** `2026-12-11T09:16:26` → « 11/12/2026 à 09:16 ». La source ne donne pas de fuseau. */
function publishedText(stamp) {
  if (!stamp) return null;
  return `${formatDateShort(stamp.slice(0, 10))} à ${stamp.slice(11, 16)}`;
}

function registerView(reg) {
  const base = { key: reg.register, country: SP_COUNTRY[reg.register] ?? '—', authority: reg.authority ?? '—' };
  if (reg.status !== 'ok') {
    return { ...base, ok: false, text: SP_REGISTER_REASON[reg.reason] ?? `non lu (raison : ${reg.reason ?? '—'})` };
  }
  const s = reg.summary ?? {};
  return {
    ...base,
    ok: true,
    text: `${s.issuers ?? '—'} sociétés, dont ${s.rows_at_latest_position_date ?? '—'} datées du dernier jour du fichier (${formatDateShort(s.position_date?.max)})`,
  };
}

export function shortPositionsView(body) {
  if (!body || typeof body !== 'object') return { state: 'malformed' };
  if (body.data === null && body.source === 'none') {
    const reason = body.unavailable_reason ?? null;
    return {
      state: 'unavailable',
      unavailableReason: reason,
      unavailableReasonLabel: reason ? SP_UNAVAILABLE[reason] ?? null : null,
    };
  }
  const d = body.data;
  if (!d || typeof d !== 'object' || !Array.isArray(d.positions) || !d.registers) return { state: 'malformed' };

  return {
    state: 'ready',
    source: body.source,
    rows: d.positions.map((p, i) => ({
      key: `${p.register}-${p.isin}-${i}`,
      issuer: p.issuer || '—',
      isin: p.isin || '—',
      country: SP_COUNTRY[p.register] ?? '—',
      pctText: formatPercent(p.position_pct, { alreadyPercent: true, withSign: false }),
      dateText: formatDateShort(p.position_date),
      publishedText: publishedText(p.reported_at),
    })),
    total: d.filtered?.positions ?? null,
    truncated: d.filtered?.truncated === true,
    registers: Object.values(d.registers).map(registerView),
  };
}
