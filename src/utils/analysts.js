/**
 * Onglet Analystes — vues PURES des familles ajoutées par le back
 * `feat/analysts-yfinance` (décisions : `finterminal-back/docs/analysts-yfinance.md`).
 *
 *   /analyst-estimates    forme FMP, FMP puis yfinance, 5 clés additives yfinance
 *   /analyst-actions      historique daté des changements de note (yfinance)
 *   /estimate-revisions   nos captures quotidiennes du consensus, forme colonnaire
 *   /growth-estimates     croissance attendue du titre contre un indice (yfinance)
 *   /price-target         `targetMedian` désormais servi par les deux sources
 *
 * Le dépôt n'a pas de lanceur de tests React : la logique sort des composants
 * et se vérifie par `scripts/check-analysts.mjs` sur des payloads RÉELS de
 * production — même découpage que `filings.js`, `halal.js`, `watchlistChart.js`.
 *
 * ## La devise d'un montant est celle de la DONNÉE, jamais celle du profil
 *
 * Mesuré le 2026-09-17 : RIO.L cote en `GBp` (pence) et publie ses comptes en
 * `USD`. Les PRÉVISIONS sont en devise de publication (`reportedCurrency`), les
 * OBJECTIFS DE COURS en devise de cotation. Formater un BPA de RIO.L avec la
 * devise du profil le disait en pence — faux d'une devise et d'un facteur 100.
 * `formatCurrency` retombait en plus sur « $ » pour toute devise qu'il ne
 * connaissait pas, `GBp` compris ; cette règle a été REMONTÉE dans `format.js`
 * (devise servie sans symbole → son code ; devise absente → montant nu), et
 * `formatAmount` n'est plus qu'un alias qui nomme l'intention.
 *
 * ## `null` ≠ 0
 *
 * `??` partout, aucun test de vérité sur une valeur : un compte d'analystes à
 * 0, une révision à 0 %, une croissance à 0 sont des mesures.
 */

import { currencySymbol, formatCurrency, formatLargeNumber, formatNumber, formatPercent } from './format.js';
import { formatDateShort } from './date.js';
import {
  actionLabel,
  analystSourceLabel,
  captureStatusLabel,
  GROWTH_LOSS_REASONS,
  indexName,
  periodLabel,
  REVISION_METRICS,
  revisionsUnavailableLabel,
  targetActionLabel,
} from '../components/analysts/labels.js';

export const isMissing = (value) =>
  value === null || value === undefined || (typeof value === 'number' && Number.isNaN(value));

// --- Devises ------------------------------------------------------------------

// LA RÈGLE A ÉTÉ REMONTÉE DANS `format.js`, ET LA COPIE LOCALE A DISPARU.
//
// Ces deux fonctions existaient parce que `formatCurrency` retombait sur « $ »
// pour toute devise inconnue : elles rattrapaient le défaut pour le seul onglet
// Analystes, au prix d'un `KNOWN_BY_FORMAT_CURRENCY` et d'un `LARGE_SYMBOLS`
// qui RECOPIAIENT les branches de `formatCurrency`. Un miroir codé à la main
// d'une table voisine se périme en silence : une devise ajoutée à `format.js`
// n'entrait pas dans le `Set`, donc elle continuait de sortir en code ISO alors
// que son symbole existait.
//
// `formatCurrency` et `formatLargeNumber` portent désormais la règle eux-mêmes.
// Les deux fonctions restent comme ALIAS — elles nomment l'intention (« le
// montant est dans la devise de la DONNÉE, jamais celle du profil ») et sont
// appelées en dix endroits de l'onglet — mais elles ne décident plus rien.

/** Montant unitaire dans SA devise. Devise inconnue → code ISO ; absente → nombre nu. */
export function formatAmount(value, currency, decimals = 2) {
  if (isMissing(value)) return '—';
  return formatCurrency(value, currency ?? null, decimals);
}

/** Grand montant (Md, M…) dans SA devise. Devise absente → sans symbole. */
export function formatLargeAmount(value, currency) {
  if (isMissing(value)) return '—';
  return formatLargeNumber(value, currencySymbol(currency));
}

