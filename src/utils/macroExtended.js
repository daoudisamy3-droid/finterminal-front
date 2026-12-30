/**
 * Logique pure de la macro étendue — alignement de courbe, unités, âge de la
 * donnée, centiles, fenêtres.
 *
 * Même découpage que `riskMetrics.js` et `quality.js` : les composants de
 * `components/macro/` ne sont qu'un rendu au-dessus de ce module, et
 * `npm run check:macro-extended` le vérifie sur les payloads RÉELS relevés en
 * production le 2026-09-17.
 *
 * Contrats back : `finterminal-back/docs/macro-extended.md`.
 *
 * QUATRE PIÈGES D'UNITÉ, tous mesurés côté back, tous traités ici :
 *
 * 1. `net_liquidity` est en MILLIONS de dollars (5 896 482) et se lit en
 *    milliers de milliards (5,90 Bn $). Le formateur générique des autres
 *    séries `millions_usd` rend des milliards — le bilan de la Fed se lit bien
 *    en 6 740,6 Md$. Deux formateurs, deux échelles, choisis par la série et
 *    pas par l'unité seule.
 * 2. `rrp_on` est en MILLIARDS quand ses quatre voisins du groupe `liquidity`
 *    sont en millions. Additionner sans lire l'unité déplacerait le résultat
 *    d'un facteur mille — c'est exactement l'erreur que le back a verrouillée
 *    par un test sur le 2023-01-04.
 * 3. `change_*_pct` est `null` sur les taux et les spreads : la variation d'un
 *    taux se lit en POINTS, pas en pourcentage. La présence de `change_*_pct`
 *    est donc le discriminant, jamais une liste de clés tenue à la main.
 * 4. Les sparklines des séries QUOTIDIENNES ne sont PAS quotidiennes :
 *    `history_sampling: "weekly_last"` dit qu'elles sont échantillonnées au
 *    dernier point de chaque semaine. Les étiqueter « quotidien » serait une
 *    légende fausse sous une courbe juste.
 */

import { formatNumber } from './format.js';
import { formatDateShort } from './date.js';
import { momentumView, monthText } from './macroMomentum.js';
import {
  CHANGE_HORIZONS,
  displayUnit,
  cotCategoryLabel,
  cotReasonLabel,
  cotReportLabel,
  groupStatusLabel,
  indicatorShortLabel,
  unavailableReasonLabel,
} from '../components/macro/extendedLabels.js';

const DASH = '—';

function isMissing(value) {
  return value === null || value === undefined || Number.isNaN(value);
}

/* ------------------------------------------------------------------ unités */

/**
 * Formate une valeur d'après l'unité SERVIE par le back.
 *
 * Une unité inconnue sort en nombre nu à deux décimales plutôt qu'avec un
 * suffixe deviné : un suffixe faux est pire qu'un suffixe absent.
 */
export function formatUnitValue(value, unit) {
  if (isMissing(value)) return DASH;
  switch (unit) {
    case 'percent':
      return `${formatNumber(value, 2)} %`;
    case 'percentage_points':
      return `${formatNumber(value, 2)} pt`;
    case 'percent_per_annum':
      // Une maturité de la courbe zone euro (F186) : un taux par an.
      return `${formatNumber(value, 2)} %`;
    case 'binary':
      // USREC vaut 1 ou 0. « 1,00 » ne dirait rien à un lecteur.
      return value >= 0.5 ? 'Oui' : 'Non';
    case 'millions_usd':
      // Même règle d'échelle que `billions_usd` ci-dessous, et pour la même
      // raison : la composante ON RRP de la liquidité nette est servie à
      // 432 M$ au 2026-09-09 après avoir valu 305 831 M$ deux ans plus tôt.
      // « 0,4 Md$ » contre « 0,43 Md$ » — une décimale efface le chiffre.
      return `${formatNumber(value / 1000, Math.abs(value / 1000) < 10 ? 2 : 1)} Md$`;
    case 'billions_usd':
      // L'ÉCHELLE DÉCIDE DE LA PRÉCISION, et c'est `RRPONTSYD` qui l'impose :
      // la facilité ON RRP est passée de ~2 300 Md$ en 2022 à **0,276 Md$** au
      // 2026-09-17. À une décimale, elle s'affiche « 0,3 Md$ » — un arrondi qui
      // efface les trois quarts du chiffre ; à deux, un pic historique
      // s'écrirait « 2 300,00 Md$ », deux décimales de bruit. Le seuil est la
      // seule sortie qui ne mente ni en bas ni en haut de la série.
      return `${formatNumber(value, Math.abs(value) < 10 ? 2 : 1)} Md$`;
    case 'persons':
      return formatNumber(value, 0);
    case 'thousands_persons':
      // PAYEMS est en milliers de personnes : 159 075 milliers = 159,1 M.
      return `${formatNumber(value / 1000, 1)} M`;
    case 'thousands':
      return `${formatNumber(value / 1000, 2)} M`;
    case 'index':
      return formatNumber(value, 2);
    case 'usd_per_barrel':
      return `${formatNumber(value, 2)} $/bbl`;
    case 'usd_per_mmbtu':
      return `${formatNumber(value, 2)} $/MMBtu`;
    case 'usd_per_metric_ton':
      return `${formatNumber(value, 0)} $/t`;
    default:
      return formatNumber(value, 2);
  }
}

