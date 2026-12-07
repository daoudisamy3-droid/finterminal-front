import { AlertTriangle } from 'lucide-react';
import { DataUnavailable, ExpandableNote, LoadingSkeleton } from '../ui';
import { usePortfolioBenchmark } from '../../hooks/usePortfolioBenchmark';
import { formatCurrency, formatNumber, formatPercent } from '../../utils/format';
import { formatDateShort } from '../../utils/date';
import { benchmarkPriceLine } from '../../utils/benchmarkPriceDate';
import { refusePartialRate } from '../../utils/unvaluedLine';
import {
  benchmarkMethodLabel,
  priceSeriesLabel,
  seriesUnavailableReasonLabel,
} from './labels';

const isMissing = (value) =>
  value === null || value === undefined || Number.isNaN(value);

/**
 * L'ÉCART EST EN POINTS, PAS EN POURCENTAGE.
 *
 * `delta_annualized_pt` est déjà multiplié par 100 côté back : 0,4770327 moins
 * 0,3857223 vaut 0,0913104, et le champ sert 9,131044. Trois lectures, une
 * seule juste :
 *
 *   formatPercent(9.131044)                        « +913,10 % »  faux x100
 *   formatPercent(9.131044, {alreadyPercent:true}) « +9,13 % »    juste en
 *                                                  chiffre, FAUX en sens
 *   formatNumber(9.131044, 2) + « pt »             « +9,13 pt »
 *
 * La deuxième est le piège : un écart entre deux taux se dit en POINTS, et
 * « +9,13 % » se lirait comme un rendement relatif — « le portefeuille fait
 * 9 % de mieux » au lieu de « il fait 9 points de plus ». Sur des taux de
 * 47,70 % et 38,57 %, les deux phrases n'ont pas la même valeur.
 *
 * Le formateur se choisit sur l'UNITÉ, jamais sur le voisin. Même leçon que
 * `total_shareholder_return` dans `PayVsPerformanceChart`.
 */
function formatPoints(value) {
  if (isMissing(value)) return '—';
  const sign = value > 0 ? '+' : '';
  return `${sign}${formatNumber(value, 2)} pt`;
}

function formatSignedEur(value) {
  if (isMissing(value)) return '—';
  const sign = value > 0 ? '+' : '';
  return `${sign}${formatCurrency(value, 'EUR')}`;
}

/**
 * Une carte de taux.
 *
 * `muted` vient de `horizon_warning` et c'est le cœur de l'arbitrage : tant que
 * la fenêtre est sous le seuil, AUCUNE couleur sémantique n'est employée, pas
 * même sur l'écart. « +47,70 % » en vert vif au-dessus de la phrase qui le
 * relativise se lit comme un trophée, et l'œil prend la couleur avant le badge.
 * Le gris est le seul rendu qui fasse porter l'avertissement par le chiffre
 * lui-même.
 *
 * Le jour où `horizon_warning` passe à `false`, les chiffres reprennent leur
 * couleur : c'est le CHIFFRE qui change, pas un avertissement qui s'ajoute.
 */
function RateCard({ label, sublabel, value, windowDays, muted, tone, footer, reason }) {
  const toneClass = muted
    ? 'text-text-secondary'
    : tone === 'positive'
    ? 'text-semantic-positive'
    : tone === 'negative'
    ? 'text-semantic-negative'
    : 'text-text-primary';

  return (
    <div className="bg-bg-card border border-border rounded-card p-4 flex flex-col gap-2">
      <div>
        <div className="text-xxs uppercase tracking-wider text-text-tertiary">
          {label}
        </div>
        {sublabel && (
          <div className="text-xxs text-text-tertiary font-sans normal-case mt-0.5 truncate">
            {sublabel}
          </div>
        )}
      </div>

      <div className={`font-mono text-2xl font-semibold font-tabular ${toneClass}`}>
        {value}
      </div>

      <div className="flex items-center gap-2 flex-wrap">
        {!isMissing(windowDays) && (
          <span
            className="inline-flex items-center px-1.5 py-0.5 rounded-badge bg-bg-hover border border-border text-text-tertiary text-xxs font-mono font-tabular"
            title="Fenêtre sur laquelle le taux est annualisé"
          >
            {formatNumber(windowDays, 0)} j
          </span>
        )}
        {footer && (
          <span className="text-xxs text-text-tertiary font-sans">{footer}</span>
        )}
      </div>

      {reason && (
        <div className="text-xxs text-text-tertiary font-sans leading-relaxed">
          {reason}
        </div>
      )}
    </div>
  );
}