/** « 2026-09-10T13:14:37+00:00 » → « 10/09/2026 », sans passer par le fuseau. */
export function dayOf(stamp) {
  if (!stamp || typeof stamp !== 'string') return null;
  return stamp.slice(0, 10);
}

// --- /analyst-estimates -------------------------------------------------------

/**
 * La phrase affichée quand `/analyst-estimates` ne rend rien.
 *
 * Deux causes, deux phrases (cf. `fetchTickerAnalystEstimates`) :
 * - `degraded` (503) : au moins une source est en PANNE et aucune n'a répondu.
 *   L'information peut revenir ; ce n'est pas une absence de couverture.
 * - sinon (404 `data_unavailable`) : aucune des sources essayées ne couvre le
 *   titre. Le `detail` du back nomme ces sources, il est rendu tel quel.
 */
export function estimatesUnavailableReason(estimates) {
  if (estimates?.degraded) {
    const base =
      "Aucune source d'estimations n'a répondu pour ce titre (FMP ou Yahoo Finance en panne ou en refus) : ce n'est pas une absence de couverture, l'information peut revenir.";
    return estimates.detail ? `${base} Réponse du serveur : « ${estimates.detail} »` : base;
  }
  return (
    estimates?.detail ??
    "Ni FMP ni Yahoo Finance ne publient d'estimations prévisionnelles pour ce titre. Les recommandations d'analystes ci-dessus restent disponibles."
  );
}

/**
 * Lignes affichables du tableau prévisionnel.
 *
 * - Ligne yfinance (elle porte `periodLabel`) : TOUJOURS gardée. La source la
 *   déclare exercice en cours ou suivant ; en janvier, l'exercice « en cours »
 *   peut encore être celui de l'année écoulée, pas encore publié.
 * - Ligne FMP : gardée si son année d'exercice n'est pas passée — la règle
 *   d'avant, inchangée. FMP sert aussi des exercices clos (AAPL : 2021 → 2030).
 *
 * F163-2 : AUCUNE devise de repli. Le BPA prend `earningsCurrency` et le chiffre
 * d'affaires `revenueCurrency`, chacune telle que le back la sert ; une ligne
 * qui n'en porte pas (FMP, ou Yahoo qui ne la donne pas) s'affiche en montant
 * nu. Le repli sur la cotation faisait lire NVO en dollars, celui sur la devise
 * des comptes aurait supposé que le consensus la suit (VALE3.SA : comptes en
 * BRL, consensus en USD — c'est la raison d'être de `revenueCurrency`).
 */
export function forwardEstimatesView(estimates, { today = new Date() } = {}) {
  if (!estimates || estimates.type !== 'forward' || !Array.isArray(estimates.rows)) {
    return null;
  }
  const currentYear = today.getFullYear();
  const rows = estimates.rows
    .filter((r) => (r.periodLabel ? true : parseInt(r.year, 10) >= currentYear))
    .map((r) => ({
      ...r,
      key: `${r.date}|${r.periodLabel ?? ''}`,
      periodText: periodLabel(r.periodLabel),
      epsCurrency: r.earningsCurrency ?? null,
      revenueCurrency: r.revenueCurrency ?? null,
      // EBITDA et résultat net (FMP seul) ne portent aucune devise servie.
      currency: null,
    }));
  if (rows.length === 0) return null;

  const distinct = (key) => [...new Set(rows.map((r) => r[key]).filter(Boolean))];
  return {
    source: estimates.source ?? null,
    sourceLabel: analystSourceLabel(estimates.source),
    rows,
    epsCurrencies: distinct('epsCurrency'),
    revenueCurrencies: distinct('revenueCurrency'),
    epsCurrencyPartial: rows.some((r) => !r.epsCurrency),
    revenueCurrencyPartial: rows.some((r) => !r.revenueCurrency),
    // Colonnes qui n'existent QUE si une ligne les sert : yfinance n'a ni
    // EBITDA ni résultat net (absence de concept), FMP n'a pas de BPA N-1.
    showYearAgo: rows.some((r) => !isMissing(r.yearAgoEps)),
    showEbitda: rows.some((r) => !isMissing(r.ebitdaAvg)),
    showNetIncome: rows.some((r) => !isMissing(r.netIncomeAvg)),
  };
}

