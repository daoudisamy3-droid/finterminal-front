/**
 * Lecture de `/macro/us/gdpnow` (back `#315`, forme `v1`) — logique pure, aucune
 * mise en forme React. Vérifiée par `npm run check:macro-gdpnow`.
 *
 * TROIS FAITS DU PAYLOAD COMMANDENT L'ÉCRAN :
 *
 * 1. **C'est une ESTIMATION DE MODÈLE** (`kind: "model_estimate"`), seule
 *    exception du back à « aucune prévision servie » (`docs/macro-extended.md`
 *    du back, 2026-11-17). L'étiquette est dite AVANT le chiffre, et seulement
 *    si le payload la porte : elle n'est jamais supposée.
 * 2. **L'erreur dépend de la position de l'estimation dans le trimestre**, et
 *    elle est rendue À CÔTÉ de la valeur : 1,31 pt plus de 30 jours avant la
 *    fin du trimestre, 0,92 de 0 à 30, 0,71 après (mesuré côté back, hors
 *    2020). Le palmarès global (0,61 pt) ne juge que la DERNIÈRE estimation
 *    avant publication ; le citer à côté d'une estimation précoce la ferait
 *    paraître deux fois plus juste qu'elle n'est.
 * 3. **La date de l'estimation est celle de FRED** (`last_updated`), jamais
 *    l'heure de lecture. Sans elle, ni position ni erreur : `null` et sa raison.
 *
 * Rien n'est recalculé : ni l'écart du palmarès (servi, BEA − modèle), ni les
 * jours avant la fin du trimestre, ni la classe, ni la précision. Deux blocs,
 * deux `status` : un classeur muet n'emporte pas la valeur FRED.
 */

import { formatDateShort } from './date.js';
import { formatNumber, formatPercent } from './format.js';
import {
  GDPNOW_ALL_DOWN,
  GDPNOW_CURRENT_UNAVAILABLE,
  GDPNOW_ERROR_UNAVAILABLE,
  GDPNOW_HORIZON_CLASSES,
  GDPNOW_HORIZON_LABEL,
  GDPNOW_JUDGED_AGAINST,
  GDPNOW_KIND_LABEL,
  GDPNOW_KIND_SENTENCE,
  GDPNOW_RELEASE_BASIS,
  GDPNOW_WORKBOOK_UNAVAILABLE,
} from '../components/macro/gdpnowLabels.js';

const DASH = '—';
const isNum = (v) => typeof v === 'number' && Number.isFinite(v);

/** Croissance annualisée en % : une variation, donc signée (« +3,48 % »). */
export function formatGrowth(value) {
  return isNum(value) ? formatPercent(value, { alreadyPercent: true }) : DASH;
}

/** Un écart en points de croissance, signé (BEA − modèle). */
export function formatPoints(value, { signed = true } = {}) {
  if (!isNum(value)) return DASH;
  const sign = signed && value > 0 ? '+' : '';
  return `${sign}${formatNumber(value, 2)} pt`;
}

/** Une part servie en fraction (0,825 → « 82,5 % »), sans signe : ce n'est pas une variation. */
export function formatShare(value) {
  return isNum(value) ? formatPercent(value, { decimals: 1, withSign: false }) : DASH;
}

/** « 2026-10-01 » (début du trimestre, date FRED) → « T4 2026 ». */
export function quarterLabel(iso) {
  const m = typeof iso === 'string' ? iso.match(/^(\d{4})-(\d{2})-\d{2}$/) : null;
  if (!m) return iso ?? DASH;
  const month = Number(m[2]);
  if (![1, 4, 7, 10].includes(month)) return iso;
  return `T${(month + 2) / 3} ${m[1]}`;
}

/** Position servie en jours avant la fin du trimestre, dite en clair (rien n'est recalculé). */
export function daysText(days) {
  if (!Number.isInteger(days)) return null;
  if (days > 1) return `${days} jours avant la fin du trimestre`;
  if (days === 1) return '1 jour avant la fin du trimestre';
  if (days === 0) return 'le dernier jour du trimestre';
  const after = -days;
  return `${after} jour${after > 1 ? 's' : ''} après la fin du trimestre`;
}

