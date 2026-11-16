/**
 * Lecture des deux routes « régime » de la macro US — logique pure, aucune
 * mise en forme React. Vérifiée par `npm run check:macro-regime`.
 *
 * AXE STRESS (`/macro/us/regime/stress`). La route LIT le dernier calcul
 * hebdomadaire écrit en base, elle ne calcule rien. Trois issues, disjointes :
 * `data: null` + raison (aucune ligne, base injoignable) ; une ligne dont la
 * probabilité est `null` parce que l'estimateur a renoncé (raison servie) ; une
 * ligne avec sa probabilité. DEUX âges servis, jamais fusionnés :
 * `computed_age_days` dit si le calcul tourne, `last_observation_age_days` de
 * quand date la donnée (7 à 13 jours en temps normal, côté back).
 *
 * AXE INFLATION ET LIQUIDITÉ (`/macro/us/regime/inflation-liquidity`). Aucun
 * seuil, aucun régime étiqueté (arbitrage back `#204`). Par série : valeur,
 * date, PERCENTILE, et la BASE sans laquelle il ne se lit pas — mesuré côté
 * back, la base déplace le même chiffre de 30 points. L'inflation partage une
 * fenêtre commune ; la liquidité NON (`shared_base: false`), et l'écran le dit.
 *
 * Rien n'est recalculé ici : ni percentile, ni variation, ni probabilité.
 */

import { formatDateShort } from './date.js';
import { formatNumber, formatPercent } from './format.js';
import {
  AXIS_LABELS,
  INFLATION_UNAVAILABLE,
  LATEST_UNAVAILABLE,
  PROBABILITY_BASES,
  QUANTITY_LABELS,
  REGIME_SERIES_LABELS,
  SERIES_UNAVAILABLE,
  STRESS_FIT_REASONS,
  STRESS_REGIMES,
  STRESS_UNAVAILABLE,
} from '../components/macro/regimeLabels.js';

const isNum = (v) => typeof v === 'number' && Number.isFinite(v);

/** Une probabilité (fraction 0-1) écrite en %, sans signe : ce n'est pas une variation. */
export function formatProbability(p) {
  if (!isNum(p)) return '—';
  // Sous 1 %, deux décimales écraseraient l'ordre de grandeur (0,0357 % du
  // 06/11/2026 deviendrait « 0,04 % », et 0,003 % « 0,00 % », lu comme un zéro
  // mesuré) : on garde alors trois chiffres significatifs.
  const pct = p * 100;
  if (pct !== 0 && Math.abs(pct) < 1) {
    return `${new Intl.NumberFormat('fr-FR', { maximumSignificantDigits: 3 }).format(pct)} %`;
  }
  return formatPercent(p, { withSign: false });
}

function agePhrase(days) {
  if (!isNum(days)) return null;
  if (days === 0) return 'aujourd’hui';
  return `il y a ${days} jour${days > 1 ? 's' : ''}`;
}

/**
 * Vue de l'axe stress. `state` : `unavailable` (raison servie), `malformed`
 * (forme illisible — jamais confondue avec une absence), `ready`.
 */
export function stressView(body) {
  if (!body || typeof body !== 'object') return { state: 'malformed' };
  if (body.data === null || body.data === undefined) {
    const reason = body.unavailable_reason ?? null;
    if (!reason) return { state: 'malformed' };
    return {
      state: 'unavailable',
      unavailableReason: reason,
      unavailableReasonLabel: STRESS_UNAVAILABLE[reason] ?? null,
    };
  }
  const d = body.data;
  const probability = isNum(d.stress_probability) ? d.stress_probability : null;
  const threshold = isNum(d.threshold) ? d.threshold : null;
  const series = Array.isArray(d.series) ? d.series : [];
  // Une probabilité est bornée PAR CONSTRUCTION : on le VÉRIFIE au lieu de le
  // supposer, et l'axe n'est fixé à [0, 1] que si la série s'y tient.
  const points = series
    .filter((p) => p && typeof p.date === 'string')
    .map((p) => ({ date: p.date, probability: isNum(p.stress_probability) ? p.stress_probability : null }));
  const inBounds = points.every((p) => p.probability === null || (p.probability >= 0 && p.probability <= 1));

  return {
    state: 'ready',
    source: body.source ?? null,
    seriesId: d.series_id ?? null,
    probability,
    probabilityText: formatProbability(probability),
    threshold,
    thresholdText: threshold === null ? '—' : formatProbability(threshold),
    regime: probability === null ? null : d.regime ?? null,
    regimeLabel: probability === null ? null : STRESS_REGIMES[d.regime] ?? null,
    noProbabilityReason: probability === null ? d.unavailable_reason ?? null : null,
    noProbabilityLabel: probability === null ? STRESS_FIT_REASONS[d.unavailable_reason] ?? null : null,
    // Le message d'erreur de l'estimateur est relayé tel quel, jamais réécrit.
    fitError: d.fit_error ?? null,
    basis: d.probability_basis ?? null,
    basisLabel: PROBABILITY_BASES[d.probability_basis] ?? null,
    computedOn: d.computed_on ?? null,
    computedText: d.computed_on
      ? `${formatDateShort(d.computed_on)}${agePhrase(d.computed_age_days) ? ` (${agePhrase(d.computed_age_days)})` : ''}`
      : '—',
    lastObservation: d.last_observation ?? null,
    lastObservationText: d.last_observation
      ? `${formatDateShort(d.last_observation)}${
          agePhrase(d.last_observation_age_days) ? ` (${agePhrase(d.last_observation_age_days)})` : ''
        }`
      : '—',
    historyText:
      d.first_observation && isNum(d.observations)
        ? `${formatNumber(d.observations, 0)} semaines depuis le ${formatDateShort(d.first_observation)}`
        : null,
    points,
    pointsInBounds: inBounds,
    pointsServed: isNum(d.series_points_served) ? d.series_points_served : points.length,
    pointsTotal: isNum(d.series_points_total) ? d.series_points_total : null,
  };
}