/**
 * Ce que la source dit de la devise, jamais plus : « BPA et chiffre d'affaires
 * en DKK » quand elle sert la même pour les deux, chacune sinon, et « non
 * servie » pour ce qui manque (montant affiché sans symbole).
 */
export function estimatesCurrencyNote(view) {
  if (!view) return null;
  const { epsCurrencies: eps, revenueCurrencies: rev } = view;
  if (eps.length === 0 && rev.length === 0) {
    return 'Devise non servie par la source : montants affichés sans symbole.';
  }
  const partial = (flag) => (flag ? ' (non servie sur certaines lignes)' : '');
  const same = eps.length === 1 && rev.length === 1 && eps[0] === rev[0];
  if (same && !view.epsCurrencyPartial && !view.revenueCurrencyPartial) {
    return `BPA et chiffre d'affaires en ${eps[0]}, devise servie avec le consensus.`;
  }
  const part = (label, list, flag) =>
    list.length === 0
      ? `devise du ${label} non servie`
      : `${label} en ${list.join(', ')}${partial(flag)}`;
  return `${part('BPA', eps, view.epsCurrencyPartial)} ; ${part("chiffre d'affaires", rev, view.revenueCurrencyPartial)}.`;
}

// --- /analyst-actions ---------------------------------------------------------

export const ACTION_PERIODS = [
  { months: 6, label: '6 mois' },
  { months: 12, label: '12 mois' },
  { months: 24, label: '24 mois' },
  { months: 60, label: '5 ans' },
];
export const ACTIONS_DEFAULT_MONTHS = 12;
// Plafond du back (`ACTIONS_MAX_LIMIT`). 500 lignes ≈ 115 Ko : AAPL tient ses
// 249 changements de 24 mois sans troncature, 5 ans le tronquent — et le dit.
export const ACTIONS_LIMIT = 500;
export const ACTIONS_PAGE_SIZE = 25;

function actionRow(item, index) {
  const from = item.from_grade ?? null;
  const to = item.to_grade ?? null;
  const target = item.price_target ?? null;
  const prior = item.prior_price_target ?? null;
  return {
    key: `${item.date}|${item.firm}|${index}`,
    day: dayOf(item.date),
    firm: item.firm,
    action: actionLabel(item.action),
    fromGrade: from,
    toGrade: to,
    gradeChanged: from !== null && to !== null && from !== to,
    targetAction: targetActionLabel(item.price_target_action),
    priceTarget: target,
    priorPriceTarget: prior,
    targetChanged: target !== null && prior !== null && target !== prior,
  };
}

export function actionsTruncationNotice(window) {
  if (!window?.truncated) return null;
  return `Liste tronquée : ${formatNumber(window.rows_served, 0)} changements servis sur ${formatNumber(
    window.rows_in_window,
    0
  )} dans la fenêtre, les plus récents d'abord. Les plus anciens ne sont pas affichés — réduis la période pour tout voir.`;
}

export function actionsDepthNote(window) {
  if (!window || isMissing(window.rows_available)) return null;
  if (!window.oldest_available) return null;
  return `Historique connu de la source : ${formatNumber(window.rows_available, 0)} changements depuis le ${formatDateShort(
    window.oldest_available
  )}.`;
}

/**
 * États :
 * - `unavailable` : `source: "none"`. Aucune source n'a servi d'historique. La
 *   réponse ne distingue pas un refus d'une panne ; on dit les deux.
 * - `empty` : la source a répondu, rien dans la fenêtre.
 * - `content`.
 */