/**
 * Liquidité nette : servie en millions, LUE en milliers de milliards.
 *
 * `Bn` est la notation du dépôt pour 10^12 (`formatLargeNumber`), et le
 * libellé long « milliers de milliards de dollars » l'accompagne à l'écran :
 * l'abréviation seule se lit « billion » à l'anglaise une fois sur deux.
 */
export function formatTrillionsFromMillions(value, decimals = 2) {
  if (isMissing(value)) return DASH;
  return `${formatNumber(value / 1e6, decimals)} Bn $`;
}

/** L'échelle de l'axe d'un graphique de liquidité nette, en Bn $. */
export function trillionsFromMillions(value) {
  return isMissing(value) ? null : value / 1e6;
}

/* ----------------------------------------------------------- variations */

/**
 * Une variation de TAUX se lit en points, une variation de NIVEAU en
 * pourcentage — et c'est l'absence de `change_*_pct` qui le dit, jamais une
 * liste de clés.
 */
export function isRateLike(entry) {
  if (!entry) return false;
  return CHANGE_HORIZONS.every((h) => entry[`change_${h.key}_pct`] === null || entry[`change_${h.key}_pct`] === undefined);
}

// Une variation absolue ne se lit en points que sur une grandeur en pourcent.
// Les unités absentes restent en « pt » : c'est le cas des taux des tableaux de
// bord, qui ne servent pas d'`unit`.
const POINT_UNITS = new Set(['percent', 'percentage_points', null, undefined]);

export function changeView(entry, horizonKey) {
  if (!entry) return null;
  const abs = entry[`change_${horizonKey}_abs`];
  const pct = entry[`change_${horizonKey}_pct`];
  const previous = entry[`value_${horizonKey}_ago`];
  const horizon = CHANGE_HORIZONS.find((h) => h.key === horizonKey);
  if (!horizon) return null;
  if (isMissing(abs) && isMissing(pct)) {
    return { key: horizonKey, label: horizon.label, text: null, sign: 0, previous: previous ?? null };
  }
  const usePct = !isMissing(pct);
  const raw = usePct ? pct : abs;
  const sign = raw > 0 ? 1 : raw < 0 ? -1 : 0;
  const prefix = raw > 0 ? '+' : '';
  // Z1-14 (audit du 2026-12-25) : le back laisse `change_*_pct` à `null` quand
  // la référence vaut 0, sur une série qui n'est pas un taux (`rrp_on` à 0 il y
  // a trois mois). L'écart absolu est alors dans l'unité de la série — des
  // milliards de dollars, pas des points.
  const inPoints = !usePct && POINT_UNITS.has(entry.unit);
  let text;
  if (usePct) text = `${prefix}${formatNumber(pct, 2)} %`;
  else if (inPoints) text = `${prefix}${formatNumber(abs, 2)} pt`;
  // `binary` (USREC) n'a pas de variation lisible en « Oui / Non » : nombre nu.
  else text = `${prefix}${entry.unit === 'binary' ? formatNumber(abs, 2) : formatUnitValue(abs, entry.unit)}`;
  return { key: horizonKey, label: horizon.label, text, sign, previous: previous ?? null, isPoints: inPoints };
}

export function changeViews(entry) {
  return CHANGE_HORIZONS.map((h) => changeView(entry, h.key)).filter(Boolean);
}

/* --------------------------------------------------- historique et légende */

/**
 * Légende de la sparkline. **Ne dit JAMAIS « quotidien »** quand
 * `history_sampling` vaut `weekly_last` : 39 des 64 séries étendues sont dans
 * ce cas, et le back échantillonne pour tenir le groupe `rates` à 41 Ko au
 * lieu de 190 Ko.
 */
export function historySamplingText(entry) {
  if (!entry) return null;
  const sampling = entry.history_sampling;
  if (sampling === 'weekly_last') {
    return '12 mois · dernier point de chaque semaine';
  }
  if (sampling === 'native') {
    switch (entry.frequency) {
      case 'weekly':
        return '12 mois · hebdomadaire';
      case 'monthly':
        return '12 mois · mensuel';
      case 'quarterly':
        return '12 mois · trimestriel';
      case 'daily':
        return '12 mois · quotidien';
      default:
        return '12 mois';
    }
  }
  return null;
}

