/**
 * Logique pure du bloc « Prime de terme à 10 ans » (R58-2).
 *
 * La ligne `term_premium_10y` arrive dans le groupe `rates` de
 * `/macro/us/extended` (back `#373`), que la section « Courbe des taux » lit
 * déjà pour les taux directeurs : AUCUNE requête de plus.
 *
 * Quatre issues, et elles ne se confondent pas :
 * - groupe `unavailable` (clé FRED absente côté back) → phrase servie ;
 * - groupe servi SANS la clé → serveur d'avant `#373` (`not_served`) ;
 * - clé à `null` → FRED muet sur cette série seule (`series_down`), le
 *   groupe reste `partial` et les autres taux restent à l'écran ;
 * - valeur servie → la note servie, puis le chiffre, puis l'historique.
 *
 * La note est rendue VERBATIM : c'est elle qui dit que la prime est une
 * estimation du modèle Kim-Wright, non observable, et que l'écart mesuré
 * (79,11 % / 100 % depuis 2015) porte sur le 10 ans AJUSTÉ (`THREEFY10`) et
 * pas sur la prime (D21). Rien n'est recalculé : ni écart au 10 ans observé,
 * ni variation, ni seuil.
 */

import { indicatorView } from './macroExtended.js';
import { unavailableReasonLabel } from '../components/macro/extendedLabels.js';
import {
  TERM_PREMIUM_BADGE,
  TERM_PREMIUM_KEY,
  TERM_PREMIUM_NOTE_MISSING,
  TERM_PREMIUM_STATES,
} from '../components/macro/termPremiumLabels.js';

function noteOf(entry) {
  return typeof entry?.note === 'string' && entry.note.trim() ? entry.note.trim() : null;
}

export function termPremiumView(response) {
  const group = response?.data?.rates ?? null;
  if (!group || typeof group !== 'object') {
    return { state: 'malformed', message: TERM_PREMIUM_STATES.malformed };
  }
  if (group.status === 'unavailable') {
    const reason = group.unavailable_reason ?? null;
    return {
      state: 'unavailable',
      reason,
      // Une raison inconnue garde son code, aucune phrase inventée.
      message: unavailableReasonLabel(reason),
    };
  }
  const indicators = group.indicators ?? {};
  if (!Object.prototype.hasOwnProperty.call(indicators, TERM_PREMIUM_KEY)) {
    return { state: 'not_served', message: TERM_PREMIUM_STATES.not_served };
  }
  const entry = indicators[TERM_PREMIUM_KEY];
  if (entry === null || entry === undefined) {
    return { state: 'series_down', message: TERM_PREMIUM_STATES.series_down, groupStatus: group.status ?? null };
  }
  const indicator = indicatorView(entry, TERM_PREMIUM_KEY);
  if (!indicator) {
    return { state: 'malformed', message: TERM_PREMIUM_STATES.malformed };
  }
  const note = noteOf(entry);
  return {
    state: 'ok',
    indicator,
    note,
    // Le badge n'est posé que si la note servie le porte : sans elle, rien
    // ne dit côté front de quelle nature est la série.
    badge: note ? TERM_PREMIUM_BADGE : null,
    noteMissing: note ? null : TERM_PREMIUM_NOTE_MISSING,
    source: response.source ?? null,
    cached: response.cached ?? null,
  };
}