export function actionsView(response, { symbol = '' } = {}) {
  if (!response) return null;
  const data = response.data ?? {};
  const window = data.window ?? null;
  const items = Array.isArray(data.items) ? data.items : [];

  if (response.source === 'none') {
    const foreign = symbol.includes('.');
    return {
      state: 'unavailable',
      window,
      reason: foreign
        ? "Yahoo Finance ne publie pas d'historique de notes pour les titres cotés hors des États-Unis (refus mesuré sur RIO.L et AIXA.DE), et aucune autre source n'est branchée. Une panne passagère donnerait la même réponse."
        : "Aucune source n'a servi d'historique de notes pour ce titre : Yahoo Finance l'a refusé ou n'a pas répondu, et aucune autre source n'est branchée.",
    };
  }

  const base = {
    source: response.source ?? null,
    sourceLabel: analystSourceLabel(response.source),
    window,
    truncation: actionsTruncationNotice(window),
    depth: actionsDepthNote(window),
  };

  if (items.length === 0) {
    return {
      ...base,
      state: 'empty',
      message:
        window && !isMissing(window.months)
          ? `Aucun changement de note ou d'objectif publié depuis le ${formatDateShort(window.since)}.`
          : 'Aucun changement de note ou d’objectif publié sur la période.',
    };
  }

  const rows = items.map(actionRow);
  const count = (code) => items.filter((i) => i.action === code).length;
  return {
    ...base,
    state: 'content',
    rows,
    counts: {
      total: rows.length,
      upgrades: count('upgrade'),
      downgrades: count('downgrade'),
      initiations: count('initiate'),
    },
  };
}

// --- /estimate-revisions ------------------------------------------------------

export const REVISION_WINDOWS = [
  { days: 30, label: '30 j' },
  { days: 90, label: '90 j' },
  { days: 180, label: '180 j' },
  { days: 365, label: '1 an' },
];
export const REVISIONS_DEFAULT_DAYS = 30;

export function periodKeyOf(series) {
  return `${series.period_type}|${series.period_end}`;
}

export function seriesKeyOf(series) {
  // Les QUATRE composantes de la clé back : jamais deux sources ni deux
  // symboles stockés dans une même courbe (AIXA et AIXA.DE existent tous deux).
  return `${series.source}|${series.stored_symbol}|${series.period_type}|${series.period_end}`;
}

function lastLabel(series) {
  const labels = Array.isArray(series.period_labels) ? series.period_labels : [];
  for (let i = labels.length - 1; i >= 0; i -= 1) {
    if (labels[i]) return labels[i];
  }
  return null;
}

function periodOptionLabel(first, todayIso) {
  const end = first.period_end;
  const closed = end && end < todayIso;
  const head =
    first.period_type === 'annual'
      ? `Exercice ${first.fiscal_year ?? String(end ?? '').slice(0, 4)}`
      : first.period_type === 'quarter'
      ? 'Trimestre'
      : 'Période';
  const rel = periodLabel(lastLabel(first));
  const tail = end ? ` · ${closed ? 'clos le' : 'clôture le'} ${formatDateShort(end)}` : '';
  return `${head}${tail}${rel ? ` · ${rel.toLowerCase()}` : ''}`;
}

function capturesSummary(captures) {
  const list = Array.isArray(captures) ? captures : [];
  const days = [...new Set(list.map((c) => c.snapshot_date).filter(Boolean))].sort();
  const notOk = list
    .filter((c) => c.status !== 'ok')
    .map((c) => ({
      key: `${c.snapshot_date}|${c.source}|${c.symbol}`,
      day: c.snapshot_date,
      source: analystSourceLabel(c.source) ?? '—',
      symbol: c.symbol,
      status: captureStatusLabel(c.status) ?? '—',
      httpStatus: c.http_status ?? null,
    }));
  return {
    total: list.length,
    days: days.length,
    first: days[0] ?? null,
    last: days[days.length - 1] ?? null,
    notOk,
  };
}

/**
 * États :
 * - `unavailable` : base injoignable (`store_unreachable`, `source: "none"`) —
 *   on n'a pas pu REGARDER ;
 * - `empty` : `no_capture_in_window` / `nothing_written_in_window`, raison
 *   traduite, tentatives jointes ;
 * - `content` : les périodes disponibles et, par période, ses séries.
 */