/**
 * La date d'une observation, à la précision de sa période (Z4-4, audit du
 * 2026-12-25). FRED date une série mensuelle ou trimestrielle au PREMIER jour
 * de la période : SLOOS du quatrième trimestre servi `2026-10-01`, écrit
 * « 01/10/2026 », se lisait comme une observation du 1er octobre. Le mois et le
 * trimestre sont tranchés dans la chaîne ISO, sans conversion de fuseau. Une
 * fréquence absente ou inconnue garde le jour : on ne devine pas la période.
 */
export function observationDateText(iso, frequency) {
  if (!iso) return DASH;
  const match = /^(\d{4})-(\d{2})/.exec(iso);
  if (frequency === 'monthly' && match) return monthText(iso);
  if (frequency === 'quarterly' && match) {
    return `T${Math.floor((Number(match[2]) - 1) / 3) + 1} ${match[1]}`;
  }
  return formatDateShort(iso);
}

/** Fréquence de PUBLICATION de la série, distincte de l'échantillonnage. */
export function frequencyText(frequency) {
  switch (frequency) {
    case 'daily':
      return 'quotidienne';
    case 'weekly':
      return 'hebdomadaire';
    case 'monthly':
      return 'mensuelle';
    case 'quarterly':
      return 'trimestrielle';
    default:
      return null;
  }
}

/* -------------------------------------------------------------- indicateur */

/**
 * Vue d'un indicateur de groupe.
 *
 * `label` suit la cascade documentée dans `extendedLabels.js` : libellé court
 * local, sinon `label` servi, sinon `null` — et un `null` fait sauter la tuile
 * plutôt que d'afficher `treasury_10y` à l'écran.
 */
export function indicatorView(entry, key) {
  if (!entry) return null;
  const short = indicatorShortLabel(key);
  const served = typeof entry.label === 'string' && entry.label.trim() ? entry.label.trim() : null;
  const label = short ?? served;
  if (!label) return null;
  const history = Array.isArray(entry.history_12mo) ? entry.history_12mo.filter((p) => !isMissing(p?.value)) : [];
  const unit = displayUnit(key, entry.unit);
  return {
    key,
    label,
    fullLabel: served,
    value: isMissing(entry.value) ? null : entry.value,
    valueText: formatUnitValue(entry.value, unit),
    unit,
    date: entry.date ?? null,
    dateText: observationDateText(entry.date, entry.frequency),
    seriesId: entry.series_id ?? null,
    frequency: entry.frequency ?? null,
    frequencyText: frequencyText(entry.frequency),
    historySampling: entry.history_sampling ?? null,
    historyLegend: historySamplingText(entry),
    history,
    note: entry.note ?? null,
    rateLike: isRateLike(entry),
    changes: changeViews(entry),
    momentum: momentumView(entry),
  };
}

/**
 * Vue d'un groupe de `/macro/us/extended?groups=<un seul>`.
 *
 * Quatre états, dans l'ordre imposé par `CLAUDE.md` : le `status` du back se
 * lit AVANT toute erreur de transport, parce qu'un groupe `unavailable` est un
 * 200 et une limite, pas une panne à retenter.
 */
export function groupView(response, groupId, keys) {
  if (!response) return { state: 'empty', indicators: [], notes: [] };
  const group = response.data?.[groupId] ?? null;
  if (!group) {
    return { state: 'empty', indicators: [], notes: [], source: response.source ?? null };
  }
  const status = group.status ?? null;
  const wanted = Array.isArray(keys) && keys.length ? keys : Object.keys(group.indicators ?? {});
  const indicators = wanted
    .map((key) => indicatorView(group.indicators?.[key], key))
    .filter(Boolean);

  const base = {
    groupId,
    groupLabel: group.label ?? null,
    status,
    statusLabel: groupStatusLabel(status),
    unavailableReason: group.unavailable_reason ?? null,
    unavailableReasonLabel: unavailableReasonLabel(group.unavailable_reason),
    source: response.source ?? null,
    cached: response.cached ?? null,
    indicators,
    notes: distinctNotes(indicators),
    missingCount: indicators.filter((i) => i.value === null).length,
    latestDate: latestDate(indicators),
  };

  if (status === 'unavailable') return { ...base, state: 'unavailable' };
  if (!indicators.length) return { ...base, state: 'empty' };
  return { ...base, state: 'ok' };
}

/**
 * Les `note` servies sont rendues VERBATIM et dédupliquées : les six séries
 * ICE BofA portent la MÊME phrase sur la licence, et la répéter douze fois
 * dans la section crédit la rendrait invisible. La liste des séries concernées
 * accompagne la phrase — dont `high_yield_spread`, la seule déjà affichée par
 * la page d'avant, qui taisait sa limite de trois ans.
 */
export function distinctNotes(indicators) {
  const byText = new Map();
  for (const indicator of indicators) {
    if (!indicator?.note) continue;
    const existing = byText.get(indicator.note);
    if (existing) {
      existing.keys.push(indicator.key);
      existing.labels.push(indicator.label);
    } else {
      byText.set(indicator.note, { text: indicator.note, keys: [indicator.key], labels: [indicator.label] });
    }
  }
  return [...byText.values()];
}

