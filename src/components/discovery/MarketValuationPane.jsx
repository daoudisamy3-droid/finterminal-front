import { useState } from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { DataUnavailable, LoadingSkeleton } from '../ui';
import { formatNumber } from '../../utils/format';
import {
  percentileLabel,
  valuationHistoryView,
} from '../../utils/marketDiscovery';
import { useMarketValuationHistory } from '../../hooks/useDiscovery';
import SourceBanner from './SourceBanner';
import { useThemeColors } from '../../theme/useThemeColors';

// recharts veut des couleurs résolues, pas des classes : elles sont lues dans
// le thème (F3-b), comme les autres composants de graphique du dépôt.
const paletteOf = (c) => ({
  line: c.info,
  estimate: c.warning,
  median: c.textTertiary,
  grid: c.border,
  axis: c.textTertiary,
});

/**
 * Fenêtres proposées, et le CHOIX A UN COÛT MESURÉ.
 *
 * La réponse complète pèse 551 Ko (1 868 points × 4 séries) contre 273 Ko
 * depuis 1950 et 132 Ko depuis 1990. Le percentile et la distribution, eux,
 * sont calculés par le back sur l'histoire COMPLÈTE avant la coupe : réduire
 * la fenêtre ne déplace donc aucun percentile, et c'est exactement ce qui
 * rend la coupe sans conséquence. `n_full_series` reste servi à côté de
 * `n_served` pour que les deux comptes ne se confondent pas.
 *
 * Défaut à 1950 : la série depuis 1871 est lisible sur un graphique de 200 px
 * de haut, mais 551 Ko au premier affichage d'un onglet ne se justifient que
 * si on les a demandés.
 */
const WINDOWS = [
  { label: 'Depuis 1950', value: 1950 },
  { label: 'Depuis 1990', value: 1990 },
  { label: 'Depuis 1871', value: null },
];

function SeriesTooltip({ active, payload, label }) {
  if (!active || !payload || payload.length === 0) return null;
  const row = payload[0]?.payload;
  if (!row) return null;
  const value = row.value ?? row.estimate;
  return (
    <div className="bg-bg-card border border-border rounded-btn px-2.5 py-1.5 text-xxs">
      <div className="text-text-tertiary">{label}</div>
      <div className="font-mono font-tabular text-text-primary">
        {formatNumber(value, 2)}
      </div>
      {row.isEstimate && (
        <div className="text-semantic-warning">valeur provisoire (estimation)</div>
      )}
    </div>
  );
}

/**
 * Une série, un graphique — jamais un axe partagé.
 *
 * Le CAPE culmine à 44,19 et le rendement du dividende à ~14 % : sur un axe
 * commun, la seconde courbe serait une ligne plate au ras du zéro. Même
 * arbitrage que « un graphique par multiple » sur l'onglet Valorisation.
 *
 * Le domaine Y est `['auto', 'auto']` et non épinglé à zéro : une ligne
 * encode la valeur par sa POSITION, pas par une aire — la règle du zéro
 * appartient aux barres. C'est la leçon du bloc short interest.
 */