export function revisionsView(response, { today = new Date() } = {}) {
  if (!response) return null;
  const data = response.data ?? {};
  const reason = data.unavailable_reason ?? null;
  const captures = capturesSummary(data.captures);
  const coverage = data.coverage ?? {};

  if (response.source === 'none' || reason === 'store_unreachable') {
    return {
      state: 'unavailable',
      reason: revisionsUnavailableLabel('store_unreachable'),
    };
  }

  const series = Array.isArray(data.series) ? data.series : [];
  if (series.length === 0) {
    return {
      state: 'empty',
      reason:
        revisionsUnavailableLabel(reason) ??
        "Aucune estimation capturée pour ce titre sur la fenêtre.",
      captures,
      coverage,
    };
  }

  const todayIso = today.toISOString().slice(0, 10);
  const byPeriod = new Map();
  for (const s of series) {
    const key = periodKeyOf(s);
    if (!byPeriod.has(key)) byPeriod.set(key, []);
    byPeriod.get(key).push(s);
  }
  const periods = [...byPeriod.entries()]
    .map(([key, list]) => ({
      key,
      periodEnd: list[0].period_end,
      periodType: list[0].period_type,
      label: periodOptionLabel(list[0], todayIso),
      series: list,
    }))
    .sort((a, b) => String(a.periodEnd).localeCompare(String(b.periodEnd)));

  // Période par défaut : celle que la source appelle « exercice en cours »,
  // sinon le premier exercice pas encore clos, sinon le dernier servi.
  const current =
    periods.find((p) => p.series.some((s) => lastLabel(s) === '0y')) ??
    periods.find((p) => p.periodType === 'annual' && String(p.periodEnd) >= todayIso) ??
    periods[periods.length - 1];

  const stored = coverage.stored_symbols ?? [];
  // Identité d'une courbe = (source, symbole stocké). Ordre FIXE sur toute la
  // réponse : changer de période ne repeint pas une série survivante.
  const entityKeys = [...new Set(series.map((s) => `${s.source}|${s.stored_symbol}`))].sort();
  return {
    state: 'content',
    periods,
    entityKeys,
    defaultPeriodKey: current.key,
    captures,
    coverage,
    storedSymbols: stored,
    // AIXA et AIXA.DE : le même instrument capturé sous deux symboles. On le
    // dit, et on garde deux courbes.
    duplicateStoredNote:
      stored.length > 1
        ? `Ce titre est capturé sous ${stored.length} symboles (${stored.join(', ')}) : une courbe par symbole, jamais fusionnées, même quand elles se superposent.`
        : null,
  };
}

// ±5 % autour d'une valeur constante, bornes arrondies vers l'extérieur à
// deux chiffres significatifs pour des graduations lisibles.
function flatDomain(value) {
  if (value === 0) return [-1, 1];
  const pad = Math.abs(value) * 0.05;
  const step = 10 ** (Math.floor(Math.log10(Math.abs(value))) - 1);
  return [Math.floor((value - pad) / step) * step, Math.ceil((value + pad) / step) * step];
}

// Style de trait par entité (source + symbole stocké), en plus de la couleur :
// deux séries aux valeurs identiques (AIXA et AIXA.DE) se superposent
// exactement ; le pointillé laisse voir la seconde.
const DASHES = [undefined, '6 4', '2 3', '10 3'];

/**
 * Lignes recharts pour une période et un indicateur.
 *
 * Axe = UNION des dates de capture des séries de la période ; une série sans
 * capture un jour donné porte `null` ce jour-là (courbe brisée, jamais
 * interpolée). Clés de tracé SÛRES (`s0`, `s1`…) : un point dans un `dataKey`
 * est un chemin pour recharts (cf. `watchlistChart.js`).
 */