export function latestDate(indicators) {
  const dates = indicators.map((i) => i.date).filter(Boolean).sort();
  return dates.length ? dates[dates.length - 1] : null;
}

/* ------------------------------------------------------------ fourchette Fed */

/**
 * La fourchette cible est DEUX séries (`DFEDTARU`, `DFEDTARL`) et une seule
 * tuile. Les deux bornes partagent leur date ; si elles divergent, les deux
 * sont rendues plutôt qu'une seule choisie.
 */
export function fedTargetRange(indicators) {
  const upper = indicators?.fed_target_upper ?? null;
  const lower = indicators?.fed_target_lower ?? null;
  if (!upper && !lower) return null;
  const lo = lower?.value;
  const hi = upper?.value;
  const text =
    isMissing(lo) || isMissing(hi)
      ? DASH
      : `${formatNumber(lo, 2)} – ${formatNumber(hi, 2)} %`;
  const dates = [lower?.date, upper?.date].filter(Boolean);
  const sameDate = dates.length === 2 && dates[0] === dates[1];
  return {
    label: 'Fourchette cible des Fed funds',
    text,
    lower: isMissing(lo) ? null : lo,
    upper: isMissing(hi) ? null : hi,
    date: sameDate ? dates[0] : null,
    dateText: sameDate ? formatDateShort(dates[0]) : dates.map(formatDateShort).join(' / ') || DASH,
    seriesIds: [lower?.series_id, upper?.series_id].filter(Boolean),
  };
}

/* ------------------------------------------------------------------- courbe */

export const CURVE_SERIES = [
  { key: 'as_of', label: 'Aujourd’hui', dashed: false },
  { key: '1m_ago', label: '−1 mois', dashed: false },
  { key: '1y_ago', label: '−1 an', dashed: false },
];

/**
 * Aligne les trois courbes nominales et la courbe réelle sur UN SEUL axe de
 * maturités.
 *
 * C'EST LE POINT DÉLICAT DE LA SECTION, et il vient d'un invariant du back :
 * « une courbe = une séance », chaque maturité lue à la date exacte de la
 * séance de référence, une maturité absente rendue `null` et listée dans
 * `missing_tenors` — jamais la valeur d'une autre séance. Le front doit donc
 * joindre PAR MATURITÉ, jamais par index de tableau : le 1 mois n'existe
 * qu'après 2001 et le 20 ans a un trou de 1987 à 1993, donc deux courbes de
 * deux époques n'ont ni la même longueur ni les mêmes maturités.
 *
 * Mesuré sur la courbe du 1995-06-15 : les trois séances rendent `1M: null`.
 * Un `zip` par index aurait fait glisser toute la courbe d'un cran.
 *
 * Les TIPS ne sont cotés qu'à 5, 10 et 30 ans. Les lignes intermédiaires
 * portent donc `real: null`, et c'est une ABSENCE DE COTATION, pas un trou :
 * la courbe réelle se trace avec `connectNulls`, là où une courbe nominale
 * trouée doit se rompre. Les deux drapeaux sont servis par ligne.
 */
export function alignCurve(response) {
  const data = response?.data ?? null;
  if (!data?.curves) return null;

  const tenorOrder = [];
  const byTenor = new Map();

  function slot(tenor, years) {
    if (!byTenor.has(tenor)) {
      tenorOrder.push(tenor);
      byTenor.set(tenor, { tenor, years, asOf: null, m1: null, y1: null, real: null });
    }
    return byTenor.get(tenor);
  }

  const FIELD = { as_of: 'asOf', '1m_ago': 'm1', '1y_ago': 'y1' };

  // L'axe est celui de la séance de référence : la courbe d'aujourd'hui donne
  // l'ordre des maturités, les comparaisons s'y raccrochent par nom.
  for (const curveKey of ['as_of', '1m_ago', '1y_ago']) {
    const curve = data.curves[curveKey];
    if (!curve) continue;
    for (const point of curve.nominal ?? []) {
      const row = slot(point.tenor, point.years);
      row[FIELD[curveKey]] = isMissing(point.value) ? null : point.value;
    }
  }

  // La courbe réelle n'est prise QUE sur la séance de référence : superposer
  // trois TIPS en pointillé rendrait le graphique illisible pour une lecture
  // que personne ne demande.
  for (const point of data.curves.as_of?.real ?? []) {
    const row = slot(point.tenor, point.years);
    row.real = isMissing(point.value) ? null : point.value;
  }

  const rows = tenorOrder
    .map((tenor) => byTenor.get(tenor))
    .sort((a, b) => (a.years ?? 0) - (b.years ?? 0));

  const curves = CURVE_SERIES.map((series) => {
    const curve = data.curves[series.key];
    if (!curve) return null;
    return {
      ...series,
      date: curve.date ?? null,
      dateText: curve.date ? formatDateShort(curve.date) : DASH,
      targetDate: curve.target_date ?? null,
      // Le back cale la séance sur le 10 ans ; la date demandée peut donc ne
      // pas être celle servie (2026-08-14 pour un 2026-08-15 demandé).
      shifted: Boolean(curve.target_date && curve.date && curve.target_date !== curve.date),
      missingTenors: curve.missing_tenors ?? [],
      missingRealTenors: curve.missing_real_tenors ?? [],
      field: FIELD[series.key],
    };
  }).filter(Boolean);

  return {
    asOf: data.as_of ?? null,
    asOfText: data.as_of ? formatDateShort(data.as_of) : DASH,
    requestedDate: data.requested_date ?? null,
    unit: data.unit ?? null,
    referenceTenor: data.reference_tenor ?? null,
    rows,
    curves,
    spreads: data.spreads ?? {},
    source: response.source ?? null,
    // Les maturités réelles manquantes sont celles de la séance de référence :
    // c'est la seule courbe réelle tracée.
    missingRealTenors: data.curves.as_of?.missing_real_tenors ?? [],
    hasReal: rows.some((r) => r.real !== null),
  };
}

