/**
 * Lecture de `/macro/eu/curve` (back `#174`) — logique pure, aucune mise en
 * forme React. Vérifiée par `npm run check:macro-eu-curve`.
 *
 * TROIS FAITS DU PAYLOAD COMMANDENT L'ÉCRAN :
 *
 * 1. **Deux variantes de notation, aucune par défaut.** Mesuré côté back :
 *    l'écart « toutes notations − AAA » vaut 71,9 pb au 10 ans. Choisir une
 *    variante pour le lecteur serait se tromper de 72 pb au point le plus lu ;
 *    les deux sont donc rendues côte à côte, chacune avec son libellé servi.
 * 2. **Un modèle, pas des points cotés** (`method.quoted_points: false`,
 *    Svensson). Le modèle est NOMMÉ, et la phrase servie
 *    `not_directly_comparable_to` est rendue telle quelle : la courbe
 *    américaine juste au-dessus est faite de rendements au pair cotés.
 * 3. **Une seule séance par courbe.** Une maturité sans valeur ce jour-là est
 *    `null` et listée dans `missing_tenors` — jamais la valeur d'un autre jour ;
 *    l'alignement se fait donc PAR NOM DE MATURITÉ, sur la liste `tenors`
 *    servie, jamais par index.
 *
 * Rien n'est recalculé ici : ni écart (servi par variante, recalculé côté back
 * sur la courbe servie), ni différence entre variantes (non servie), ni
 * conversion d'unité (`percent_per_annum`, déjà en %).
 */

import { formatDateShort } from './date.js';
import { formatNumber } from './format.js';
import { spreadRows } from './macroExtended.js';
import {
  BUND_UNAVAILABLE,
  EU_CURVE_METHOD_SENTENCE,
  EU_CURVE_NO_SESSION,
  EU_CURVE_SESSION_UNAVAILABLE,
  EU_CURVE_SESSIONS,
  EU_CURVE_UNAVAILABLE,
  EU_CURVE_VARIANT_SHORT,
  EU_CURVE_VARIANTS,
} from '../components/macro/euCurveLabels.js';

const DASH = '—';
const isNum = (v) => typeof v === 'number' && Number.isFinite(v);

/** Un taux en % par an, sans signe : c'est un niveau, pas une variation. */
export function formatRate(value, decimals = 2) {
  return isNum(value) ? `${formatNumber(value, decimals)} %` : DASH;
}

const TENOR_WORDS = { M: 'mois', Y: 'ans' };
/** « 10Y » → « 10 ans », « 3M » → « 3 mois », « 1Y » → « 1 an ». */
export function tenorLabel(tenor) {
  const m = typeof tenor === 'string' ? tenor.match(/^(\d+)([MY])$/) : null;
  if (!m) return tenor ?? DASH;
  if (m[2] === 'Y' && m[1] === '1') return '1 an';
  return `${m[1]} ${TENOR_WORDS[m[2]]}`;
}

function sessionView(curve, session) {
  if (!curve || typeof curve !== 'object') return null;
  const points = Array.isArray(curve.points) ? curve.points : [];
  const date = curve.date ?? null;
  const reason = curve.unavailable_reason ?? null;
  const drawable = date !== null && points.some((p) => isNum(p?.value));
  return {
    key: session.key,
    label: session.label,
    // Une séance sans aucune valeur n'entre pas au graphique : une légende
    // sans trait se lirait comme une courbe confondue avec une autre.
    field: drawable ? session.field : null,
    date,
    dateText: date ? formatDateShort(date) : DASH,
    targetDate: curve.target_date ?? null,
    targetDateText: curve.target_date ? formatDateShort(curve.target_date) : DASH,
    // La séance est calée sur le 10 ans : la date visée peut être fériée
    // (TARGET) et la séance servie celle d'avant.
    shifted: Boolean(date && curve.target_date && date !== curve.target_date),
    missingTenors: Array.isArray(curve.missing_tenors) ? curve.missing_tenors : [],
    unavailableReason: reason,
    unavailableText: reason ? EU_CURVE_SESSION_UNAVAILABLE[reason] ?? null : null,
    points,
  };
}

