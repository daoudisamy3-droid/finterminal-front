import { useMemo } from 'react';
import { Activity } from 'lucide-react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { EmptyState, ExpandableNote, LoadingSkeleton } from '../../ui';
import { useMarketsVolatility } from '../../../hooks/useMarketsVolatility';
import { formatNumber, formatPercent } from '../../../utils/format';
import { dayDisplay } from '../../../utils/marketsSectorPerformance';
import { signedNumber, volatilityView } from '../../../utils/marketsVolatility';
import { useThemeColors } from '../../../theme/useThemeColors';

// recharts veut des couleurs résolues, pas des classes : elles sont lues dans
// le thème (F3-b), comme les autres graphiques.
const usePalette = () => {
  const c = useThemeColors();
  return { line: c.info, grid: c.border, axis: c.textTertiary };
};

function Block({ title, subtitle, children }) {
  return (
    <section className="bg-bg-card border border-border rounded-card overflow-hidden">
      <div className="px-4 py-3 border-b border-border flex items-baseline justify-between gap-3 flex-wrap">
        <h3 className="text-sm font-semibold text-text-primary">{title}</h3>
        {subtitle && <span className="text-xxs text-text-tertiary">{subtitle}</span>}
      </div>
      <div className="p-4 space-y-3">{children}</div>
    </section>
  );
}

function BlockUnavailable({ what, reason }) {
  return (
    <p className="text-xs text-text-secondary">
      {what} indisponible{reason ? ` : ${reason}` : ''}. Les autres blocs de la page ne sont pas
      concernés.
    </p>
  );
}

function CurveTooltip({ active, payload }) {
  const row = active && payload && payload[0]?.payload;
  if (!row) return null;
  return (
    <div className="bg-bg-card border border-border rounded-btn px-2.5 py-1.5 text-xxs">
      <div className="text-text-tertiary">
        {row.symbol} · échéance {row.expiryDisplay ?? '—'}
      </div>
      <div className="font-mono font-tabular text-text-primary">
        {formatNumber(row.settlement, 2)} · dans {row.daysToExpiry} j
      </div>
    </div>
  );
}

