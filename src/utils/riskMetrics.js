/**
 * Onglet Risque — vues PURES de `GET /ticker/{s}/risk-metrics` (back PR #102,
 * décisions : `finterminal-back/docs/risk-performance.md`).
 *
 * Le dépôt n'a pas de lanceur de tests React : la logique sort des composants
 * et se vérifie par `scripts/check-risk-quality.mjs` sur des payloads RÉELS de
 * production — même découpage que `analysts.js`.
 *
 * ## Le front ne calcule AUCUN chiffre financier
 *
 * Drawdown, VaR, bêta, rendements glissants et force relative arrivent calculés.
 * Ce module ne fait que trier, nommer et formater. En particulier :
 *
 * - les `*_pct` sont DÉJÀ en pourcentage (`alreadyPercent`) ;
 * - `excess_return_pt` est un écart en POINTS, pas un pourcentage — même piège
 *   que `delta_annualized_pt` dans `PerformanceHeader` ;
 * - un bêta, une corrélation, un R² ne sont pas des pourcentages.
 *
 * ## Une mesure nulle dit POURQUOI, et combien il manque
 *
 * Toute mesure à seuil arrive sous la forme `{value, unavailable_reason,
 * observations, observations_required}` (`metric()` côté back). `metricView`
 * en tire le texte, la raison traduite et « N / requis observations ». Le
 * compte n'est affiché que s'il est servi — jamais reconstruit.
 */

import { formatNumber, formatPercent } from './format.js';
import { formatDateShort } from './date.js';
import { sessionCloseLines } from './sessionClose.js';
import {
  benchmarkSelectionLabel,
  marketLabel,
  REGRESSION_ROWS,
  riskPriceSeriesLabel,
  riskReasonLabel,
  TRAILING_HORIZONS,
  varMethodLabel,
} from '../components/risk/labels.js';

export const isMissing = (value) =>
  value === null || value === undefined || (typeof value === 'number' && Number.isNaN(value));

// --- Formatage par nature -------------------------------------------------------

/**
 * Formate une valeur selon sa NATURE, jamais selon sa voisine.
 *
 *   ratio         bêta, corrélation, Sharpe…     « 1,183 »
 *   pct           `*_pct` signé, déjà en %       « +5,91 % »
 *   pct_unsigned  `*_pct` sans signe             « 24,01 % »
 *   loss_pct      VaR/CVaR : perte en %, positive « 2,72 % »
 *   points        écart entre deux taux          « +25,28 pt »
 *   fraction      0,1488 = 14,88 %               « +14,88 % »
 */
export function formatByKind(value, kind) {
  if (isMissing(value)) return '—';
  switch (kind) {
    case 'ratio':
      return formatNumber(value, 3);
    case 'pct':
      return formatPercent(value, { alreadyPercent: true, withSign: true });
    case 'pct_unsigned':
    case 'loss_pct':
      return formatPercent(value, { alreadyPercent: true, withSign: false });
    case 'points': {
      const sign = value > 0 ? '+' : '';
      return `${sign}${formatNumber(value, 2)} pt`;
    }
    case 'fraction':
      return formatPercent(value, { withSign: true });
    default:
      return formatNumber(value, 2);
  }
}

/**
 * Sous le seuil : « 134 / 756 observations » (ce qu'on a sur ce qu'il faut).
 * Au-dessus : « 1 254 observations (seuil 378) » — « 1 254 / 378 » se lirait
 * comme une fraction. Rien si l'un des deux comptes n'est pas servi.
 */
export function observationsText(observations, required) {
  if (isMissing(observations) || isMissing(required)) return null;
  if (observations < required) {
    return `${formatNumber(observations, 0)} / ${formatNumber(required, 0)} observations`;
  }
  return `${formatNumber(observations, 0)} observations (seuil ${formatNumber(required, 0)})`;
}

/**
 * « disponible à partir de 756 observations — 134 aujourd'hui ». Réservé à
 * `insufficient_history` : c'est la seule raison qui se lève avec le temps.
 */
export function pendingText(block) {
  if (!block || block.unavailable_reason !== 'insufficient_history') return null;
  if (isMissing(block.observations_required)) return null;
  const now = isMissing(block.observations)
    ? ''
    : ` — ${formatNumber(block.observations, 0)} aujourd’hui`;
  return `disponible à partir de ${formatNumber(block.observations_required, 0)} observations${now}`;
}