/**
 * Phrase des maturités absentes. Rendue par courbe, parce qu'une maturité peut
 * manquer sur la comparaison à un an sans manquer aujourd'hui.
 */
export function missingTenorsText(curve) {
  if (!curve) return null;
  const nominal = curve.missingTenors ?? [];
  const real = curve.missingRealTenors ?? [];
  if (!nominal.length && !real.length) return null;
  const parts = [];
  if (nominal.length) parts.push(`nominale : ${nominal.join(', ')}`);
  if (real.length) parts.push(`réelle (TIPS) : ${real.join(', ')}`);
  const plural = nominal.length + real.length > 1 ? 's' : '';
  return `${curve.label} — maturité${plural} non cotée${plural} à cette séance (${parts.join(' ; ')}).`;
}

export function spreadRows(spreads) {
  const LABELS = { '10Y_2Y': 'Écart 10Y − 2Y', '10Y_3M': 'Écart 10Y − 3M' };
  return Object.entries(spreads ?? {})
    .filter(([key]) => LABELS[key])
    .map(([key, value]) => ({
      key,
      label: LABELS[key],
      value: isMissing(value) ? null : value,
      text: isMissing(value) ? DASH : `${value > 0 ? '+' : ''}${formatNumber(value, 2)} pt`,
    }));
}

/* ---------------------------------------------------------- liquidité nette */

/**
 * `dates_skipped` du groupe couvre TOUT l'historique de la série (353 mercredis
 * au 2026-09-17, presque tous d'avant la facilité ON RRP permanente), là où la
 * série longue n'en liste que ceux de sa fenêtre. Les rendre en entier noierait
 * les deux jours fériés qui comptent ; on sert le compte et les plus récents.
 */
export function skippedDatesText(dates, { limit = 3 } = {}) {
  const list = Array.isArray(dates) ? dates.filter(Boolean) : [];
  if (!list.length) return null;
  const sorted = [...list].sort();
  const recent = sorted.slice(-limit).reverse().map(formatDateShort);
  const noun = list.length > 1 ? 'mercredis écartés' : 'mercredi écarté';
  if (list.length <= limit) {
    return `${list.length} ${noun} faute des trois composantes au même jour : ${recent.join(', ')}.`;
  }
  return `${list.length} ${noun} faute des trois composantes au même jour, dont les plus récents : ${recent.join(', ')}.`;
}

/** L'en-tête de la section Liquidité : la valeur en Bn $ et ses composantes. */
export function netLiquidityHeadline(entry) {
  if (!entry) return null;
  const components = entry.components ?? {};
  const series = entry.component_series ?? {};
  // LES TROIS COMPOSANTES SONT SERVIES EN MILLIONS, ON RRP COMPRIS — et c'est
  // le contraire de ce que l'intuition dit. La SÉRIE `rrp_on` du groupe est en
  // milliards (`RRPONTSYD`, 0,276 Md$ au 2026-09-17), mais la COMPOSANTE de la
  // liquidité nette est déjà convertie par le back, comme sa `method` le dit :
  // « RRPONTSYD (ON RRP du même mercredi, Md$ convertis en M$) ». Deux champs,
  // deux unités, un seul nom de mesure.
  //
  // Le convertir une seconde fois ici donnait 5 464 914 M$ au lieu de
  // 5 896 482 M$ au 2026-09-09 : faux de 7 %, donc parfaitement plausible, et
  // invisible à la relecture. C'est le point de 2024 qui l'a démasqué
  // (−299 561 261 M$), et c'est pourquoi `check:macro-extended` recompose les
  // 102 points de la série longue plutôt que le dernier.
  const COMPONENTS = [
    { key: 'balance_sheet', label: 'Bilan de la Fed', unit: 'millions_usd', sign: '+' },
    { key: 'tga', label: 'Compte du Trésor (TGA)', unit: 'millions_usd', sign: '−' },
    { key: 'rrp', label: 'ON RRP', unit: 'millions_usd', sign: '−' },
  ];
  return {
    label: entry.label ?? 'Liquidité nette de la Fed',
    unit: entry.unit ?? null,
    valueMillions: isMissing(entry.value) ? null : entry.value,
    valueText: formatTrillionsFromMillions(entry.value),
    unitText: 'milliers de milliards de dollars',
    date: entry.date ?? null,
    dateText: entry.date ? formatDateShort(entry.date) : DASH,
    changes: changeViews(entry),
    method: entry.method ?? null,
    frequency: entry.frequency ?? null,
    components: COMPONENTS.map((c) => ({
      ...c,
      value: isMissing(components[c.key]) ? null : components[c.key],
      text: formatUnitValue(components[c.key], c.unit),
      seriesId: series[c.key] ?? null,
    })),
    datesSkipped: entry.dates_skipped ?? [],
    skippedText: skippedDatesText(entry.dates_skipped),
    historyLegend: historySamplingText(entry),
    history: Array.isArray(entry.history_12mo) ? entry.history_12mo.filter((p) => !isMissing(p?.value)) : [],
  };
}

