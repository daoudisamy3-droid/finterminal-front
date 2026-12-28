import {
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { DataUnavailable, LoadingSkeleton } from '../ui';
import { usePortfolioHistory } from '../../hooks/usePortfolioHistory';
import { usePortfolioBenchmark } from '../../hooks/usePortfolioBenchmark';
import { mergeValueSeries, partialValueSentence } from '../../utils/portfolioSeries';
import { carriedBenchmarkSentence } from '../../utils/benchmarkPriceDate';
import { formatCurrency, formatNumber } from '../../utils/format';
import { formatDateShort } from '../../utils/date';
import {
  calendarRuleLabel,
  fxRuleLabel,
  fxSourceLabel,
  priceSeriesLabel,
  seriesUnavailableReasonLabel,
  stalePricePolicyLabel,
} from './labels';
import { useThemeColors } from '../../theme/useThemeColors';

// Les libs de graphique veulent des couleurs résolues, pas des classes
// Tailwind : elles sont lues dans le thème (F3-b), par chaque composant qui
// dessine (la courbe, son point de report, son infobulle).
const paletteOf = (c) => ({
  // Le portefeuille est le sujet : la teinte pleine du dépôt.
  portfolio: c.info,
  // Le benchmark est une référence, pas un concurrent à égalité d'attention :
  // une teinte neutre plus sourde, qui se distingue sans réclamer l'œil.
  benchmark: c.textSecondary,
  // Le report est un défaut de la donnée, pas une valeur : la teinte
  // d'avertissement du dépôt, la même sur les deux courbes.
  carried: c.warning,
  // Une valeur PARTIELLE (des lignes détenues sans cours) est plus grave
  // qu'un report : le point est faux par défaut, pas seulement daté de la
  // veille. La teinte négative, comme le « non valorisée » de l'infobulle.
  partial: c.negative,
  axis: c.textTertiary,
  grid: c.border,
});
const usePalette = () => paletteOf(useThemeColors());

const isMissing = (value) =>
  value === null || value === undefined || Number.isNaN(value);

/**
 * Un point UNIQUEMENT sur les séances reportées.
 *
 * Patron repris d'`IsolatedDot` (`ShortInterestChart`) : partout ailleurs il ne
 * dessine rien. Sur 123 séances, le portefeuille en reporte 5 et le benchmark 3
 * — soit 4 % et 2 %. Un point par séance noierait les deux courbes et
 * effacerait précisément ce que ces marqueurs servent à montrer.
 *
 * Les deux courbes portent le MÊME marqueur parce qu'il dit la même chose : la
 * clôture de ce jour-là vient d'un jour antérieur. Elles ne le portent pas aux
 * mêmes dates, et c'est l'intérêt — le 01/05 est férié pour une place du
 * portefeuille et pas pour Londres, le 04/05 l'inverse.
 */
function CarriedDot({ cx, cy, payload, flag, partialFlag }) {
  const COLORS = usePalette();
  if (cx === undefined || cy === undefined) return null;
  // F168-2 : la valeur partielle passe devant le report — une séance peut
  // porter les deux, et c'est la plus grave qui doit se voir.
  const partial = partialFlag && payload?.[partialFlag];
  if (!partial && !payload?.[flag]) return null;
  return (
    <circle
      cx={cx}
      cy={cy}
      r={partial ? 3 : 2.5}
      fill={partial ? COLORS.partial : COLORS.carried}
      stroke={COLORS.grid}
      strokeWidth={0.5}
    />
  );
}

function ValueTooltip({ active, payload }) {
  const COLORS = usePalette();
  if (!active || !payload?.length) return null;
  const row = payload[0]?.payload;
  if (!row) return null;

  return (
    <div className="bg-bg-card border border-border rounded-card px-3 py-2 text-xs space-y-1.5 min-w-[190px]">
      <div className="text-text-primary font-mono font-tabular">
        {formatDateShort(row.date)}
      </div>

      <div className="space-y-0.5">
        <div className="flex items-center justify-between gap-3">
          <span className="inline-flex items-center gap-1.5 text-text-secondary">
            <span
              className="inline-block w-2 h-0.5"
              style={{ backgroundColor: COLORS.portfolio }}
            />
            Portefeuille
          </span>
          <span className="font-mono font-tabular text-text-primary">
            {isMissing(row.portfolioValue)
              ? '—'
              : formatCurrency(row.portfolioValue, 'EUR')}
          </span>
        </div>
        {/* Le détail du report NOMME les lignes concernées : « reporté » seul
            obligerait à deviner laquelle des sept l'est. */}
        {row.portfolioStale && row.portfolioStaleLines.length > 0 && (
          <div className="text-xxs" style={{ color: COLORS.carried }}>
            clôture reportée · {row.portfolioStaleLines.join(', ')}
          </div>
        )}
        {row.portfolioUnpricedLines.length > 0 && (
          <div className="text-xxs text-semantic-negative">
            non valorisée{row.portfolioUnpricedLines.length > 1 ? 's' : ''} ·{' '}
            {row.portfolioUnpricedLines.join(', ')}
          </div>
        )}
        {row.portfolioPartial && (
          <div className="text-xxs text-semantic-negative">
            valeur partielle : ces lignes n’y sont pas comptées
          </div>
        )}
      </div>

      <div className="space-y-0.5">
        <div className="flex items-center justify-between gap-3">
          <span className="inline-flex items-center gap-1.5 text-text-secondary">
            <span
              className="inline-block w-2 h-0.5"
              style={{ backgroundColor: COLORS.benchmark }}
            />
            Benchmark
          </span>
          <span className="font-mono font-tabular text-text-primary">
            {isMissing(row.benchmarkValue)
              ? '—'
              : formatCurrency(row.benchmarkValue, 'EUR')}
          </span>
        </div>
        {/* Le compte de parts dit qu'un bond est un VERSEMENT et pas le marché :
            le 05/08 la courbe passe de 182,91 € à 247,77 €, +35 % en une
            séance, parce que des parts ont été achetées — pas parce que le
            cours a bougé. */}
        {!isMissing(row.benchmarkUnits) && (
          <div className="text-xxs text-text-tertiary font-mono font-tabular">
            {formatNumber(row.benchmarkUnits, 4)} parts
          </div>
        )}
        {row.benchmarkStale && (
          <div className="text-xxs" style={{ color: COLORS.carried }}>
            clôture reportée
          </div>
        )}
      </div>
    </div>
  );
}

function Shell({ children, title }) {
  return (
    <div className="bg-bg-card border border-border rounded-card p-4">
      <div className="text-xxs uppercase tracking-wider text-text-tertiary mb-3">
        {title}
      </div>
      {children}
    </div>
  );
}

/**
 * Les deux courbes de valeur, superposées sur une échelle EUR commune.
 *
 * Section autonome à DEUX hooks. Les deux séries sont indépendantes : une panne
 * de `/benchmark` laisse la courbe du portefeuille, et l'inverse est vrai. Rien
 * ne justifie de faire disparaître la courbe qui répond parce que l'autre s'est
 * tue.
 *
 * **Ce n'est pas une courbe de performance.** Elle monte quand on verse et
 * descend quand on retire — la phrase du back le dit et elle est rendue
 * verbatim, parce qu'une pente se prend spontanément pour un rendement. Le
 * rendement se lit dans l'en-tête au-dessus.
 */
export default function PortfolioValueChart() {
  const COLORS = usePalette();
  const history = usePortfolioHistory();
  const benchmark = usePortfolioBenchmark();

  const title = 'Valeur du portefeuille';

  if (history.isLoading) {
    return (
      <Shell title={title}>
        <LoadingSkeleton className="h-[300px]" />
      </Shell>
    );
  }

  // 200 + `points: []` + une raison : un FAIT, pas une panne. Il n'y a rien à
  // retenter, donc pas de `<DataUnavailable/>`, qui annoncerait un incident.
  if (history.data?.unavailableReason) {
    return (
      <Shell title={title}>
        <p className="text-xs text-text-secondary">
          {seriesUnavailableReasonLabel(history.data.unavailableReason) ??
            'Aucune courbe à tracer.'}
        </p>
      </Shell>
    );
  }

  if (history.isError || !history.data) {
    return (
      <Shell title={title}>
        <DataUnavailable reason="Courbe de valeur indisponible" />
      </Shell>
    );
  }

  const hist = history.data;

  if (hist.points.length === 0) {
    return (
      <Shell title={title}>
        <p className="text-xs text-text-secondary">
          Aucune séance sur la période : il n’y a pas encore de courbe.
        </p>
      </Shell>
    );
  }

  // Le benchmark n'entre que s'il a effectivement une série. Un bloc en erreur,
  // en cours de chargement ou porteur d'une raison ne trace rien — et ne
  // supprime rien de la courbe qui, elle, a répondu.
  const bench =
    !benchmark.isError && !benchmark.data?.unavailableReason
      ? benchmark.data ?? null
      : null;
  const axis = mergeValueSeries(hist, bench);

  const carriedPortfolio = hist.carriedForwardPoints ?? 0;
  const carriedBenchmark = bench?.carriedForwardPoints ?? null;
  const partialSentence = partialValueSentence(hist);
  const anyPartial = axis.some((row) => row.portfolioPartial);

  const provenance = [
    calendarRuleLabel(hist.calendarRule),
    stalePricePolicyLabel(hist.stalePricePolicy),
    priceSeriesLabel(hist.priceSeries),
    fxSourceLabel(hist.fxSource) ? `change ${fxSourceLabel(hist.fxSource)}` : null,
    fxRuleLabel(hist.fxRule),
    // `0` est un fait mesuré — « un taux a servi, et il était du jour même » —
    // et se distingue de `null`, qui dit qu'aucun taux n'a servi. D'où le test
    // d'absence explicite et pas une vérité.
    isMissing(hist.fxMaxStalenessDays)
      ? null
      : `décalage de change maximal ${formatNumber(hist.fxMaxStalenessDays, 0)} j`,
  ].filter(Boolean);

  return (
    <Shell
      title={
        <span className="flex items-center gap-2 flex-wrap">
          <span>{title}</span>
          {!isMissing(hist.sessions) && (
            <span className="text-text-tertiary normal-case">
              · {formatNumber(hist.sessions, 0)} séances
            </span>
          )}
          {hist.from && hist.to && (
            <span className="text-text-tertiary normal-case font-mono font-tabular">
              · {formatDateShort(hist.from)} → {formatDateShort(hist.to)}
            </span>
          )}
        </span>
      }
    >
      {/* LÉGENDE — écrite à la main plutôt que via `<Legend/>` : elle porte le
          nom réel du benchmark et son symbole, que recharts ne connaît pas. */}
      <div className="flex items-center gap-4 flex-wrap mb-2 text-xxs">
        <span className="inline-flex items-center gap-1.5 text-text-secondary">
          <span
            className="inline-block w-3 h-0.5"
            style={{ backgroundColor: COLORS.portfolio }}
          />
          Portefeuille
        </span>
        {bench && (
          <span className="inline-flex items-center gap-1.5 text-text-secondary">
            <span
              className="inline-block w-3 h-0.5"
              style={{ backgroundColor: COLORS.benchmark }}
            />
            Benchmark {bench.symbol ?? ''} — mêmes montants, mêmes dates
          </span>
        )}
        {(carriedPortfolio > 0 || (carriedBenchmark ?? 0) > 0) && (
          <span className="inline-flex items-center gap-1.5 text-text-tertiary">
            <span
              className="inline-block w-1.5 h-1.5 rounded-full"
              style={{ backgroundColor: COLORS.carried }}
            />
            clôture reportée
          </span>
        )}
        {anyPartial && (
          <span className="inline-flex items-center gap-1.5 text-text-tertiary">
            <span
              className="inline-block w-1.5 h-1.5 rounded-full"
              style={{ backgroundColor: COLORS.partial }}
            />
            valeur partielle
          </span>
        )}
      </div>

      <div className="h-[300px]">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={axis} margin={{ top: 4, right: 8, left: 8, bottom: 0 }}>
            <XAxis
              dataKey="date"
              tick={{ fill: COLORS.axis, fontSize: 10 }}
              axisLine={{ stroke: COLORS.grid }}
              tickLine={false}
              interval="preserveStartEnd"
              minTickGap={44}
              tickFormatter={(value) => formatDateShort(value)}
            />
            {/* Domaine ajusté, PAS forcé à zéro. Une ligne encode la valeur par
                la POSITION, pas par l'aire — la règle du zéro obligatoire vaut
                pour les barres. Ici les deux courbes vivent entre 71 € et
                248 € : forcées à 0, l'écart entre elles — qui est tout le sujet
                — s'écraserait dans le bas du cadre. Même arbitrage que
                `ShortInterestChart`. */}
            <YAxis
              domain={['auto', 'auto']}
              tick={{ fill: COLORS.axis, fontSize: 10 }}
              axisLine={false}
              tickLine={false}
              width={64}
              tickFormatter={(value) => formatNumber(value, 0)}
            />
            <Tooltip content={<ValueTooltip />} cursor={{ stroke: COLORS.grid }} />

            {/* `connectNulls` reste à son défaut `false` : c'est lui qui brise
                la courbe sur une séance non valorisée. Le passer à `true`
                tirerait une droite par-dessus un trou, c'est-à-dire
                dessinerait une valeur que personne n'a mesurée. */}
            <Line
              type="linear"
              dataKey="portfolioValue"
              name="Portefeuille"
              stroke={COLORS.portfolio}
              strokeWidth={1.6}
              dot={<CarriedDot flag="portfolioStale" partialFlag="portfolioPartial" />}
              activeDot={{ r: 3, fill: COLORS.portfolio }}
              isAnimationActive={false}
            />
            {bench && (
              <Line
                type="linear"
                dataKey="benchmarkValue"
                name="Benchmark"
                stroke={COLORS.benchmark}
                strokeWidth={1.3}
                strokeDasharray="4 3"
                dot={<CarriedDot flag="benchmarkStale" />}
                activeDot={{ r: 3, fill: COLORS.benchmark }}
                isAnimationActive={false}
              />
            )}
          </LineChart>
        </ResponsiveContainer>
      </div>

      <div className="text-xxs text-text-tertiary space-y-1 leading-relaxed mt-3 max-w-4xl">
        {/* LES DEUX COMPTES DE REPORT SONT SÉPARÉS, jamais additionnés : les
            deux courbes ne reportent pas les mêmes jours. Le 01/05 est férié
            pour une place du portefeuille et pas pour Londres ; le 04/05
            l'inverse. Un total mélangerait deux calendriers. */}
        {carriedPortfolio > 0 && (
          <p>
            {formatNumber(carriedPortfolio, 0)} séance
            {carriedPortfolio > 1 ? 's' : ''} du portefeuille valorisée
            {carriedPortfolio > 1 ? 's' : ''} sur une clôture antérieure, marquée
            {carriedPortfolio > 1 ? 's' : ''} d’un point.
          </p>
        )}
        {carriedBenchmarkSentence(bench) && <p>{carriedBenchmarkSentence(bench)}</p>}

        {/* F168-2 (Z2-4) : `complete_points` était servi et lu nulle part ;
            une séance amputée d'une ligne plongeait sans aucune marque. */}
        {partialSentence && <p className="text-semantic-negative">{partialSentence}</p>}

        {/* La phrase du back, VERBATIM. Elle dit pourquoi cette courbe n'est pas
            une performance, ce qu'une pente laisse spontanément croire. */}
        {hist.note && <p>{hist.note}</p>}

        {provenance.length > 0 && <p>{provenance.join(' · ')}</p>}

        {hist.silentSources.length > 0 && (
          <p className="text-semantic-negative">
            Source muette sur {hist.silentSources.join(', ')} : ces lignes ne sont
            pas valorisées dans la courbe.
          </p>
        )}

        {/* Le benchmark a répondu mais sans série : on le DIT, au lieu de
            laisser croire qu'il n'a jamais été demandé. */}
        {!bench && benchmark.data?.unavailableReason && (
          <p>
            Benchmark non tracé —{' '}
            {seriesUnavailableReasonLabel(benchmark.data.unavailableReason) ??
              'aucune série à comparer.'}
          </p>
        )}
        {!bench && benchmark.isError && (
          <p>Benchmark non tracé : la comparaison n’a pas répondu.</p>
        )}
      </div>
    </Shell>
  );
}