/**
 * Une mesure à seuil → ce que l'écran affiche.
 *
 * `null` (bloc absent) et `value: null` sont deux cas : le premier n'a ni
 * raison ni compte, le second les porte. On lit la raison AVANT la valeur :
 * une valeur servie avec une raison n'existe pas dans le contrat back, mais si
 * elle arrivait, la raison l'emporterait.
 */
export function metricView(block, kind) {
  if (!block) {
    return { missing: true, text: '—', reason: null, count: null, pending: null };
  }
  const missing = Boolean(block.unavailable_reason) || isMissing(block.value);
  return {
    missing,
    value: missing ? null : block.value,
    text: missing ? '—' : formatByKind(block.value, kind),
    reason: missing ? riskReasonLabel(block.unavailable_reason) : null,
    count: observationsText(block.observations, block.observations_required),
    pending: missing ? pendingText(block) : null,
  };
}

// --- Indice de référence ----------------------------------------------------------

/**
 * L'indice, la règle qui l'a choisi, et les deux drapeaux de décalage.
 *
 * Toujours rendu, y compris quand la régression est suspendue : c'est ce bloc
 * qui dit POURQUOI elle l'est.
 */
export function benchmarkView(data) {
  const b = data?.benchmark ?? {};
  const selection = benchmarkSelectionLabel(b.selection);
  let rule = null;
  if (b.selection === 'market_rule') {
    const m = marketLabel(b.rule_key);
    rule = m ? `${selection} (${m})` : selection;
  } else if (b.selection === 'portfolio_mapping') {
    rule = b.rule_key ? `${selection} (ligne ${b.rule_key})` : selection;
  } else {
    rule = selection;
  }

  const notes = [];
  if (b.currency_mismatch) {
    notes.push(
      `Devises différentes : le titre cote en ${data.currency ?? '—'}, l’indice en ${
        b.currency ?? '—'
      }. Le bêta mélange le risque du titre et celui du change entre les deux.`
    );
  }
  if (b.close_time_mismatch) {
    notes.push(
      `Clôtures dans deux fuseaux (${data.exchange_timezone ?? '—'} contre ${
        b.exchange_timezone ?? '—'
      }) : le bêta quotidien est écrasé par l’asynchronisme. Le bêta hebdomadaire est la lecture à privilégier.`
    );
  }

  return {
    symbol: b.symbol ?? null,
    name: b.name ?? null,
    currency: b.currency ?? null,
    timezone: b.exchange_timezone ?? null,
    selection: b.selection ?? null,
    rule,
    symbolMarket: marketLabel(b.symbol_market),
    unavailable: b.unavailable_reason ? riskReasonLabel(b.unavailable_reason) : null,
    currencyMismatch: b.currency_mismatch ?? null,
    closeTimeMismatch: b.close_time_mismatch ?? null,
    notes,
    priceSeries: riskPriceSeriesLabel(b.price_series),
  };
}

// --- Drawdown ---------------------------------------------------------------------

/**
 * Bloc drawdown (titre, portefeuille ou benchmark : même forme back).
 *
 * `max_drawdown_pct` à 0 est un FAIT (jamais reculé) : `recovered` est alors
 * `null`, rien à récupérer. On ne le traite pas comme une absence.
 */
export function drawdownView(dd) {
  if (!dd) return null;
  if (dd.unavailable_reason || isMissing(dd.max_drawdown_pct)) {
    return {
      state: 'unavailable',
      reason: riskReasonLabel(dd.unavailable_reason),
      sessions: dd.sessions ?? null,
    };
  }
  let recovery;
  if (dd.recovered === true) {
    recovery = `récupéré le ${formatDateShort(dd.recovery_date)} (${formatNumber(
      dd.recovery_sessions,
      0
    )} séances après le creux, ${formatNumber(dd.peak_to_recovery_days, 0)} jours après le pic)`;
  } else if (dd.recovered === false) {
    recovery = 'pas encore récupéré';
  } else {
    recovery = 'aucun recul sur la période';
  }
  return {
    state: 'content',
    max: dd.max_drawdown_pct,
    maxText: formatByKind(dd.max_drawdown_pct, 'pct'),
    peakDate: dd.peak_date ?? null,
    troughDate: dd.trough_date ?? null,
    recovered: dd.recovered ?? null,
    recovery,
    current: dd.current_drawdown_pct ?? null,
    currentText: formatByKind(dd.current_drawdown_pct, 'pct'),
    currentPeakDate: dd.current_peak_date ?? null,
    firstSession: dd.first_session ?? null,
    lastSession: dd.last_session ?? null,
    sessions: dd.sessions ?? null,
    priceSeries: riskPriceSeriesLabel(dd.price_series),
  };
}

