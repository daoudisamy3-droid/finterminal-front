/**
 * Carte « Performance » du portefeuille — vue PURE de
 * `GET /portfolio/performance` (back PR #102).
 *
 * ## Aucun rendement n'est calculé ici
 *
 * La courbe de `/portfolio/history` INCLUT les versements (+314 % au
 * 2026-09-16 quand le TWR fait +23,30 %) : un rendement lu dessus serait faux,
 * et une volatilité lue dessus vaudrait 139 %. Le TWR, le XIRR et la variation
 * de valeur arrivent tous calculés ; ce module les range et les nomme.
 *
 * ## Deux unités dans le même payload
 *
 * - `twr.*_pct`, `benchmark.twr_*_pct`, `value_change.change_pct`,
 *   `risk_free.mean_annual_pct`, `*.drawdown.*_pct` : DÉJÀ en pourcentage ;
 * - `money_weighted.xirr` : une FRACTION (0,1488 = 14,88 %), recopiée de
 *   `/summary`. Le formater comme ses voisins l'afficherait à 0,15 %.
 *
 * ## Les ratios en attente sont AFFICHÉS, avec leur compteur
 *
 * Au 2026-09-16 le portefeuille a 134 observations ; le Sharpe en demande 756.
 * Masquer la ligne laisserait croire qu'elle n'existe pas ; afficher un chiffre
 * serait pire (écart-type ~1,4 à 134 observations). La ligne dit quand elle
 * arrivera.
 */

import { formatCurrency, formatNumber, formatPercent } from './format.js';
import { performanceBridgeView } from './performanceBridge.js';
import { activeContributionView } from './activeContribution.js';
import { performanceSessionLines } from './performanceSession.js';
import { performanceAssumptions } from '../components/portfolio/performanceAssumptionsLabels.js';
import {
  drawdownView,
  formatByKind,
  isMissing,
  metricView,
  observationsText,
  pendingText,
} from './riskMetrics.js';
import {
  PORTFOLIO_OWN_METRICS,
  PORTFOLIO_RELATIVE_METRICS,
  moneyWeightedReasonLabel,
  performanceUnavailableLabel,
  riskPriceSeriesLabel,
  riskReasonLabel,
} from '../components/risk/labels.js';

function metricRows(block, defs) {
  return defs.map((def) => ({
    key: def.key,
    label: def.label,
    ...metricView(block?.[def.key] ?? null, def.kind),
  }));
}

/** VaR 95/99 d'un bloc portefeuille ou benchmark, à la forme d'une mesure. */
function varMetricRows(varBlock) {
  const levels = varBlock?.levels ?? {};
  return ['95', '99']
    .filter((k) => levels[k])
    .map((k) => {
      const l = levels[k];
      const missing = Boolean(l.unavailable_reason) || isMissing(l.var_pct);
      return {
        key: `var_${k}`,
        label: `VaR / CVaR ${k} % à 1 jour`,
        missing,
        text: missing
          ? '—'
          : `${formatByKind(l.var_pct, 'loss_pct')} / ${formatByKind(l.cvar_pct, 'loss_pct')}`,
        reason: missing ? riskReasonLabel(l.unavailable_reason) : null,
        count: observationsText(l.observations, l.observations_required),
        pending: missing ? pendingText(l) : null,
      };
    });
}

function ownBlockRows(block) {
  if (!block) return [];
  const [vol, ...ratios] = metricRows(block, PORTFOLIO_OWN_METRICS);
  return [vol, ...varMetricRows(block.var), ...ratios];
}

/**
 * LE MIRR, À CÔTÉ DU XIRR — forme **v2** de `/portfolio/performance`.
 *
 * ## Les TROIS mesures ne se réconcilient pas, et l'écran ne les classe pas
 *
 * Le TWR pondère le TEMPS, le XIRR pondère l'ARGENT, le MIRR pondère l'argent
 * **sous une hypothèse de réinvestissement EXPLICITE**. Ce ne sont pas trois
 * versions d'un même chiffre, et il n'existe aucun ordre entre elles : « le
 * MIRR est plus bas » n'est pas une sous-performance, c'est la conséquence
 * arithmétique du taux qu'on a POSÉ.
 *
 * ## La conséquence arithmétique est SERVIE, pas déduite ici
 *
 * `mirr_vs_xirr_pp` est servi (−19,22 points mesurés le 2026-10-10) et rendu
 * tel quel. La phrase servie à côté cite un nom de champ et un chemin du dépôt :
 * l'écran a la sienne (F47). Le front ne soustrait rien et ne compare rien :
 * `mirrBelowXirr` est un booléen tiré de deux champs servis, et il ne sert qu'à
 * choisir entre deux formulations factuelles — jamais à écrire un verdict.
 *
 * ## Les deux taux sont POSÉS, donc toujours affichés avec leur source
 *
 * Financement et réinvestissement valent tous deux l'€STR servi dans
 * `risk_free` du même payload — zéro appel réseau de plus, et un âge qui se
 * mesure (`age_days`) au lieu d'être oublié. `overridden` dit si l'appelant a
 * imposé un taux : une hypothèse imposée n'est pas la même chose qu'une
 * hypothèse par défaut, et les confondre masquerait qui a décidé.
 */