/** Heure ISO servie découpée telle quelle, jamais convertie au fuseau du lecteur. */
export function utcText(iso) {
  const m = typeof iso === 'string' ? iso.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/) : null;
  if (!m) return iso ?? null;
  return `${m[3]}/${m[2]}/${m[1]} ${m[4]}:${m[5]} UTC`;
}

function errorStats(block) {
  if (!block || typeof block !== 'object') return null;
  return {
    n: isNum(block.n) ? block.n : null,
    mae: isNum(block.mae) ? block.mae : null,
    maeText: formatPoints(block.mae, { signed: false }),
    withinText: formatShare(block.share_within_1pt),
  };
}

function currentView(c, workbookOk) {
  if (!c || typeof c !== 'object') return null;
  if (c.status !== 'ok') {
    const reason = c.unavailable_reason ?? null;
    return {
      status: 'unavailable',
      unavailableReason: reason,
      unavailableLabel: reason ? GDPNOW_CURRENT_UNAVAILABLE[reason] ?? null : null,
    };
  }
  const value = isNum(c.value) ? c.value : null;
  const errReason = c.expected_error_unavailable_reason ?? null;
  const horizon = c.horizon_class ?? null;
  const wbDate = c.workbook_estimate_date ?? null;

  let workbookMatchText = null;
  if (wbDate && wbDate === c.estimate_date) {
    workbookMatchText = `Même valeur que l’estimation du classeur de la Fed d’Atlanta du ${formatDateShort(wbDate)}.`;
  } else if (wbDate) {
    workbookMatchText = `Même valeur que l’estimation du classeur du ${formatDateShort(wbDate)} (date FRED différente).`;
  } else if (workbookOk) {
    // S1 du back rejoué à la lecture : aucune estimation du classeur n'égale
    // la valeur FRED. On le dit, sans choisir laquelle croire.
    workbookMatchText =
      'Aucune estimation du classeur de la Fed d’Atlanta n’égale cette valeur : FRED et le classeur ne parlent pas (encore) de la même estimation.';
  }

  return {
    status: 'ok',
    quarter: c.quarter ?? null,
    quarterText: quarterLabel(c.quarter),
    quarterEndText: c.quarter_end ? formatDateShort(c.quarter_end) : DASH,
    value,
    valueText: formatGrowth(value),
    estimateDate: c.estimate_date ?? null,
    estimateDateText: c.estimate_date ? formatDateShort(c.estimate_date) : DASH,
    estimateDateFromFred: c.estimate_date_basis === 'fred_last_updated',
    fredLastUpdated: c.fred_last_updated ?? null,
    daysBeforeQuarterEnd: Number.isInteger(c.days_before_quarter_end) ? c.days_before_quarter_end : null,
    positionText: daysText(c.days_before_quarter_end),
    horizonClass: horizon,
    horizonLabel: horizon ? GDPNOW_HORIZON_LABEL[horizon] ?? null : null,
    expectedError: errorStats(c.expected_error),
    expectedErrorExcludes: Array.isArray(c.expected_error?.excludes) ? c.expected_error.excludes : [],
    errorUnavailableReason: errReason,
    errorUnavailableLabel: errReason ? GDPNOW_ERROR_UNAVAILABLE[errReason] ?? null : null,
    workbookEstimateDate: wbDate,
    workbookMatchText,
  };
}

