/**
 * R8-2 — l'équivalent en euro au cours du jour, À CÔTÉ d'un montant publié.
 *
 * Arbitrage back `#266`, tranché par Daoudi le 2026-11-16 : un montant reste
 * dans la devise où la société le publie, et l'écran ajoute entre parenthèses
 * son équivalent en euro au cours actuel, indicatif, avec le taux, la source et
 * l'heure. Le back (`#273`) sert un TAUX à côté de `data` dans
 * `/fundamentals/long`, jamais un montant converti :
 *
 *   eur_equivalent.rate = euros pour UNE unité de `data.currency`
 *   équivalent          = valeur × rate, sur les seules unités de `applies_to_units`
 *
 * Ce module ne fait donc qu'UNE multiplication, et seulement là où le back l'a
 * autorisée : jamais sur un nombre d'actions (`shares` n'est pas dans la
 * liste), jamais avec un taux reconstruit ici (aucun croisement par le dollar,
 * aucune inversion de `quoted`).
 *
 * Trois états, et ils ne se confondent pas :
 *   - `served: false`       — corps antérieur à `#273` (clé absente) : rien à l'écran ;
 *   - `available: false`    — refus servi, AVEC sa raison (`amount_in_eur`,
 *                             `amount_currency_unknown`, `fx_unavailable`) ;
 *   - `available: true`     — un taux daté, sa source, sa paire.
 */

import { formatLargeNumber } from './format.js';

export const EUR_SOURCE_LABELS = {
  yahoo_spot: 'cours de change Yahoo',
  ecb_reference_rate: 'taux de référence de la BCE',
};

// Pourquoi le cours Yahoo n'a pas servi, quand le back s'est replié sur la BCE.
// Le seuil d'âge est celui du back, et il n'est pas servi : la phrase ne le
// chiffre donc pas.
export const SPOT_REASON_LABELS = {
  spot_unavailable: 'le cours Yahoo n’a pas répondu',
  spot_stale: 'le cours Yahoo n’était plus du jour',
};

export const EUR_UNAVAILABLE_LABELS = {
  amount_in_eur: 'Comptes publiés en euro : aucun équivalent à ajouter.',
  amount_currency_unknown:
    'La devise des comptes n’est pas servie : aucun équivalent en euro n’est calculé.',
  fx_unavailable:
    'Aucun taux du jour n’a répondu (ni cours Yahoo, ni taux BCE récent) : pas d’équivalent en euro, et aucun taux croisé n’est fabriqué.',
};

function positive(v) {
  return typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : null;
}

/**
 * L'heure servie, découpée dans la chaîne ISO et JAMAIS convertie au fuseau du
 * lecteur (même règle que les heures de séance de la fiche d'ordre). Le spot
 * porte une heure (`2026-11-16T16:52:47+00:00`), le fixing BCE une date seule.
 */
export function asOfText(iso) {
  if (typeof iso !== 'string') return null;
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2})(?::\d{2}(?:\.\d+)?)?(Z|[+-]\d{2}:\d{2})?)?$/);
  if (!m) return iso;
  const [, y, mo, d, h, mi, tz] = m;
  const day = `${d}/${mo}/${y}`;
  if (h === undefined) return day;
  const zone = !tz || tz === 'Z' || tz === '+00:00' ? 'UTC' : `UTC${tz}`;
  return `${day} ${h}:${mi} ${zone}`;
}

/** Un taux garde ses chiffres significatifs : 0,00569139 ¥ n'est pas « 0,01 ». */
export function formatRate(v) {
  if (positive(v) === null) return '—';
  return new Intl.NumberFormat('fr-FR', { maximumSignificantDigits: 6 }).format(v);
}

/** Lit l'ENVELOPPE de `/fundamentals/long` (pas `data`). */
export function eurEquivalentView(response) {
  if (!response || typeof response !== 'object') return { served: false };
  const hasBlock = 'eur_equivalent' in response;
  const hasReason = 'eur_equivalent_unavailable_reason' in response;
  if (!hasBlock && !hasReason) return { served: false };

  const block = response.eur_equivalent ?? null;
  if (!block) {
    const reason = response.eur_equivalent_unavailable_reason ?? null;
    return {
      served: true,
      available: false,
      reason,
      // Une raison inconnue garde son code ; jamais une phrase inventée.
      reasonText: EUR_UNAVAILABLE_LABELS[reason] ?? null,
    };
  }

  const rate = positive(block.rate);
  const units = Array.isArray(block.applies_to_units) ? block.applies_to_units : [];
  if (rate === null || units.length === 0) {
    return { served: true, available: false, reason: 'malformed', reasonText: null };
  }
  return {
    served: true,
    available: true,
    rate,
    quoted: positive(block.quoted),
    quotedAs: block.quoted_as ?? null,
    amountCurrency: block.amount_currency ?? null,
    rateCurrency: block.rate_currency ?? null,
    minorUnitFactor: block.minor_unit_factor ?? null,
    source: block.source ?? null,
    sourceLabel: EUR_SOURCE_LABELS[block.source] ?? block.source ?? null,
    quotedOn: block.quoted_on ?? null,
    asOf: block.as_of ?? null,
    asOfText: asOfText(block.as_of),
    spotUnavailableReason: block.spot_unavailable_reason ?? null,
    spotReasonText: SPOT_REASON_LABELS[block.spot_unavailable_reason] ?? null,
    appliesToUnits: units,
    indicative: block.indicative ?? null,
  };
}

/** `valeur × rate`, ou `null` : pas de taux, pas de valeur, ou unité non couverte. */
export function eurAmount(value, unit, view) {
  if (!view?.available) return null;
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  if (!unit || !view.appliesToUnits.includes(unit)) return null;
  return value * view.rate;
}

/** « (≈ 41,35 Md €) », ou `null` quand aucun équivalent ne s'applique. */
export function eurEquivalentText(value, unit, view) {
  const eur = eurAmount(value, unit, view);
  return eur === null ? null : `(≈ ${formatLargeNumber(eur, '€')})`;
}

/**
 * La ligne qui accompagne le tableau : le taux, dans les deux sens, sa source,
 * sa paire et son heure. `null` hors du cas « taux servi ».
 */
export function eurRateLine(view) {
  if (!view?.available) return null;
  const unit = view.amountCurrency ?? view.rateCurrency ?? '';
  const parts = [`1 ${unit} = ${formatRate(view.rate)} €`];
  if (view.quoted !== null && view.rateCurrency) {
    parts[0] += ` (1 € = ${formatRate(view.quoted)} ${view.rateCurrency}`;
    if (view.minorUnitFactor) parts[0] += `, sous-unité au facteur ${view.minorUnitFactor}`;
    parts[0] += ')';
  }
  let src = view.sourceLabel ?? 'source non précisée';
  if (view.quotedOn) src += ` ${view.quotedOn}`;
  if (view.asOfText) src += `, ${view.asOfText}`;
  parts.push(src);
  return parts.join(' — ');
}