/**
 * Courbe « sous l'eau » : `[date, pct]` → lignes recharts.
 *
 * Aucun échantillonnage ni lissage ici : le back sert déjà le PIRE point de
 * chaque semaine ISO, pour que la courbe descende exactement jusqu'au
 * drawdown maximal affiché à côté.
 */
export function underwaterRows(underwater) {
  const points = Array.isArray(underwater?.points) ? underwater.points : [];
  return points
    .filter((p) => Array.isArray(p) && p[0])
    .map(([date, dd]) => ({ date, dd: isMissing(dd) ? null : dd }));
}

/**
 * Une graduation par année : la première semaine servie de chaque année. Sans
 * cela recharts répartit ses graduations à pas fixe et écrit deux fois la même
 * année.
 */
export function yearTicks(rows) {
  const out = [];
  let last = null;
  for (const r of rows) {
    const y = String(r.date).slice(0, 4);
    if (y !== last) {
      out.push(r.date);
      last = y;
    }
  }
  return out;
}

/** Plancher d'axe arrondi aux 5 points inférieurs, plafond à 0. */
export function underwaterDomain(rows) {
  const known = rows.map((r) => r.dd).filter((v) => !isMissing(v));
  if (known.length === 0) return [-1, 0];
  const min = Math.min(...known);
  return [Math.min(-5, Math.floor(min / 5) * 5), 0];
}

// --- VaR / CVaR -------------------------------------------------------------------

export function varRows(varBlock) {
  const levels = varBlock?.levels ?? {};
  return ['95', '99']
    .filter((k) => levels[k])
    .map((k) => {
      const l = levels[k];
      const missing = Boolean(l.unavailable_reason) || isMissing(l.var_pct);
      return {
        key: k,
        label: `${k} %`,
        missing,
        varText: missing ? '—' : formatByKind(l.var_pct, 'loss_pct'),
        cvarText: missing ? '—' : formatByKind(l.cvar_pct, 'loss_pct'),
        count: observationsText(l.observations, l.observations_required),
        tail: l.tail_observations ?? null,
        reason: missing ? riskReasonLabel(l.unavailable_reason) : null,
        pending: missing ? pendingText({ ...l, value: null }) : null,
      };
    });
}

export function varMeta(varBlock) {
  if (!varBlock) return null;
  return {
    horizon: varBlock.horizon_sessions ?? null,
    method: varMethodLabel(varBlock.method),
    priceSeries: riskPriceSeriesLabel(varBlock.price_series),
    windowFirst: varBlock.window_first_session ?? null,
    windowLast: varBlock.window_last_session ?? null,
    tenDayReason: varBlock.ten_day === null ? riskReasonLabel(varBlock.ten_day_unavailable_reason) : null,
    tenDayNote: varBlock.ten_day_note ?? null,
  };
}

// --- Régression -------------------------------------------------------------------

/**
 * Bêta quotidien ET hebdomadaire, côte à côte, jamais l'un à la place de
 * l'autre. `unavailable` quand l'indice manque : le bloc entier est suspendu
 * avec la raison du back.
 */
export function regressionView(regression) {
  if (!regression) return { state: 'unavailable', reason: null };
  if (regression.unavailable_reason || (!regression.daily && !regression.weekly)) {
    return { state: 'unavailable', reason: riskReasonLabel(regression.unavailable_reason) };
  }
  const rows = REGRESSION_ROWS.map((def) => ({
    ...def,
    daily: metricView(regression.daily?.[def.key] ?? null, def.kind),
    weekly: metricView(regression.weekly?.[def.key] ?? null, def.kind),
  }));
  const a = regression.alignment ?? null;
  return {
    state: 'content',
    rows,
    dailyObservations: regression.daily?.observations ?? null,
    weeklyObservations: regression.weekly?.observations ?? null,
    weeklyRule: regression.weekly?.rule ?? null,
    priceSeries: riskPriceSeriesLabel(regression.price_series),
    excessOfRiskFree: regression.excess_of_risk_free ?? null,
    alignment: a
      ? {
          first: a.window_first_session ?? null,
          last: a.window_last_session ?? null,
          common: a.common_sessions ?? null,
          droppedSymbol: a.sessions_dropped_symbol ?? null,
          droppedBenchmark: a.sessions_dropped_benchmark ?? null,
        }
      : null,
  };
}