function workbookView(w, currentHorizon) {
  if (!w || typeof w !== 'object') return null;
  if (w.status !== 'ok') {
    const reason = w.unavailable_reason ?? null;
    return {
      status: 'unavailable',
      unavailableReason: reason,
      unavailableLabel: reason ? GDPNOW_WORKBOOK_UNAVAILABLE[reason] ?? null : null,
    };
  }
  const acc = w.accuracy ?? {};
  const excludes = Array.isArray(acc.excludes) ? acc.excludes : [];
  const evolution = (Array.isArray(w.evolution) ? w.evolution : []).map((p) => ({
    date: p?.date ?? null,
    dateText: p?.date ? formatDateShort(p.date) : DASH,
    value: isNum(p?.value) ? p.value : null,
    valueText: formatGrowth(p?.value),
    // Texte de l'Atlanta Fed, en anglais, rendu tel quel.
    releases: typeof p?.releases === 'string' ? p.releases : null,
  }));
  const trackRecord = (Array.isArray(w.track_record) ? w.track_record : []).map((r) => ({
    quarter: r?.quarter ?? null,
    quarterText: quarterLabel(r?.quarter),
    modelText: formatGrowth(r?.model_final),
    beaText: formatGrowth(r?.bea_advance),
    error: isNum(r?.error) ? r.error : null,
    errorText: formatPoints(r?.error),
    releaseDateText: r?.advance_release_date ? formatDateShort(r.advance_release_date) : DASH,
    releaseBasis: r?.release_date_basis ?? null,
    releaseBasisText: r?.release_date_basis ? GDPNOW_RELEASE_BASIS[r.release_date_basis] ?? r.release_date_basis : null,
    // L'année écartée est lue dans `accuracy.excludes` servi, jamais écrite ici.
    excluded: typeof r?.quarter === 'string' && excludes.some((y) => r.quarter.startsWith(`${y}-`)),
  }));
  const byHorizon = w.error_by_horizon ?? {};
  const horizons = GDPNOW_HORIZON_CLASSES.filter((k) => byHorizon[k]).map((k) => ({
    key: k,
    label: GDPNOW_HORIZON_LABEL[k],
    ...errorStats(byHorizon[k]),
    isCurrent: k === currentHorizon,
  }));
  return {
    status: 'ok',
    lastModified: w.last_modified ?? null,
    readAtText: utcText(w.read_at),
    evolution,
    trackRecord,
    accuracy: {
      n: isNum(acc.n) ? acc.n : null,
      maeText: formatPoints(acc.mae, { signed: false }),
      rmseText: formatPoints(acc.rmse, { signed: false }),
      biasText: formatPoints(acc.bias),
      withinText: formatShare(acc.share_within_1pt),
      signText: formatShare(acc.share_sign_right),
      excludes,
    },
    horizons,
    unknownHorizons: Object.keys(byHorizon).filter((k) => !GDPNOW_HORIZON_CLASSES.includes(k)),
  };
}

/**
 * Vue de la section. `state` : `unavailable` (ni FRED ni classeur),
 * `malformed` (forme illisible — jamais confondue avec une absence), `ready`.
 */
export function gdpnowView(body) {
  if (!body || typeof body !== 'object') return { state: 'malformed' };
  const d = body.data;
  if (!d || typeof d !== 'object' || !d.current || !d.workbook) return { state: 'malformed' };

  const workbookOk = d.workbook.status === 'ok';
  const current = currentView(d.current, workbookOk);
  const workbook = workbookView(d.workbook, current?.status === 'ok' ? current.horizonClass : null);
  if (!current || !workbook) return { state: 'malformed' };

  if (current.status !== 'ok' && workbook.status !== 'ok') {
    return {
      state: 'unavailable',
      unavailableReason: current.unavailableReason,
      unavailableReasonLabel: GDPNOW_ALL_DOWN,
      current,
      workbook,
    };
  }

  const isModel = d.kind === 'model_estimate';
  return {
    state: 'ready',
    source: body.source ?? null,
    kind: d.kind ?? null,
    isModelEstimate: isModel,
    kindLabel: d.kind ? GDPNOW_KIND_LABEL[d.kind] ?? null : null,
    kindSentence: isModel ? GDPNOW_KIND_SENTENCE : null,
    model: d.model ?? null,
    label: d.label ?? null,
    judgedAgainst: d.judged_against ?? null,
    judgedAgainstText: d.judged_against ? GDPNOW_JUDGED_AGAINST[d.judged_against] ?? null : null,
    current,
    workbook,
  };
}