function variantView(key, variant, tenors) {
  const curves = variant?.curves ?? {};
  const sessions = EU_CURVE_SESSIONS.map((s) => sessionView(curves[s.key], s)).filter(Boolean);

  // L'axe est la liste `tenors` SERVIE, dans son ordre ; chaque séance s'y
  // raccroche par nom de maturité.
  const rows = tenors.map((t) => {
    const row = { tenor: t.tenor, years: t.years ?? null, asOf: null, m1: null, y1: null };
    for (const s of sessions) {
      const point = s.points.find((p) => p?.tenor === t.tenor);
      const fieldName = EU_CURVE_SESSIONS.find((x) => x.key === s.key).field;
      row[fieldName] = isNum(point?.value) ? point.value : null;
    }
    return row;
  });

  const today = sessions.find((s) => s.key === 'as_of') ?? null;
  const tenY = today?.points.find((p) => p?.tenor === '10Y');

  const notes = [];
  for (const s of sessions) {
    if (s.date === null) {
      notes.push(
        `${s.label} (visée le ${s.targetDateText}) : ${s.unavailableText ?? `aucune courbe servie (raison : ${s.unavailableReason ?? DASH})`}.`
      );
      continue;
    }
    if (s.missingTenors.length) {
      const plural = s.missingTenors.length > 1 ? 's' : '';
      notes.push(
        `${s.label} (${s.dateText}) : maturité${plural} sans valeur à cette séance — ${s.missingTenors
          .map(tenorLabel)
          .join(', ')} ; aucune valeur d’un autre jour n’est reportée.`
      );
    }
    if (s.shifted) {
      notes.push(`${s.label} : séance du ${s.dateText}, la dernière publiée avant le ${s.targetDateText}.`);
    }
  }

  return {
    key,
    short: EU_CURVE_VARIANT_SHORT[key],
    label: variant?.label ?? null,
    sourceLabel: variant?.source_label ?? null,
    instrument: variant?.instrument ?? null,
    rows,
    sessions,
    spreads: spreadRows(variant?.spreads),
    tenYear: isNum(tenY?.value) ? tenY.value : null,
    tenYearText: formatRate(tenY?.value),
    notes,
  };
}

function bundView(bund) {
  if (!bund || typeof bund !== 'object') return null;
  const value = isNum(bund.value) ? bund.value : null;
  const reason = bund.unavailable_reason ?? null;
  const decimals = isNum(bund?.method?.decimals) ? bund.method.decimals : 2;
  const lastDate = bund.source_last_date ?? null;
  return {
    label: bund.label ?? null,
    value,
    valueText: formatRate(value, decimals),
    date: bund.date ?? null,
    dateText: bund.date ? formatDateShort(bund.date) : DASH,
    unavailableReason: reason,
    unavailableLabel: reason ? BUND_UNAVAILABLE[reason] ?? null : null,
    sourceLastDate: lastDate,
    // La Bundesbank a souvent une séance d'avance : on le DIT au lieu de servir
    // un Bund d'un autre jour que la courbe.
    fresherText:
      lastDate && bund.date && lastDate !== bund.date
        ? `La Bundesbank publie déjà le ${formatDateShort(lastDate)} ; le Bund est lu ici à la date de la courbe.`
        : null,
    sourceText: bund.source === 'bundesbank' ? 'Bundesbank' : bund.source ?? null,
  };
}

/**
 * Vue de la section. `state` : `unavailable` (raison servie, ou aucune
 * séance), `malformed` (forme illisible — jamais confondue avec une absence),
 * `ready`.
 */
export function euCurveView(body) {
  if (!body || typeof body !== 'object') return { state: 'malformed' };
  if (body.data === null || body.data === undefined) {
    const reason = body.unavailable_reason ?? null;
    if (reason) {
      return {
        state: 'unavailable',
        unavailableReason: reason,
        unavailableReasonLabel: EU_CURVE_UNAVAILABLE[reason] ?? null,
      };
    }
    // La vraie route rend `{source: "none", data: null}` quand aucune séance
    // commune n'a pu être lue : une absence nommée, pas une forme illisible.
    if (body.source === 'none') {
      return { state: 'unavailable', unavailableReason: null, unavailableReasonLabel: EU_CURVE_NO_SESSION };
    }
    return { state: 'malformed' };
  }
  const d = body.data;
  if (!d.variants || typeof d.variants !== 'object' || !Array.isArray(d.tenors)) return { state: 'malformed' };

  const variants = EU_CURVE_VARIANTS.filter((k) => d.variants[k]).map((k) => variantView(k, d.variants[k], d.tenors));
  if (!variants.length) return { state: 'malformed' };

  const method = d.method ?? {};
  return {
    state: 'ready',
    source: body.source ?? null,
    cached: typeof body.cached === 'boolean' ? body.cached : null,
    asOf: d.as_of ?? null,
    asOfText: d.as_of ? formatDateShort(d.as_of) : DASH,
    referenceTenorText: tenorLabel(d.reference_tenor),
    // Unité déclarée : tout l'affichage suppose des % par an. Une autre unité
    // ne s'affiche pas sous ce suffixe.
    unitIsPercent: d.unit === 'percent_per_annum',
    method: {
      // `quoted_points` est lu, pas supposé : la phrase « courbe ajustée » ne
      // s'écrit que si le payload le dit.
      fitted: method.quoted_points === false,
      sentence: method.quoted_points === false ? EU_CURVE_METHOD_SENTENCE : null,
      model: method.model ?? null,
      providerModel: method.provider_model ?? null,
      notComparableTo: method.not_directly_comparable_to ?? null,
    },
    variants,
    unknownVariants: Object.keys(d.variants).filter((k) => !EU_CURVE_VARIANTS.includes(k)),
    excludedVariant: d.excluded_rating_variant?.instrument ?? null,
    bund: bundView(d.bund_10y),
  };
}