export function revisionChart(view, periodKey, metric = 'eps_avg') {
  if (!view || view.state !== 'content') return null;
  const period = view.periods.find((p) => p.key === periodKey) ?? null;
  if (!period) return null;
  const metricDef = REVISION_METRICS[metric] ?? null;
  if (!metricDef) return null;

  const lines = period.series.map((s, i) => {
    const entity = Math.max(0, view.entityKeys.indexOf(`${s.source}|${s.stored_symbol}`));
    const dates = s.snapshot_dates ?? [];
    const values = s.values?.[metric] ?? [];
    const change = s.change?.[metric] ?? null;
    return {
      dataKey: `s${i}`,
      seriesKey: seriesKeyOf(s),
      source: s.source,
      sourceLabel: analystSourceLabel(s.source) ?? '—',
      storedSymbol: s.stored_symbol,
      label: `${analystSourceLabel(s.source) ?? '—'} · ${s.stored_symbol}`,
      colorIndex: entity,
      dash: DASHES[entity % DASHES.length],
      points: dates.length,
      known: values.filter((v) => !isMissing(v)).length,
      firstDate: dates[0] ?? null,
      lastDate: dates[dates.length - 1] ?? null,
      change,
      mismatchDates: s.symbol_mismatch_dates ?? [],
      byDate: new Map(dates.map((d, k) => [d, values[k] ?? null])),
    };
  });

  const allDates = [...new Set(lines.flatMap((l) => [...l.byDate.keys()]))].sort();
  const rows = allDates.map((date) => {
    const row = { date };
    for (const l of lines) {
      const v = l.byDate.get(date);
      row[l.dataKey] = isMissing(v) ? null : v;
    }
    return row;
  });

  // Un point par capture tant qu'il y en a peu (capture quotidienne depuis le
  // 06/09/2026) ; au-delà, seuls les points isolés, qu'une ligne ne relierait
  // à rien.
  for (const l of lines) {
    l.isolated = new Set(
      rows
        .filter((r, k) => {
          if (r[l.dataKey] === null) return false;
          const prev = rows[k - 1]?.[l.dataKey] ?? null;
          const next = rows[k + 1]?.[l.dataKey] ?? null;
          return prev === null && next === null;
        })
        .map((r) => r.date)
    );
  }

  const known = rows.flatMap((r) => lines.map((l) => r[l.dataKey])).filter((v) => !isMissing(v));
  const min = known.length ? Math.min(...known) : null;
  const max = known.length ? Math.max(...known) : null;
  return {
    period,
    metric,
    metricLabel: metricDef.label,
    // Série plate (AIXA : aucune révision en dix jours) : recharts ne sait pas
    // élargir un domaine nul sur de grands montants et répète cinq fois la
    // même graduation. On l'ouvre de ±5 % autour de la valeur.
    yDomain: min !== null && min === max ? flatDomain(min) : ['auto', 'auto'],
    ySpan: min !== null ? max - min : null,
    kind: metricDef.kind,
    rows,
    lines: lines.map(({ byDate, ...rest }) => rest),
    showAllDots: rows.length <= 60,
  };
}

/**
 * Graduation d'axe : assez de décimales pour que deux graduations voisines ne
 * s'écrivent pas pareil. AAPL révise son CA 2026 de quelques millions sur
 * 477 Md : à deux décimales de milliard, toutes les graduations se confondent.
 */
export function formatAxisValue(value, kind, span) {
  if (isMissing(value)) return '';
  if (kind !== 'amount') {
    const decimals = !isMissing(span) && span > 0 ? Math.min(6, Math.max(2, Math.ceil(-Math.log10(span / 4)) + 1)) : 2;
    return formatNumber(value, decimals);
  }
  const abs = Math.abs(value);
  const [unit, suffix] =
    abs >= 1e12 ? [1e12, 'Bn'] : abs >= 1e9 ? [1e9, 'Md'] : abs >= 1e6 ? [1e6, 'M'] : abs >= 1e3 ? [1e3, 'K'] : [1, ''];
  const step = !isMissing(span) && span > 0 ? span / 4 / unit : 1;
  const decimals = Math.min(6, Math.max(2, Math.ceil(-Math.log10(step)) + 1));
  return `${formatNumber(value / unit, decimals)}${suffix ? ` ${suffix}` : ''}`;
}

/** « 8,83 → 8,83 (06/09 → 16/09) · +0,00 % », à partir du `change` du back. */
export function changeText(change, kind) {
  if (!change || isMissing(change.first)) return null;
  const fmt = (v) => (kind === 'amount' ? formatLargeAmount(v, null) : formatNumber(v, 4));
  const pct = isMissing(change.change_pct)
    ? null
    : formatPercent(change.change_pct, { decimals: 2, withSign: true });
  const span = `${fmt(change.first)} → ${fmt(change.last)} (${formatDateShort(change.first_date)} → ${formatDateShort(
    change.last_date
  )})`;
  return pct ? `${span} · ${pct}` : span;
}

// --- /growth-estimates --------------------------------------------------------

const GROWTH_ORDER = ['0q', '+1q', '0y', '+1y', 'LTG'];