// --- Rendements glissants ---------------------------------------------------------

function returnCell(block, key = 'cumulative_pct') {
  if (!block) return { text: '—', reason: null };
  const missing = Boolean(block.unavailable_reason) || isMissing(block[key]);
  return {
    text: missing ? '—' : formatByKind(block[key], 'pct'),
    value: missing ? null : block[key],
    reason: missing ? riskReasonLabel(block.unavailable_reason) : null,
  };
}

/**
 * Une ligne par horizon. Le rendement total et le prix seul sont deux séries
 * différentes (cf. `total_return_rule`) ; la force relative se lit contre le
 * PRIX de l'indice, sur les mêmes bornes que le prix du titre.
 */
export function trailingRows(trailing) {
  const t = trailing ?? {};
  return TRAILING_HORIZONS.map(({ key, label }) => {
    const e = t[key] ?? null;
    const rel = e?.relative ?? null;
    const relMissing = !rel || Boolean(rel.unavailable_reason) || isMissing(rel.relative_strength_pct);
    return {
      key,
      label,
      startDate: e?.total_return?.start_date ?? e?.price_return?.start_date ?? null,
      endDate: e?.total_return?.end_date ?? e?.price_return?.end_date ?? null,
      total: returnCell(e?.total_return),
      totalAnnualized: returnCell(e?.total_return, 'annualized_pct'),
      price: returnCell(e?.price_return),
      benchmark: returnCell(e?.benchmark_price_return),
      benchmarkDates:
        e?.benchmark_price_return?.start_date
          ? [e.benchmark_price_return.start_date, e.benchmark_price_return.end_date]
          : null,
      relative: {
        text: relMissing ? '—' : formatByKind(rel.relative_strength_pct, 'pct'),
        value: relMissing ? null : rel.relative_strength_pct,
        reason: relMissing ? riskReasonLabel(rel?.unavailable_reason) : null,
      },
      excess: {
        text: relMissing ? '—' : formatByKind(rel.excess_return_pt, 'points'),
        value: relMissing ? null : rel.excess_return_pt ?? null,
      },
    };
  });
}

// --- Vue d'ensemble ---------------------------------------------------------------

/**
 * États :
 * - `unavailable` : 404 `out_of_coverage` (moins de deux séances), traduit par
 *   `fetchTickerData` — le `detail` du back est rendu tel quel ;
 * - `content`.
 * Un 503 (source de prix en panne) reste une erreur de la requête.
 */
export function riskMetricsView(response) {
  if (!response) return null;
  if (response.unavailable) {
    return { state: 'unavailable', reason: response.detail ?? null };
  }
  const d = response.data;
  if (!d) return null;
  return {
    state: 'content',
    source: response.source ?? null,
    symbol: d.symbol ?? response.symbol ?? null,
    asOf: d.as_of ?? null,
    sessionLines: sessionCloseLines(d.session_check, 'Mesures calculées'),
    computedAt: d.computed_at ?? null,
    currency: d.currency ?? null,
    timezone: d.exchange_timezone ?? null,
    coverage: d.coverage ?? null,
    estimationYears: d.params?.estimation_window_years ?? null,
    lookback: d.params?.lookback_period ?? null,
    dividendsLoaded: d.params?.dividends_loaded ?? null,
    fxConverted: d.params?.fx_converted ?? null,
    benchmark: benchmarkView(d),
    drawdown: drawdownView(d.drawdown),
    underwater: underwaterRows(d.drawdown?.underwater),
    underwaterRule: d.drawdown?.underwater?.rule ?? null,
    var: varRows(d.var),
    varMeta: varMeta(d.var),
    regression: regressionView(d.regression),
    trailing: trailingRows(d.trailing_returns),
    assumptions: Array.isArray(d.assumptions) ? d.assumptions : [],
  };
}
