/**
 * Statut halal d'un titre — vue PURE.
 *
 * Entrée : `GET /api/v1/ticker/{symbol}/halal`, enveloppe
 * `{source, data, symbol, family}`. La donnée est une SAISIE MANUELLE du
 * product owner, lue en base par le back : aucun flux, aucun calcul, aucun
 * verdict maison. Ce module ne fait que ranger le payload dans l'un des états
 * que le composant sait dire, et il ne fabrique aucune valeur.
 *
 * Le dépôt n'a pas de lanceur de tests React, donc la logique sort du
 * composant et se vérifie par `scripts/check-shown-routes.mjs`,
 * même découpage que `watchlist.js` et `sector.js`.
 *
 * ## Les états, dans l'ordre où le composant les teste
 *
 * | état | vient de | ce que l'écran dit |
 * |---|---|---|
 * | `pending` | la requête tourne | squelette |
 * | `failed` | erreur réseau / HTTP | incident, à retenter |
 * | `unreachable` | `unavailable_reason: "store_unreachable"` | on n'a pas pu REGARDER |
 * | `never_verified` | aucune ligne en base | on n'a jamais regardé — PAS un verdict |
 * | `verified` | ligne, péremption non atteinte | le verdict, frais |
 * | `expired` | ligne, péremption dépassée | le verdict CONSERVÉ, marqué périmé |
 * | `inconsistent` | état inconnu, ou verdict et état qui se contredisent | rien d'affirmé |
 *
 * `unreachable` passe AVANT `never_verified` : servir « jamais vérifié » quand
 * la base n'a pas répondu affirmerait qu'on a regardé et que la table est vide.
 *
 * ## `inconsistent` n'est pas une coquetterie
 *
 * Le back garantit `verdict === null` ⟺ `state === "never_verified"`, et un
 * test l'y verrouille. Si le payload viole un jour cette équivalence, l'écran
 * ne choisit pas entre les deux champs : il n'affiche aucun verdict. Montrer un
 * verdict sans l'état qui le date, ou un état « vérifié » sans verdict, serait
 * exactement l'impression que la doctrine interdit.
 */

import { formatDateShort } from './date.js';
import {
  halalSourceLabel,
  halalStateLabel,
  halalUnavailableReasonLabel,
  halalVerdict,
} from '../components/halal/labels.js';

export const HALAL_STORE_UNREACHABLE = 'store_unreachable';

/** « 1 jour », « 12 jours ». Un entier servi par le back, jamais recalculé. */
export function daysLabel(n) {
  if (n === null || n === undefined || Number.isNaN(n)) return null;
  const abs = Math.abs(n);
  return `${abs} jour${abs > 1 ? 's' : ''}`;
}

/**
 * La phrase de fraîcheur. Elle ne lit que des champs SERVIS (`age_days`,
 * `expires_at`, `expired_since_days`) : recalculer un écart de jours dans le
 * fuseau du navigateur ferait diverger l'écran du back d'un jour autour de
 * minuit, sur la seule donnée dont tout l'intérêt est de ne pas mentir sur son
 * âge.
 */
export function freshnessLine({ state, ageDays, expiresAt, expiredSinceDays }) {
  const expiry = expiresAt ? formatDateShort(expiresAt) : null;
  let age = null;
  if (ageDays === 0) age = 'vérifié aujourd’hui';
  else if (ageDays > 0) age = `vérifié il y a ${daysLabel(ageDays)}`;
  // Un âge négatif n'est produit par aucune saisie valide (le script le
  // refuse). Il est dit tel quel plutôt qu'écrêté à zéro, qui se confondrait
  // avec une vérification du jour.
  else if (ageDays < 0) age = `date de vérification postérieure à aujourd’hui (${daysLabel(ageDays)})`;

  if (state === 'expired') {
    const since = expiredSinceDays !== null && expiredSinceDays !== undefined
      ? `périmé depuis ${daysLabel(expiredSinceDays)}`
      : 'périmé';
    return [age, expiry ? `${since} (échéance le ${expiry})` : since]
      .filter(Boolean)
      .join(' · ');
  }
  return [age, expiry ? `valable jusqu’au ${expiry} inclus` : null]
    .filter(Boolean)
    .join(' · ');
}

/**
 * @param response  l'enveloppe brute, ou `undefined` pendant le chargement
 * @param flags     `{ isLoading, isError }` de React Query
 */
export function halalView(response, { isLoading = false, isError = false } = {}) {
  if (isLoading) return { state: 'pending' };
  if (isError || !response || typeof response !== 'object') {
    return { state: 'failed' };
  }

  const data = response.data ?? null;
  if (!data || typeof data !== 'object') return { state: 'failed' };

  const symbol = data.symbol ?? response.symbol ?? null;
  const envelopeSource = response.source ?? null;

  if (data.unavailable_reason === HALAL_STORE_UNREACHABLE || data.state === null) {
    return {
      state: 'unreachable',
      symbol,
      reason:
        halalUnavailableReasonLabel(data.unavailable_reason) ??
        'le statut n’a pas pu être consulté.',
    };
  }

  const verdictRaw = data.verdict ?? null;
  const base = {
    symbol,
    sourceLabel: halalSourceLabel(envelopeSource),
    stateLabel: halalStateLabel(data.state),
  };

  if (data.state === 'never_verified') {
    if (verdictRaw !== null) return { state: 'inconsistent', symbol };
    return { ...base, state: 'never_verified' };
  }

  if (data.state !== 'verified' && data.state !== 'expired') {
    return { state: 'inconsistent', symbol };
  }
  // Une ligne sans verdict contredit le schéma (colonne NOT NULL).
  if (verdictRaw === null) return { state: 'inconsistent', symbol };

  const view = {
    ...base,
    state: data.state,
    verdictRaw,
    // `null` sur un verdict inconnu : le composant affiche un tiret neutre et
    // la valeur brute en infobulle, jamais une teinte devinée.
    verdict: halalVerdict(verdictRaw),
    verifiedSource: data.verified_source ?? null,
    verifiedAt: data.verified_at ?? null,
    validForDays: data.valid_for_days ?? null,
    expiresAt: data.expires_at ?? null,
    ageDays: data.age_days ?? null,
    expiredSinceDays: data.expired_since_days ?? null,
    isin: data.isin ?? null,
    company: data.company ?? null,
    notes: data.notes ?? null,
  };
  return { ...view, freshness: freshnessLine(view) };
}

/**
 * La teinte d'un verdict, en classes de thème. Un verdict PÉRIMÉ perd sa
 * teinte pleine : il reste lisible, mais ne doit pas se lire d'un coup d'œil
 * comme un feu vert (ou rouge) d'aujourd'hui.
 */
export function verdictToneClasses(tone, { expired = false } = {}) {
  if (expired) return 'text-text-secondary border-border bg-bg-hover';
  switch (tone) {
    case 'positive':
      return 'text-semantic-positive border-semantic-positive/40 bg-semantic-positive-bg';
    case 'negative':
      return 'text-semantic-negative border-semantic-negative/40 bg-semantic-negative-bg';
    case 'warning':
      return 'text-semantic-warning border-semantic-warning/40 bg-bg-hover';
    default:
      return 'text-text-secondary border-border bg-bg-hover';
  }
}