/**
 * F73 (back D100) : sur une base négative ou nulle, la croissance publiée n'en
 * est pas une (NAVN `0y` : +7 812 % depuis −0,0034 $). Seul `true` signale ;
 * base non lue ou serveur d'avant D100 → `null`, la cellule ne change pas.
 * Quatre décimales : à deux, la base de NAVN se lirait « 0,00 ».
 */
function growthLossBase(p) {
  const reasons = GROWTH_LOSS_REASONS[p.period];
  if (p.base_not_positive !== true || !reasons) return null;
  const subject = p.stock_base_eps === 0 ? reasons.zero : reasons.loss;
  const amount = (v) => formatCurrency(v ?? null, p.eps_currency ?? null, 4);
  return {
    reason: `${subject} : un pourcentage n’a pas de sens.`,
    amounts: `${amount(p.stock_base_eps)} → ${amount(p.stock_estimate_eps)}`,
  };
}

/**
 * États : `unavailable` (`source: "none"` ou aucune période), `content`.
 * Les valeurs restent des FRACTIONS jusqu'à l'affichage (`formatPercent`).
 */
export function growthView(response) {
  if (!response) return null;
  const data = response.data ?? {};
  const periods = Array.isArray(data.periods) ? data.periods : [];
  if (response.source === 'none' || periods.length === 0) {
    return {
      state: 'unavailable',
      reason:
        "Yahoo Finance ne sert pas de croissance attendue pour ce symbole, ou n'a pas répondu. Aucune autre source n'est branchée.",
    };
  }
  const available = data.comparisons_available ?? [];
  const rows = periods
    .map((p) => ({
      period: p.period,
      label: periodLabel(p.period),
      periodEnd: p.source_period_end ?? null,
      stock: p.stock_trend ?? null,
      lossBase: growthLossBase(p),
      index: p.index_trend ?? null,
      industry: p.industry_trend ?? null,
      sector: p.sector_trend ?? null,
    }))
    // Une étiquette inconnue ne s'affiche pas (règle des tables de libellés).
    .filter((r) => r.label !== null)
    .sort((a, b) => GROWTH_ORDER.indexOf(a.period) - GROWTH_ORDER.indexOf(b.period));

  const indexSymbol = data.index_symbol ?? null;
  return {
    state: 'content',
    source: response.source,
    sourceLabel: analystSourceLabel(response.source),
    rows,
    indexSymbol,
    indexName: indexName(indexSymbol),
    showIndex: available.includes('index'),
    showIndustry: available.includes('industry'),
    showSector: available.includes('sector'),
  };
}

/** Pourquoi la référence mérite une phrase : elle ne suit pas la place de cotation. */
export function growthIndexNote(view, symbol = '') {
  if (!view || view.state !== 'content' || !view.indexSymbol) return null;
  const name = view.indexName ? ` (${view.indexName})` : '';
  const head = `Référence servie par Yahoo Finance : ${view.indexSymbol}${name}, affichée telle quelle.`;
  if (view.indexSymbol === 'SP5' && symbol.includes('.')) {
    return `${head} Yahoo compare aussi les titres cotés hors des États-Unis à cet indice américain : c'est le choix de la source, pas une référence locale.`;
  }
  return head;
}

/**
 * Teinte d'une croissance : son SIGNE, rien d'autre. Pas de comparaison au
 * titre de référence — « au-dessus de l'indice » serait un verdict que la
 * source ne formule pas.
 */
export function growthTone(value) {
  if (isMissing(value) || value === 0) return 'neutral';
  return value > 0 ? 'positive' : 'negative';
}

// --- /price-target ------------------------------------------------------------

export function priceTargetSourceLabel(target) {
  return analystSourceLabel(target?.source) ?? null;
}

/** Enveloppe `/price-target` (forme FMP quelle que soit la source) → carte. */
export function priceTargetFromResponse(response) {
  const rows = response?.data;
  if (!Array.isArray(rows) || rows.length === 0) return null;
  const row = rows[0];
  return {
    priceTargetAvg: row.targetConsensus ?? null,
    priceTargetHigh: row.targetHigh ?? null,
    priceTargetLow: row.targetLow ?? null,
    priceTargetMedian: row.targetMedian ?? null,
    analystCount: row.numberOfAnalystOpinions ?? null,
    source: response.source ?? null,
  };
}