function mirrView(mw) {
  const reason = mw.mirr_unavailable_reason ?? null;
  const assumption = mw.mirr_rate_assumption ?? null;
  const below =
    !isMissing(mw.mirr) && !isMissing(mw.xirr) && reason === null
      ? mw.mirr < mw.xirr
      : null;
  return {
    text: reason ? '—' : formatByKind(mw.mirr, 'fraction'),
    value: reason ? null : mw.mirr ?? null,
    unavailable: reason,
    unavailableLabel: moneyWeightedReasonLabel(reason),
    windowDays: mw.mirr_window_days ?? null,
    valuationDate: mw.mirr_valuation_date ?? null,
    firstCashFlow: mw.mirr_first_cash_flow ?? null,
    cashFlows: mw.mirr_cash_flows ?? null,
    dayCount: mw.mirr_day_count ?? null,
    annualized: mw.mirr_annualized ?? null,
    horizonWarning: mw.mirr_horizon_warning === true,
    horizonBelowDays: mw.mirr_horizon_warning_below_days ?? null,
    // UN TAUX POSÉ N'A PAS DE SIGNE, et c'est ce qui le distingue d'un
    // rendement. `formatByKind(x, 'fraction')` préfixe un `+` : il est fait
    // pour le MIRR et le XIRR, qui sont des rendements et dont la direction se
    // lit. Appliqué à l'hypothèse, il affichait « +2,09 % » là où la même
    // valeur, servie comme moyenne de la fenêtre €STR dans
    // `mirr_rate_assumption.mean_annual_pct` et rendue en `pct_unsigned`,
    // s'affichait « 2,09 % » — DEUX écritures du MÊME nombre sur le MÊME
    // écran, qui se lisent comme deux mesures. Même classe de défaut que le
    // centime d'écart entre la grille de sensibilité et la carte qu'elle
    // encadre. Les deux taux posés sont donc NON SIGNÉS, et les deux chiffres
    // coïncident à l'écran parce qu'ils coïncident dans le payload.
    financeRateText: isMissing(mw.mirr_finance_rate)
      ? '—'
      : formatPercent(mw.mirr_finance_rate, { withSign: false }),
    financeRate: mw.mirr_finance_rate ?? null,
    financeRateSource: mw.mirr_finance_rate_source ?? null,
    financeRateOverridden: mw.mirr_finance_rate_overridden ?? null,
    reinvestmentRateText: isMissing(mw.mirr_reinvestment_rate)
      ? '—'
      : formatPercent(mw.mirr_reinvestment_rate, { withSign: false }),
    reinvestmentRate: mw.mirr_reinvestment_rate ?? null,
    reinvestmentRateSource: mw.mirr_reinvestment_rate_source ?? null,
    reinvestmentRateOverridden: mw.mirr_reinvestment_rate_overridden ?? null,
    // Les deux taux posés valent-ils la MÊME chose ? Mesuré : oui aujourd'hui,
    // les deux à l'€STR. Le jour où ils divergeraient, la phrase de l'écran
    // doit en nommer deux et non un.
    ratesAgree:
      isMissing(mw.mirr_finance_rate) || isMissing(mw.mirr_reinvestment_rate)
        ? null
        : mw.mirr_finance_rate === mw.mirr_reinvestment_rate,
    assumption: assumption
      ? {
          name: assumption.name ?? null,
          author: assumption.author ?? null,
          source: assumption.source ?? null,
          series: assumption.series ?? null,
          dayCount: assumption.day_count ?? null,
          method: assumption.method ?? null,
          referenceUrl: assumption.reference_url ?? null,
          meanText: isMissing(assumption.mean_annual_pct)
            ? '—'
            : formatByKind(assumption.mean_annual_pct, 'pct_unsigned'),
          firstDate: assumption.first_date ?? null,
          lastDate: assumption.last_date ?? null,
          ageDays: assumption.age_days ?? null,
        }
      : null,
    formula: mw.mirr_formula ?? null,
    // SERVI, jamais soustrait ici.
    vsXirrText: formatByKind(mw.mirr_vs_xirr_pp, 'points'),
    mirrBelowXirr: below,
  };
}

/**
 * États :
 * - `unavailable` : `unavailable_reason` à la racine (toujours un 200) ;
 * - `content`.
 */