function CurveBlock({ curve }) {
  const COLORS = usePalette();
  if (curve.status !== 'ok') {
    return (
      <Block title="Courbe des futures VIX">
        <BlockUnavailable what="La courbe" reason={curve.reason} />
      </Block>
    );
  }
  return (
    <Block
      title="Courbe des futures VIX"
      subtitle={`règlement de la séance du ${curve.sessionDay ?? '—'} · échéances mensuelles`}
    >
      {curve.pending === 'yes' && (
        <p className="text-xxs text-semantic-warning">
          Le règlement de la séance du {curve.requestedDay ?? '—'} n’est pas encore publié : la
          séance précédente est servie.
        </p>
      )}
      {curve.pending === 'unknown' && (
        <p className="text-xxs text-semantic-warning">
          On ne sait pas si le règlement de la séance du {curve.requestedDay ?? '—'} est publié :
          le fichier de la séance précédente n’a pas pu être relu pour comparer.
        </p>
      )}
      {curve.contracts.length === 0 ? (
        <p className="text-xs text-text-secondary">Aucun contrat mensuel servi pour cette séance.</p>
      ) : (
        <>
          {curve.plotted.length > 1 && (
            <ResponsiveContainer width="100%" height={200}>
              <LineChart data={curve.plotted} margin={{ top: 4, right: 8, bottom: 0, left: 0 }}>
                <CartesianGrid stroke={COLORS.grid} vertical={false} />
                {/* Axe en jours réels jusqu'à l'échéance : l'espacement des
                    mois n'est pas uniforme, un axe de rangs le mentirait. */}
                <XAxis
                  type="number"
                  dataKey="daysToExpiry"
                  domain={['dataMin', 'dataMax']}
                  tick={{ fontSize: 10, fill: COLORS.axis }}
                  tickFormatter={(v) => `${v} j`}
                />
                <YAxis
                  domain={['auto', 'auto']}
                  tick={{ fontSize: 10, fill: COLORS.axis }}
                  width={44}
                  tickFormatter={(v) => formatNumber(v, 0)}
                />
                <Tooltip content={<CurveTooltip />} />
                <Line
                  type="linear"
                  dataKey="settlement"
                  stroke={COLORS.line}
                  strokeWidth={1.5}
                  dot={{ r: 2.5 }}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          )}
          <div className="w-full overflow-x-auto border border-border rounded-card">
            <table className="w-full border-collapse">
              <thead>
                <tr className="border-b border-border">
                  {['Contrat', 'Échéance', 'Jours restants', 'Règlement'].map((head) => (
                    <th
                      key={head}
                      className="text-xxs uppercase tracking-wider text-text-tertiary font-medium py-2 px-3 text-left"
                    >
                      {head}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {curve.contracts.map((c) => (
                  <tr key={c.symbol} className="border-b border-border last:border-b-0">
                    <td className="py-2 px-3 font-mono text-[13px] text-text-primary">{c.symbol}</td>
                    <td className="py-2 px-3 font-mono font-tabular text-[13px] text-text-secondary">
                      {c.expiryDisplay ?? '—'}
                    </td>
                    <td className="py-2 px-3 font-mono font-tabular text-[13px] text-text-secondary">
                      {c.daysToExpiry ?? '—'}
                    </td>
                    <td className="py-2 px-3 font-mono font-tabular text-[13px] text-text-primary">
                      {formatNumber(c.settlement, 4)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
      {curve.weeklyExcluded !== null && curve.weeklyExcluded > 0 && (
        <p className="text-xxs text-text-tertiary">
          {curve.weeklyExcluded} échéance{curve.weeklyExcluded > 1 ? 's' : ''} hebdomadaire
          {curve.weeklyExcluded > 1 ? 's' : ''} écartée{curve.weeklyExcluded > 1 ? 's' : ''} : mesurées,
          elles recopient le prix d’une échéance mensuelle.
        </p>
      )}
    </Block>
  );
}

function IndicesBlock({ indices }) {
  return (
    <Block title="Indices de volatilité Cboe" subtitle="clôtures quotidiennes, sept indices">
      <div className="w-full overflow-x-auto border border-border rounded-card">
        <table className="w-full border-collapse">
          <thead>
            <tr className="border-b border-border">
              {['Indice', 'Clôture', 'Séance', 'Variation', 'Variation %', 'Clôture précédente'].map(
                (head) => (
                  <th
                    key={head}
                    className="text-xxs uppercase tracking-wider text-text-tertiary font-medium py-2 px-3 text-left"
                  >
                    {head}
                  </th>
                )
              )}
            </tr>
          </thead>
          <tbody>
            {indices.map((i) => (
              <tr key={i.symbol} className="border-b border-border last:border-b-0 align-top">
                <td className="py-2 px-3 text-xs text-text-primary">
                  <span className="font-mono font-semibold">{i.symbol}</span>
                  {i.label && <span className="block text-xxs text-text-tertiary">{i.label}</span>}
                </td>
                {i.status === 'ok' ? (
                  <>
                    <td className="py-2 px-3 font-mono font-tabular text-[13px] text-text-primary">
                      {formatNumber(i.value, 2)}
                    </td>
                    <td className="py-2 px-3 font-mono font-tabular text-[13px] text-text-secondary">
                      {i.sessionDay ?? '—'}
                    </td>
                    <td className="py-2 px-3 font-mono font-tabular text-[13px] text-text-secondary">
                      {signedNumber(i.change, 2, formatNumber)}
                    </td>
                    <td className="py-2 px-3 font-mono font-tabular text-[13px] text-text-secondary">
                      {formatPercent(i.changePct, { alreadyPercent: true })}
                    </td>
                    <td className="py-2 px-3 font-mono font-tabular text-[13px] text-text-secondary">
                      {formatNumber(i.prevClose, 2)}
                      {i.prevSessionDay && (
                        <span className="block text-xxs text-text-tertiary">
                          le {i.prevSessionDay}
                        </span>
                      )}
                    </td>
                  </>
                ) : (
                  <td colSpan={5} className="py-2 px-3 text-xs text-text-secondary">
                    Indisponible{i.reason ? ` : ${i.reason}` : ''}.
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Block>
  );
}

function SkewTooltip({ active, payload }) {
  const row = active && payload && payload[0]?.payload;
  if (!row) return null;
  return (
    <div className="bg-bg-card border border-border rounded-btn px-2.5 py-1.5 text-xxs">
      <div className="text-text-tertiary">{dayDisplay(row.date)}</div>
      <div className="font-mono font-tabular text-text-primary">{formatNumber(row.value, 2)}</div>
    </div>
  );
}

function SkewBlock({ skew, curveDay }) {
  const COLORS = usePalette();
  if (skew.status !== 'ok') {
    return (
      <Block title="SKEW sur un an">
        <BlockUnavailable what="L’historique du SKEW" reason={skew.reason} />
      </Block>
    );
  }
  return (
    <Block
      title="SKEW sur un an"
      subtitle={`${skew.points.length} points · jusqu’au ${skew.lastDay ?? '—'}`}
    >
      {curveDay && skew.lastDay && curveDay !== skew.lastDay && (
        <p className="text-xxs text-text-tertiary">
          Dernière clôture du SKEW dans le fichier de Cboe : {skew.lastDay}. La courbe des futures
          est, elle, à la séance du {curveDay}.
        </p>
      )}
      <ResponsiveContainer width="100%" height={200}>
        <LineChart data={skew.points} margin={{ top: 4, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid stroke={COLORS.grid} vertical={false} />
          <XAxis
            dataKey="date"
            tick={{ fontSize: 10, fill: COLORS.axis }}
            minTickGap={48}
            tickFormatter={dayDisplay}
          />
          {/* Une ligne code la valeur par sa position, pas par une aire : le
              domaine n'est pas épinglé à zéro. */}
          <YAxis
            domain={['auto', 'auto']}
            tick={{ fontSize: 10, fill: COLORS.axis }}
            width={44}
            tickFormatter={(v) => formatNumber(v, 0)}
          />
          <Tooltip content={<SkewTooltip />} />
          <Line
            type="linear"
            dataKey="value"
            stroke={COLORS.line}
            strokeWidth={1.5}
            dot={false}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </Block>
  );
}

/**
 * Marchés › Volatilité. Un appel, trois blocs ; chacun lit son propre `status`
 * et une panne de l'un ne retire pas les autres.
 */
export default function VolatilityTab() {
  const query = useMarketsVolatility();
  const view = useMemo(
    () => volatilityView(query.data, { isLoading: query.isLoading, isError: query.isError }),
    [query.data, query.isLoading, query.isError]
  );

  if (view.state === 'pending') return <LoadingSkeleton className="h-64" />;
  if (view.state === 'failed') {
    return (
      <EmptyState
        icon={Activity}
        title="La volatilité n’a pas pu être chargée"
        description="Les autres onglets de Marchés ne sont pas concernés : ils viennent d’autres requêtes."
      />
    );
  }
  if (view.state === 'none') {
    return (
      <EmptyState
        icon={Activity}
        title="Cboe ne répond pas pour l’instant"
        description={`${view.reason ?? 'Aucun bloc servi'}. Rouvrir l’onglet plus tard relance la lecture.`}
      />
    );
  }

  return (
    <div className="space-y-4">
      <p className="text-xxs text-text-tertiary">
        Source Cboe : règlement des futures et clôtures quotidiennes
        {view.asOf && ` · réponse lue le ${view.asOf}`}. Aucune lecture de la forme de la courbe
        n’est faite : les chiffres sont montrés, pas jugés.
      </p>
      <CurveBlock curve={view.curve} />
      <IndicesBlock indices={view.indices} />
      <SkewBlock skew={view.skew} curveDay={view.curve.sessionDay ?? null} />
      <ExpandableNote
        label="Comment lire cette page"
        items={[
          'La courbe est le règlement des contrats mensuels à la dernière séance close du calendrier des futures Cboe, pas la date du jour.',
          'Chaque indice est sa dernière clôture quotidienne publiée par Cboe, avec sa date : ce n’est pas un cours en séance.',
          'Un bloc indisponible est une panne de lecture, pas une valeur nulle.',
        ]}
        numbered={false}
      />
    </div>
  );
}