/** Série longue `/macro/us/net-liquidity`. */
export function netLiquidityView(response) {
  const data = response?.data ?? null;
  if (!data) return { state: 'empty', points: [] };
  const points = (data.points ?? [])
    .filter((p) => !isMissing(p?.value))
    .map((p) => ({
      date: p.date,
      value: p.value,
      trillions: trillionsFromMillions(p.value),
      balanceSheet: p.balance_sheet ?? null,
      tga: p.tga ?? null,
      rrp: p.rrp ?? null,
      // La soustraction se vérifie : le back sert les trois composantes, TOUTES
      // EN MILLIONS — l'ON RRP y est déjà converti depuis les milliards de
      // `RRPONTSYD`. Aucune conversion à refaire ici, cf. `netLiquidityHeadline`.
      recomputed:
        isMissing(p.balance_sheet) || isMissing(p.tga) || isMissing(p.rrp)
          ? null
          : p.balance_sheet - p.tga - p.rrp,
    }));
  return {
    state: points.length ? 'ok' : 'empty',
    label: data.label ?? null,
    unit: data.unit ?? null,
    method: data.method ?? null,
    componentSeries: data.component_series ?? {},
    observationStart: data.observation_start ?? null,
    observationStartText: data.observation_start ? formatDateShort(data.observation_start) : DASH,
    count: data.count ?? points.length,
    datesSkipped: data.dates_skipped ?? [],
    skippedText: skippedDatesText(data.dates_skipped),
    points,
    source: response.source ?? null,
    firstText: points.length ? formatDateShort(points[0].date) : DASH,
    lastText: points.length ? formatDateShort(points[points.length - 1].date) : DASH,
  };
}

/* --------------------------------------------------------------- calendrier */

/**
 * « dans N jours », jamais une heure.
 *
 * L'API FRED ne sert AUCUNE heure de publication (le calendrier web, si). En
 * inventer une — « 14:30 » pour le CPI — serait une affirmation que rien dans
 * le payload ne soutient, et un lecteur en Europe la lirait dans son fuseau.
 */
export function daysAheadText(daysAhead) {
  if (isMissing(daysAhead)) return DASH;
  if (daysAhead < 0) return 'passée';
  if (daysAhead === 0) return 'aujourd’hui';
  if (daysAhead === 1) return 'demain';
  return `dans ${daysAhead} jours`;
}

export function calendarView(response) {
  const data = response?.data ?? null;
  if (!data) return { state: 'empty', rows: [] };
  const rows = (data.releases ?? []).map((release) => ({
    date: release.date,
    dateText: release.date ? formatDateShort(release.date) : DASH,
    daysAhead: release.days_ahead ?? null,
    daysAheadText: daysAheadText(release.days_ahead),
    key: release.key ?? null,
    // Le back sert déjà un libellé français ; `fred_name` reste en anglais et
    // n'est pas affiché comme libellé principal.
    label: release.label ?? null,
    fredName: release.fred_name ?? null,
    releaseId: release.release_id ?? null,
  }));
  return {
    state: rows.length ? 'ok' : 'empty',
    rows,
    window: data.window ?? null,
    windowText: data.window
      ? `du ${formatDateShort(data.window.start)} au ${formatDateShort(data.window.end)}`
      : DASH,
    days: data.window?.days ?? null,
    trackedCount: (data.tracked ?? []).length,
    rowsRead: data.fred_rows_read ?? null,
    rowsTotal: data.fred_rows_total ?? null,
    truncated: Boolean(data.truncated),
    truncatedText: data.truncated
      ? `Le calendrier FRED a été lu sur trois pages au plus : ${formatNumber(data.fred_rows_read, 0)} lignes sur ${formatNumber(data.fred_rows_total, 0)}. Des publications plus lointaines peuvent manquer.`
      : null,
    source: response.source ?? null,
  };
}