function SeriesCard({ block }) {
  const COLORS = paletteOf(useThemeColors());
  if (!block) return null;
  const current = block.current;
  const percentile = percentileLabel(block.position);

  return (
    <section className="bg-bg-card border border-border rounded-card overflow-hidden">
      <div className="px-4 py-3 border-b border-border">
        <div className="flex items-baseline justify-between gap-3 flex-wrap">
          <h3 className="text-sm font-semibold text-text-primary">{block.label}</h3>
          <div className="text-right">
            <span className="font-mono font-tabular text-sm text-text-primary">
              {formatNumber(current?.value, 2)}
            </span>
            {current?.date && (
              <span className="text-xxs text-text-tertiary ml-2">au {current.date}</span>
            )}
          </div>
        </div>

        {/* Le point courant est servi À PART de la série : la première ligne de
            la page source porte la date du jour et duplique le mois courant.
            Le confondre avec un point mensuel dédoublerait le dernier mois. */}
        {block.currentIsEstimate && (
          <p className="text-xxs text-semantic-warning mt-1">
            Ce point courant est une <span className="font-semibold">estimation</span> : la
            valeur du mois n’est pas définitive, et le back l’exclut de la
            distribution — une histoire faite de valeurs provisoires ne décrit
            pas l’histoire.
          </p>
        )}

        {percentile && (
          <p className="text-xxs text-text-tertiary mt-1">
            {/* Un percentile est une COORDONNÉE. Le mot de jugement qui
                viendrait naturellement ici est volontairement absent, et
                `check:discovery` le vérifie. */}
            {percentile} — médiane{' '}
            <span className="font-mono font-tabular">
              {formatNumber(block.position?.median, 2)}
            </span>
            , quartiles{' '}
            <span className="font-mono font-tabular">
              {formatNumber(block.position?.quartiles?.q1, 2)}
            </span>{' '}
            /{' '}
            <span className="font-mono font-tabular">
              {formatNumber(block.position?.quartiles?.q3, 2)}
            </span>
            , bornes{' '}
            <span className="font-mono font-tabular">
              {formatNumber(block.position?.min, 2)}
            </span>{' '}
            à{' '}
            <span className="font-mono font-tabular">
              {formatNumber(block.position?.max, 2)}
            </span>{' '}
            sur {formatNumber(block.position?.n, 0)} points — calculés sur
            l’histoire complète, pas sur la fenêtre affichée.
          </p>
        )}
      </div>

      <div className="p-3">
        <ResponsiveContainer width="100%" height={200}>
          <LineChart data={block.series} margin={{ top: 4, right: 8, bottom: 0, left: 0 }}>
            <CartesianGrid stroke={COLORS.grid} vertical={false} />
            <XAxis
              dataKey="month"
              tick={{ fontSize: 10, fill: COLORS.axis }}
              minTickGap={48}
              tickLine={false}
              axisLine={{ stroke: COLORS.grid }}
            />
            <YAxis
              domain={['auto', 'auto']}
              tick={{ fontSize: 10, fill: COLORS.axis }}
              tickLine={false}
              axisLine={false}
              width={44}
            />
            {typeof block.position?.median === 'number' && (
              <ReferenceLine
                y={block.position.median}
                stroke={COLORS.median}
                strokeDasharray="3 3"
              />
            )}
            <Tooltip content={<SeriesTooltip />} />
            {/* Deux séries, et c'est la seule façon de DISTINGUER une
                estimation. Noyée dans la même courbe, elle serait
                indiscernable d'une valeur définitive. `connectNulls` est
                laissé à son défaut : la courbe se rompt là où l'autre prend
                le relais, et cette rupture est précisément ce qu'on veut
                rendre visible. */}
            <Line
              type="monotone"
              dataKey="value"
              stroke={COLORS.line}
              strokeWidth={1.4}
              dot={false}
            />
            <Line
              type="monotone"
              dataKey="estimate"
              stroke={COLORS.estimate}
              strokeWidth={1.8}
              dot={{ r: 2, fill: COLORS.estimate }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>

      <div className="px-4 py-2 border-t border-border space-y-1">
        <p className="text-xxs text-text-tertiary">
          {formatNumber(block.nServed, 0)} points affichés sur{' '}
          {formatNumber(block.nFullSeries, 0)} dans l’histoire complète
          {block.estimatesInFullSeries > 0 && (
            <>
              {' '}
              · {formatNumber(block.estimatesInFullSeries, 0)} point
              {block.estimatesInFullSeries > 1 ? 's' : ''} estimé
              {block.estimatesInFullSeries > 1 ? 's' : ''}, en jaune, exclu
              {block.estimatesInFullSeries > 1 ? 's' : ''} de la distribution
            </>
          )}
        </p>
        {block.note && (
          <p className="text-xxs text-text-tertiary leading-relaxed">{block.note}</p>
        )}
      </div>
    </section>
  );
}

/**
 * La valorisation du MARCHÉ dans son histoire — le contexte qui manquait.
 *
 * L'onglet Valorisation d'une fiche situe un titre dans SON histoire. Rien ne
 * situait le marché dans la sienne, et un P/E de 26 n'a pas le même sens en
 * 1982 et en 1999.
 */
export default function MarketValuationPane() {
  const [startYear, setStartYear] = useState(1950);
  const { data, isLoading, isError } = useMarketValuationHistory(startYear);

  if (isLoading) {
    return (
      <div className="space-y-3">
        <LoadingSkeleton className="h-14" />
        <LoadingSkeleton className="h-[300px]" />
        <LoadingSkeleton className="h-[300px]" />
      </div>
    );
  }

  const view = valuationHistoryView(data);
  if (view.status === 'unavailable') {
    return (
      <DataUnavailable
        reason={
          view.reasonLabel
            ? `Valorisation historique indisponible : ${view.reasonLabel}`
            : 'Valorisation historique indisponible'
        }
      />
    );
  }
  if (isError) {
    return <DataUnavailable reason="La valorisation historique n’a pas pu être chargée" />;
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <p className="text-xs text-text-tertiary max-w-2xl leading-relaxed">
          Quatre séries mensuelles depuis 1871. Un P/E de 26 n’a pas le même
          sens en 1982 et en 1999 : c’est le contexte, pas une conclusion.
        </p>
        <div className="flex items-center gap-1">
          {WINDOWS.map((window) => (
            <button
              key={String(window.value)}
              type="button"
              onClick={() => setStartYear(window.value)}
              className={`px-2.5 py-1 rounded-btn text-xxs transition-colors ${
                startYear === window.value
                  ? 'bg-bg-hover text-text-primary'
                  : 'text-text-tertiary hover:text-text-secondary'
              }`}
            >
              {window.label}
            </button>
          ))}
        </div>
      </div>

      <SourceBanner
        universeLabel={view.universe === 'sp500' ? 'S&P 500' : view.universe}
        sourceKindLabel={view.sourceKindLabel}
        disclaimer={view.disclaimer}
        extra={
          view.corporateProfits ? (
            <p className="text-xxs text-text-tertiary leading-relaxed">
              {view.corporateProfits.why} Les deux séries du BEA sont servies
              par la page Macro, groupe « profits ».
            </p>
          ) : null
        }
      />

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        {view.keys.map((key) => (
          <SeriesCard key={key} block={view.series[key]} />
        ))}
      </div>
    </div>
  );
}