/** Une position 0-100 : on vérifie les bornes, hors bornes pas de marque. */
function percentileMark(p) {
  if (!isNum(p)) return null;
  if (p < 0 || p > 100) return null;
  return p / 100;
}

function seriesRow(key, s, minEpisodes) {
  const label = REGIME_SERIES_LABELS[key] ?? null;
  if (!label || !s || typeof s !== 'object') return null;
  const read = s.unavailable_reason == null && isNum(s.value);
  const isLevel = s.quantity === 'level';
  const latestLabel = LATEST_UNAVAILABLE[s.latest_unavailable_reason] ?? null;
  return {
    key,
    label,
    read,
    quantityLabel: QUANTITY_LABELS[s.quantity] ?? null,
    valueText: read ? formatPercent(s.value, { alreadyPercent: true, withSign: !isLevel }) : '—',
    dateText: read ? formatDateShort(s.date) : '—',
    percentile: read && isNum(s.percentile) ? s.percentile : null,
    percentileText: read && isNum(s.percentile) ? formatNumber(s.percentile, 2) : '—',
    percentileMark: read ? percentileMark(s.percentile) : null,
    baseText:
      read && s.first_date && isNum(s.n)
        ? `depuis le ${formatDateShort(s.first_date)}, ${formatNumber(s.n, 0)} observations`
        : null,
    episodes: read && isNum(s.episodes) ? s.episodes : null,
    // Le seuil vient du payload (`min_episodes`), jamais d'une constante d'ici.
    fewEpisodesText:
      read && s.few_episodes === true
        ? `${s.episodes} franchissement${s.episodes > 1 ? 's' : ''} de la médiane, moins que les ${minEpisodes ?? '—'} retenus : percentile peu robuste`
        : null,
    // La position servie n'est PAS la dernière observation : on le dit avec les
    // deux dates, et la raison servie.
    latestNote:
      read && s.latest_unavailable_reason
        ? `Dernière observation au ${formatDateShort(s.latest_observation_date)} : ${
            latestLabel ?? `raison servie « ${s.latest_unavailable_reason} »`
          }. La position affichée est celle du ${formatDateShort(s.date)}.`
        : null,
    unavailableText: read ? null : SERIES_UNAVAILABLE[s.unavailable_reason] ?? 'Série non servie.',
    unavailableReason: read ? null : s.unavailable_reason ?? null,
  };
}

function axisView(name, axis) {
  if (!axis || typeof axis !== 'object' || !axis.series || typeof axis.series !== 'object') return null;
  const rows = Object.entries(axis.series)
    .map(([key, s]) => seriesRow(key, s, axis.min_episodes))
    .filter(Boolean);
  let baseSentence = null;
  if (axis.shared_base === true && axis.common_window_start) {
    baseSentence = `Percentiles calculés sur une même fenêtre, depuis le ${formatDateShort(
      axis.common_window_start
    )} : ces ${rows.length} séries se comparent sur le même passé.`;
  } else if (axis.shared_base === false) {
    baseSentence =
      'Chaque percentile est calculé sur toute l’histoire de SA série : ils ne parlent pas du même passé et ne se comparent pas entre eux.';
  }
  return {
    name,
    label: AXIS_LABELS[name] ?? null,
    sharedBase: axis.shared_base ?? null,
    baseSentence,
    rows,
    unknownKeys: Object.keys(axis.series).filter((k) => !(k in REGIME_SERIES_LABELS)),
  };
}

/**
 * Vue de l'axe inflation-liquidité. `state` : `unavailable` (clé absente, ou
 * aucune série lue), `malformed`, `ready` (éventuellement partiel).
 */
export function inflationLiquidityView(body) {
  if (!body || typeof body !== 'object') return { state: 'malformed' };
  if (body.data === null || body.data === undefined) {
    const reason = body.unavailable_reason ?? null;
    if (!reason) return { state: 'malformed' };
    return {
      state: 'unavailable',
      unavailableReason: reason,
      unavailableReasonLabel: INFLATION_UNAVAILABLE[reason] ?? null,
    };
  }
  const d = body.data;
  const axes = ['inflation', 'liquidity'].map((n) => axisView(n, d[n])).filter(Boolean);
  if (!axes.length) return { state: 'malformed' };
  const notRead = Array.isArray(d.series_not_read) ? d.series_not_read : [];
  const total = axes.reduce((acc, a) => acc + a.rows.length, 0);
  if (body.source === 'none' || (total > 0 && notRead.length >= total)) {
    return {
      state: 'unavailable',
      unavailableReason: 'no_series_read',
      unavailableReasonLabel: `Aucune des ${total} séries n’a répondu chez FRED à cet appel : rien n’est calculé.`,
    };
  }
  return {
    state: 'ready',
    source: body.source ?? null,
    axes,
    notRead,
    notReadText:
      notRead.length > 0
        ? `${notRead.length} série${notRead.length > 1 ? 's' : ''} sur ${total} non lue${
            notRead.length > 1 ? 's' : ''
          } à cet appel${
            notRead.some((k) => REGIME_SERIES_LABELS[k])
              ? ` : ${notRead.map((k) => REGIME_SERIES_LABELS[k]).filter(Boolean).join(', ')}`
              : ''
          }.`
        : null,
  };
}