/**
 * En-tête de performance — les deux taux et leur écart.
 *
 * Section AUTONOME : son propre hook, ses propres états. Une panne de
 * `/benchmark` ne peut pas emporter la page, exactement comme `RiskSection`.
 *
 * **Les trois chiffres viennent du MÊME payload.** `portfolio.xirr` de
 * `/benchmark` vaut le `totals.xirr` de `/summary` — c'est le même nombre — mais
 * les lire au même endroit garantit qu'ils partagent la fenêtre, la date de
 * valorisation et la méthode. Piocher le taux du portefeuille dans `/summary` et
 * celui du benchmark ici les rendrait comparables par chance, pas par
 * construction.
 *
 * Pour la même raison, `totals.xirr_annualisation_caveat` de `/summary` n'est
 * PAS rendu ici : la 4e réserve de `/benchmark` dit la même chose, et afficher
 * les deux ferait cohabiter deux formulations du même compromis.
 *
 * `unpricedLines` (`totals.unpriced_lines` de `/summary`) ne sert qu'à REFUSER un
 * taux calculé sans la valeur d'une ligne détenue (F103, `refusePartialRate`).
 */
export default function PerformanceHeader({ unpricedLines = 0 }) {
  const { data: served, isLoading, isError } = usePortfolioBenchmark();
  const data = refusePartialRate(served, unpricedLines);

  if (isLoading) return <LoadingSkeleton className="h-[210px]" />;

  // Le back répond 200 avec sa raison quand il n'y a rien à comparer — un fait,
  // pas une panne. `<DataUnavailable/>` annoncerait un incident et inviterait à
  // retenter quelque chose qui ne changera pas.
  if (data?.unavailableReason) {
    const reason = seriesUnavailableReasonLabel(data.unavailableReason);
    return (
      <div className="bg-bg-card border border-border rounded-card p-4">
        <div className="text-xxs uppercase tracking-wider text-text-tertiary mb-2">
          Performance annualisée
        </div>
        <p className="text-xs text-text-secondary">
          {reason ?? 'Comparaison au benchmark indisponible.'}
        </p>
      </div>
    );
  }

  if (isError || !data) {
    return <DataUnavailable reason="Comparaison au benchmark indisponible" />;
  }

  const {
    portfolio,
    benchmark,
    deltaAnnualizedPt,
    deltaValueEur,
    xirrWindowDays,
    horizonWarning,
    horizonWarningBelowDays,
    valuationDate,
    cashFlows,
    amountsWithoutNetCashFlow,
    symbol,
    name,
    currency,
    method,
    priceSeries,
    caveats,
    rationale,
  } = data;

  const muted = horizonWarning === true;
  const priceLine = benchmarkPriceLine(data);

  // La fenêtre du taux BENCHMARK se lit à la RACINE : le bloc `benchmark` n'en
  // porte pas. Le bloc `portfolio` en a un, identique — on le lit là où il est
  // servi plutôt que d'inventer un champ voisin.
  const benchmarkWindow = xirrWindowDays;
  const portfolioWindow = portfolio.xirrWindowDays ?? xirrWindowDays;

  const deltaTone = isMissing(deltaAnnualizedPt)
    ? null
    : deltaAnnualizedPt >= 0
    ? 'positive'
    : 'negative';

  return (
    <div className="space-y-3">
      <div className="flex items-baseline justify-between gap-3 flex-wrap">
        <h2 className="text-xxs uppercase tracking-wider text-text-tertiary">
          Performance annualisée
        </h2>
        {valuationDate && (
          <span className="text-xxs text-text-tertiary font-sans">
            valorisé au{' '}
            <span className="font-mono font-tabular">
              {formatDateShort(valuationDate)}
            </span>
          </span>
        )}
      </div>

      {/* L'AVERTISSEMENT D'HORIZON, en toutes lettres et pas seulement en badge.
          Le badge donne la fenêtre, cette phrase dit ce qu'elle change. */}
      {muted && (
        <div className="flex items-start gap-2 border border-border rounded-card bg-bg-hover px-3 py-2">
          <AlertTriangle
            size={14}
            strokeWidth={1.5}
            className="text-text-tertiary shrink-0 mt-0.5"
          />
          <p className="text-xxs text-text-secondary leading-relaxed">
            Fenêtre de{' '}
            <span className="font-mono font-tabular">
              {formatNumber(xirrWindowDays, 0)} jours
            </span>
            {!isMissing(horizonWarningBelowDays) && (
              <>
                , sous le seuil de{' '}
                <span className="font-mono font-tabular">
                  {formatNumber(horizonWarningBelowDays, 0)}
                </span>
              </>
            )}{' '}
            : l’annualisation extrapole et amplifie des deux côtés. Ces trois
            chiffres ne se lisent jamais seuls — ils sont affichés en gris pour
            cette raison.
          </p>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <RateCard
          label="Portefeuille"
          // « rejoués » décrirait l'opération du BENCHMARK ; le portefeuille,
          // lui, a simplement eu ces flux. Le compte affiché est celui de
          // `/benchmark` (21), le seul de la page : `/summary` en sert 22 —
          // les mêmes flux plus la valeur terminale — et les deux nombres ne
          // doivent jamais paraître compter la même chose.
          sublabel={[
            isMissing(cashFlows) ? null : `${formatNumber(cashFlows, 0)} flux`,
            portfolio.firstCashFlow
              ? `depuis le ${formatDateShort(portfolio.firstCashFlow)}`
              : null,
          ]
            .filter(Boolean)
            .join(' · ')}
          value={formatPercent(portfolio.xirr)}
          windowDays={portfolioWindow}
          muted={muted}
          footer="annualisé"
          reason={
            portfolio.xirrUnavailableReason
              ? seriesUnavailableReasonLabel(portfolio.xirrUnavailableReason)
              : null
          }
        />

        <RateCard
          label={`Benchmark · ${symbol ?? '—'}`}
          sublabel={[name, currency].filter(Boolean).join(' · ')}
          value={formatPercent(benchmark.xirr)}
          windowDays={benchmarkWindow}
          muted={muted}
          footer="annualisé"
          reason={
            benchmark.xirrUnavailableReason
              ? seriesUnavailableReasonLabel(benchmark.xirrUnavailableReason)
              : null
          }
        />

        <RateCard
          label="Écart"
          sublabel="portefeuille moins benchmark"
          value={formatPoints(deltaAnnualizedPt)}
          windowDays={xirrWindowDays}
          muted={muted}
          tone={deltaTone}
          footer={
            isMissing(deltaValueEur)
              ? null
              : `${formatSignedEur(deltaValueEur)} en valeur`
          }
        />
      </div>

      {/* « valorisé au » date le portefeuille ; l'indice a sa propre date (F61). */}
      {priceLine && (
        <p className="text-xxs text-text-secondary leading-relaxed">{priceLine}</p>
      )}

      {/* LES RÉSERVES, SERVIES VERBATIM. Elles sont quatre : trois asymétries
          qui jouent toutes en faveur du benchmark, plus l'avertissement
          d'annualisation. Les réécrire ferait diverger deux descriptions du
          même compromis — même règle que `pricing.note`. */}
      <ExpandableNote
        label={
          caveats.length > 0
            ? `Ce que la comparaison ne dit pas (${formatNumber(caveats.length, 0)} réserves)`
            : 'Ce que la comparaison ne dit pas'
        }
        items={caveats}
        intro={
          <div className="space-y-0.5">
            {benchmarkMethodLabel(method) && (
              <div>Méthode : {benchmarkMethodLabel(method)}.</div>
            )}
            {priceSeriesLabel(priceSeries) && (
              <div>Série de prix : {priceSeriesLabel(priceSeries)}.</div>
            )}
            {/* 21 ici, 22 sur la carte du portefeuille, et JAMAIS côte à côte
                comme un même compte : `/summary` ajoute la valeur terminale aux
                flux, `/benchmark` non. Chacun est nommé par ce qu'il compte. */}
            {!isMissing(cashFlows) && (
              <div>
                {formatNumber(cashFlows, 0)} flux simulés
                {!isMissing(amountsWithoutNetCashFlow) && (
                  <>
                    {' · '}
                    {formatNumber(amountsWithoutNetCashFlow, 0)} montants
                    reconstruits faute de flux net servi
                  </>
                )}
                .
              </div>
            )}
          </div>
        }
        outro={
          <div className="space-y-1.5">
            <p>
              Les trois premières jouent <strong>toutes</strong> en faveur du
              benchmark : un portefeuille qui le bat le bat donc malgré elles.
            </p>
            {rationale && <p>Pourquoi ce benchmark : {rationale}</p>}
          </div>
        }
      />
    </div>
  );
}