/* ------------------------------------------------------------ positionnement */

/**
 * Jauge 0-100 du centile sur trois ans.
 *
 * `percentile_3y` est la PART des rapports des trois dernières années dont le
 * net est inférieur ou égal au net courant, courant inclus — donc 100 signifie
 * « plus haut de la fenêtre » et se produit réellement (le cuivre au
 * 2026-09-08, mesuré). Ce n'est pas une saturation à corriger.
 *
 * AUCUNE COULEUR, AUCUN SEUIL. C'est une coordonnée dans une fenêtre, pas un
 * avis : même doctrine que les initiés et le short interest côté back.
 */
export function percentileGauge(entry) {
  const percentile = entry?.percentile_3y;
  const window = entry?.window_3y ?? null;
  if (isMissing(percentile)) {
    return {
      percentile: null,
      fraction: null,
      text: DASH,
      reason: entry?.percentile_unavailable_reason ?? null,
      reasonLabel: cotReasonLabel(entry?.percentile_unavailable_reason),
      window,
    };
  }
  const clamped = Math.max(0, Math.min(100, percentile));
  return {
    percentile,
    fraction: clamped / 100,
    text: `${formatNumber(percentile, 1)} / 100`,
    reason: null,
    reasonLabel: null,
    window,
    windowText: window
      ? `${formatNumber(window.reports, 0)} rapports depuis le ${formatDateShort(window.start)}`
      : null,
    rangeText: window
      ? `${formatNumber(window.net_min, 0)} à ${formatNumber(window.net_max, 0)} contrats`
      : null,
  };
}

/**
 * L'âge de la donnée est VISIBLE, toujours.
 *
 * Le COT est arrêté le MARDI et publié le VENDREDI : la donnée a 3 jours le
 * jour de sa parution et jusqu'à 10 le jeudi suivant. Mesuré au 2026-09-17 :
 * rapport du 08/09, publié le 11/09, 9 jours. Masquer l'âge ferait lire une
 * position de la semaine passée comme celle du jour — la même règle que le
 * short interest FINRA, dont la donnée a 11 à 25 jours.
 */
export function dataAgeText(entry) {
  if (!entry) return null;
  const reportDate = entry.report_date;
  const release = entry.typical_release_date;
  const age = entry.data_age_days;
  if (!reportDate) return null;
  const parts = [`arrêté le ${formatDateShort(reportDate)} (mardi)`];
  // Z1-12 : le back ne sert que `typical_release_date`, la date de parution
  // HABITUELLE calculée depuis l'arrêté (le vendredi suivant), pas la date de
  // publication constatée : une semaine fériée la décale. On ne l'affirme donc
  // pas (« publié le … (vendredi) »), on la dit habituelle.
  if (release) parts.push(`publication habituelle le ${formatDateShort(release)}`);
  if (!isMissing(age)) parts.push(age === 1 ? '1 jour' : `${formatNumber(age, 0)} jours`);
  return parts.join(' · ');
}