export function portfolioPerformanceView(payload) {
  if (!payload) return null;
  if (payload.unavailable_reason) {
    const incomplete = Array.isArray(payload.incomplete_dates) ? payload.incomplete_dates : [];
    return {
      state: 'unavailable',
      reason:
        performanceUnavailableLabel(payload.unavailable_reason) ??
        'Performance indisponible pour une raison que cet écran ne sait pas nommer.',
      incompleteDates: incomplete,
      asOf: payload.as_of ?? null,
    };
  }

  const twr = payload.twr ?? {};
  const mw = payload.money_weighted ?? null;
  const vc = payload.value_change ?? null;
  const bench = payload.benchmark ?? {};
  const rf = payload.risk_free ?? {};
  const rel = payload.relative ?? {};
  const cov = payload.coverage ?? {};

  const benchUnavailable = bench.unavailable_reason
    ? riskReasonLabel(bench.unavailable_reason)
    : null;
  const relUnavailable = rel.unavailable_reason ? riskReasonLabel(rel.unavailable_reason) : null;

  return {
    state: 'content',
    asOf: payload.as_of ?? null,
    computedAt: payload.computed_at ?? null,
    baseCurrency: payload.base_currency ?? null,
    formula: payload.method?.formula ?? null,
    twr: {
      cumulativeText: formatByKind(twr.cumulative_pct, 'pct'),
      cumulative: twr.cumulative_pct ?? null,
      // `annualized: false` : le back n'a pas annualisé (fenêtre nulle), et on
      // ne le fait pas à sa place.
      annualizedText: twr.annualized ? formatByKind(twr.annualized_pct, 'pct') : '—',
      annualized: twr.annualized ? twr.annualized_pct ?? null : null,
      windowDays: twr.window_days ?? null,
      horizonWarning: twr.horizon_warning === true,
      horizonBelowDays: twr.horizon_warning_below_days ?? null,
    },
    moneyWeighted: mw
      ? {
          text: mw.xirr_unavailable_reason ? '—' : formatByKind(mw.xirr, 'fraction'),
          value: mw.xirr_unavailable_reason ? null : mw.xirr ?? null,
          unavailable: mw.xirr_unavailable_reason ?? null,
          unavailableLabel: moneyWeightedReasonLabel(mw.xirr_unavailable_reason ?? null),
          valuationDate: mw.xirr_valuation_date ?? null,
          windowDays: mw.xirr_window_days ?? null,
          horizonWarning: mw.xirr_horizon_warning === true,
          note: mw.note ?? null,
          source: mw.source ?? null,
          mirr: mirrView(mw),
        }
      : null,
    valueChange: vc
      ? {
          firstText: formatCurrency(vc.first_value_eur, 'EUR'),
          lastText: formatCurrency(vc.last_value_eur, 'EUR'),
          changeText: formatByKind(vc.change_pct, 'pct'),
        }
      : null,
    portfolio: {
      observations: payload.portfolio?.observations ?? null,
      drawdown: drawdownView(payload.portfolio?.drawdown),
      rows: ownBlockRows(payload.portfolio),
    },
    benchmark: {
      symbol: bench.symbol ?? null,
      name: bench.name ?? null,
      currency: bench.currency ?? null,
      convertedTo: bench.converted_to ?? null,
      priceSeries: riskPriceSeriesLabel(bench.price_series),
      unavailable: benchUnavailable,
      cumulativeText: formatByKind(bench.twr_cumulative_pct, 'pct'),
      annualizedText: formatByKind(bench.twr_annualized_pct, 'pct'),
      referenceCloseDate: bench.reference_close_date ?? null,
      carriedForward: bench.carried_forward_sessions ?? null,
      observations: bench.observations ?? null,
      drawdown: benchUnavailable ? null : drawdownView(bench.drawdown),
      rows: benchUnavailable ? [] : ownBlockRows(bench),
    },
    relative: {
      unavailable: relUnavailable,
      observations: rel.observations ?? null,
      mergedSessions: rel.merged_sessions ?? null,
      rows: relUnavailable ? [] : metricRows(rel, PORTFOLIO_RELATIVE_METRICS),
    },
    riskFree: {
      name: rf.name ?? null,
      source: rf.source ?? null,
      series: rf.series ?? null,
      dayCount: rf.day_count ?? null,
      meanText: isMissing(rf.mean_annual_pct)
        ? '—'
        : formatByKind(rf.mean_annual_pct, 'pct_unsigned'),
      firstDate: rf.first_date ?? null,
      lastDate: rf.last_date ?? null,
      unavailable: rf.unavailable_reason ? riskReasonLabel(rf.unavailable_reason) : null,
    },
    coverage: {
      firstSession: cov.first_session ?? null,
      lastSession: cov.last_session ?? null,
      sessions: cov.sessions ?? null,
      statisticsReturns: cov.statistics_returns ?? null,
      mergedSessions: cov.merged_sessions ?? null,
      cashFlows: cov.cash_flows ?? null,
    },
    assumptions: performanceAssumptions(payload),
    fxSource: payload.fx_source ?? null,
    bridge: performanceBridgeView(payload.bridge),
    activeContribution: activeContributionView(payload.active_contribution),
    sessionLines: performanceSessionLines(payload.session_check),
  };
}

/** « 197 jours, sous le seuil de 365 » — ou rien si l'horizon suffit. */
export function horizonWarningText(twr) {
  if (!twr?.horizonWarning) return null;
  const below = isMissing(twr.horizonBelowDays)
    ? ''
    : `, sous le seuil de ${formatNumber(twr.horizonBelowDays, 0)} jours`;
  return `Fenêtre de ${formatNumber(twr.windowDays, 0)} jours${below} : l’annualisation étend une fenêtre de moins d’un an à une année entière et amplifie le chiffre, dans un sens comme dans l’autre. Le TWR cumulé est la lecture sûre.`;
}