export function positioningView(response) {
  const data = response?.data ?? null;
  if (!data) return { state: 'empty', contracts: [] };
  const reports = Object.entries(data.reports ?? {}).map(([key, report]) => ({
    key,
    label: cotReportLabel(key),
    dataset: report.dataset ?? null,
    category: report.category ?? null,
    categoryLabel: cotCategoryLabel(report.category),
    available: report.available !== false,
    lastModified: report.dataset_last_modified ?? null,
    truncated: Boolean(report.truncated),
  }));

  const contracts = (data.contracts ?? []).map((contract) => {
    const netChange = contract.net_change_1w;
    return {
      key: contract.key,
      label: contract.label ?? null,
      cftcCode: contract.cftc_contract_market_code ?? null,
      // Le point de rattachement aux positions du portefeuille et au bloc
      // `commodities` de `/portfolio/macro-context`.
      yahooSymbol: contract.yahoo_symbol ?? null,
      report: contract.report ?? null,
      reportLabel: cotReportLabel(contract.report),
      category: contract.category ?? null,
      categoryLabel: cotCategoryLabel(contract.category),
      status: contract.status ?? null,
      unavailableReason: contract.unavailable_reason ?? null,
      unavailableReasonLabel: cotReasonLabel(contract.unavailable_reason),
      marketName: contract.cftc_market_name ?? null,
      contractUnits: contract.contract_units ?? null,
      reportDate: contract.report_date ?? null,
      reportDateText: contract.report_date ? formatDateShort(contract.report_date) : DASH,
      releaseDate: contract.typical_release_date ?? null,
      dataAgeDays: isMissing(contract.data_age_days) ? null : contract.data_age_days,
      ageText: dataAgeText(contract),
      long: isMissing(contract.long) ? null : contract.long,
      short: isMissing(contract.short) ? null : contract.short,
      net: isMissing(contract.net) ? null : contract.net,
      netText: isMissing(contract.net) ? DASH : `${contract.net > 0 ? '+' : ''}${formatNumber(contract.net, 0)}`,
      netChange: isMissing(netChange) ? null : netChange,
      netChangeText: isMissing(netChange) ? DASH : `${netChange > 0 ? '+' : ''}${formatNumber(netChange, 0)}`,
      netChangeReason: contract.net_change_unavailable_reason ?? null,
      netChangeReasonLabel: cotReasonLabel(contract.net_change_unavailable_reason),
      openInterest: isMissing(contract.open_interest) ? null : contract.open_interest,
      openInterestText: formatNumber(contract.open_interest, 0),
      netPctOi: isMissing(contract.net_pct_open_interest) ? null : contract.net_pct_open_interest,
      netPctOiText: isMissing(contract.net_pct_open_interest)
        ? DASH
        : `${contract.net_pct_open_interest > 0 ? '+' : ''}${formatNumber(contract.net_pct_open_interest, 2)} %`,
      gauge: percentileGauge(contract),
      // Les gérants d'actifs ne sont servis que par le rapport TFF ; sur les
      // matières le Disaggregated n'a pas d'équivalent, d'où l'absence.
      secondary: contract.secondary
        ? {
            category: contract.secondary.category ?? null,
            categoryLabel: cotCategoryLabel(contract.secondary.category),
            net: isMissing(contract.secondary.net) ? null : contract.secondary.net,
            netText: isMissing(contract.secondary.net)
              ? DASH
              : `${contract.secondary.net > 0 ? '+' : ''}${formatNumber(contract.secondary.net, 0)}`,
            long: contract.secondary.long ?? null,
            short: contract.secondary.short ?? null,
          }
        : null,
    };
  });

  const served = contracts.filter((c) => c.status === 'ok');
  return {
    state: contracts.length ? 'ok' : 'empty',
    asOf: data.as_of ?? null,
    asOfText: data.as_of ? formatDateShort(data.as_of) : DASH,
    reports,
    contracts,
    servedCount: served.length,
    unavailableCount: contracts.length - served.length,
    source: response.source ?? null,
  };
}

/* ------------------------------------------- politique monétaire (contrôle) */

/**
 * Contrôle de la section « Politique monétaire » déjà en place — point 5 du
 * chantier.
 *
 * DEUX LIBELLÉS QUI MENTAIENT, corrigés côté back SANS changer les clés :
 *
 * - `ecb_main_rate` ne pointe plus sur la MRR mais sur la FACILITÉ DE DÉPÔT
 *   (`FM.D.U2.EUR.4F.KR.DFR.LEV`). Depuis 2024 c'est elle le taux pilote ;
 *   mesuré au 2026-09-17 : DFR 2,50 % contre MRR 2,65 %. Le front affichait
 *   « Taux directeur » sans dire lequel — juste par accident, et faux le jour
 *   où l'écart de 15 pb compte. On reprend le `label` servi.
 * - `ecb_mrr` est une clé ADDITIVE, servie à part. Elle est affichée comme
 *   plafond du corridor, à côté de la DFR, parce que l'écart entre les deux
 *   est précisément ce qui se lit.
 * - `fed_funds_rate` est `FEDFUNDS`, la MOYENNE MENSUELLE : au 2026-09-17 sa
 *   dernière observation est datée du 2026-08-01. La section affichait
 *   « Fed Funds Rate » à côté d'une date d'un mois et demi. Le taux du jour
 *   est `EFFR`, servi par le groupe `rates` et affiché dans la section Courbe.
 */
export function policyRateView(entry, { fallbackLabel = null } = {}) {
  if (!entry) return null;
  const served = typeof entry.label === 'string' && entry.label.trim() ? entry.label.trim() : null;
  return {
    label: served ?? fallbackLabel,
    servedLabel: served,
    seriesId: entry.series_id ?? null,
    value: isMissing(entry.value) ? null : entry.value,
    valueText: formatUnitValue(entry.value, entry.unit ?? 'percent'),
    date: entry.date ?? null,
    dateText: entry.date ? formatDateShort(entry.date) : DASH,
    changes: changeViews(entry),
    rateLike: isRateLike(entry),
  };
}

/** Écart DFR ↔ MRR : le corridor de la BCE, en points de base. */
export function ecbCorridorText(dfrEntry, mrrEntry) {
  const dfr = dfrEntry?.value;
  const mrr = mrrEntry?.value;
  if (isMissing(dfr) || isMissing(mrr)) return null;
  const bps = Math.round((mrr - dfr) * 100);
  return `MRR ${formatNumber(mrr, 2)} % · ${bps > 0 ? '+' : ''}${bps} pb au-dessus de la facilité de dépôt`;
}
