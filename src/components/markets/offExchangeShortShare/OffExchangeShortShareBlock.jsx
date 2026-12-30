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
import { useMarketsOffExchangeShortShare } from '../../../hooks/useMarketsOffExchangeShortShare';
import { dayDisplay } from '../../../utils/marketsSectorPerformance';
import { formatNumber, formatPercent } from '../../../utils/format';
import { offExchangeShortShareView } from '../../../utils/offExchangeShortShare';
import { useThemeColors } from '../../../theme/useThemeColors';

const TITLE = 'Part hors bourse déclarée vendue à découvert — S&P 500';

// recharts veut des couleurs résolues : lues dans le thème (F3-b). Une seule
// teinte, neutre : aucune couleur de sens sur cette série.
const usePalette = () => {
  const c = useThemeColors();
  return { line: c.info, grid: c.border, axis: c.textTertiary };
};

function Frame({ subtitle, children }) {
  return (
    <section className="bg-bg-card border border-border rounded-card overflow-hidden">
      <div className="px-4 py-3 border-b border-border flex items-baseline justify-between gap-3 flex-wrap">
        <h3 className="text-sm font-semibold text-text-primary">{TITLE}</h3>
        {subtitle && <span className="text-xxs text-text-tertiary">{subtitle}</span>}
      </div>
      <div className="p-4 space-y-3">{children}</div>
    </section>
  );
}

function ShareTooltip({ active, payload }) {
  const row = active && payload && payload[0]?.payload;
  if (!row) return null;
  return (
    <div className="bg-bg-card border border-border rounded-btn px-2.5 py-1.5 text-xxs">
      <div className="text-text-tertiary">{row.day}</div>
      <div className="font-mono font-tabular text-text-primary">
        {row.value === null ? `— (${row.nullReason ?? 'non servie'})` : row.text}
      </div>
      {row.coverage && <div className="text-text-tertiary">{row.coverage}</div>}
    </div>
  );
}

function formulaTitle(view) {
  const lines = [];
  if (view.formula) lines.push(view.formula);
  if (view.formulaSource) {
    lines.push(`Formule : ${view.formulaSource.document}`);
    view.formulaSource.quoted.forEach((q) => lines.push(q));
  }
  return lines.join('\n');
}

/**
 * Marchés › Indices — la part du volume hors bourse DÉCLARÉE vendue à
 * découvert sur le S&P 500, une entrée par séance (F182). Monté au défilement
 * (`enabled`) : sa panne ne retire pas les indices au-dessus.
 */
export default function OffExchangeShortShareBlock({ enabled = true }) {
  const COLORS = usePalette();
  const query = useMarketsOffExchangeShortShare({ enabled });
  const view = useMemo(
    () =>
      offExchangeShortShareView(query.data, {
        isLoading: query.isLoading || (!enabled && !query.data),
        isError: query.isError,
      }),
    [query.data, query.isLoading, query.isError, enabled]
  );

  if (view.state === 'pending') return <LoadingSkeleton className="h-64" />;
  if (view.state === 'none') {
    return (
      <EmptyState
        icon={Activity}
        title="La part hors bourse vendue à découvert n’est pas disponible"
        description={`${view.reason ? `${view.reason[0].toUpperCase()}${view.reason.slice(1)}` : 'Aucune raison servie'}. Les indices au-dessus ne sont pas concernés.`}
      />
    );
  }
  if (view.state === 'failed') {
    return (
      <EmptyState
        icon={Activity}
        title="La part hors bourse vendue à découvert n’a pas pu être chargée"
        description="Les indices au-dessus ne sont pas concernés : ils viennent d’une autre requête."
      />
    );
  }

  const last = view.last;
  return (
    <Frame subtitle={`${view.count} séance${view.count > 1 ? 's' : ''} · du ${view.firstDay ?? '—'} au ${view.lastDay ?? '—'}`}>
      {view.label && (
        <p className="text-xs text-text-secondary">
          {view.label}{' '}
          <span
            className="text-text-tertiary underline decoration-dotted cursor-help"
            title={formulaTitle(view)}
          >
            (formule)
          </span>
        </p>
      )}

      {view.stale && (
        <p className="text-xxs text-semantic-warning">
          Série périmée : la dernière séance calculée date du {view.lastDay ?? '—'}, il y a{' '}
          {view.ageDays ?? '—'} jours (au-delà de {view.staleAfter ?? '—'} jours, elle est dite périmée).
        </p>
      )}

      {last && (
        <div className="flex items-baseline gap-3 flex-wrap">
          <span className="text-xxs uppercase tracking-wider text-text-tertiary">
            Séance du {last.day ?? '—'}
          </span>
          <span className="font-mono font-tabular text-lg text-text-primary">{last.text}</span>
          {last.value === null && last.nullReason && (
            <span className="text-xs text-text-secondary">non calculée : {last.nullReason}</span>
          )}
          {last.coverage && <span className="text-xxs text-text-tertiary">{last.coverage}</span>}
        </div>
      )}

      {view.sessions.length > 1 && (
        <ResponsiveContainer width="100%" height={200}>
          <LineChart data={view.sessions} margin={{ top: 4, right: 8, bottom: 0, left: 0 }}>
            <CartesianGrid stroke={COLORS.grid} vertical={false} />
            <XAxis
              dataKey="date"
              tick={{ fontSize: 10, fill: COLORS.axis }}
              minTickGap={32}
              tickFormatter={dayDisplay}
            />
            {/* Une ligne code la valeur par sa position : le domaine n'est pas
                épinglé à zéro, et aucune ligne de référence n'est tracée. */}
            <YAxis
              domain={['auto', 'auto']}
              tick={{ fontSize: 10, fill: COLORS.axis }}
              width={44}
              tickFormatter={(v) => `${formatNumber(v, 0)} %`}
            />
            <Tooltip content={<ShareTooltip />} />
            {/* Une séance `null` interrompt la ligne : rien n'est reporté. */}
            <Line
              type="linear"
              dataKey="pct"
              stroke={COLORS.line}
              strokeWidth={1.5}
              dot={{ r: 2.5 }}
              connectNulls={false}
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      )}

      {view.nullSessions.length > 0 && (
        <div className="text-xs text-text-secondary space-y-1">
          <p>Séances sans part (un trou dans la courbe, jamais un zéro) :</p>
          <ul className="list-disc pl-5 space-y-0.5">
            {view.nullSessions.map((s) => (
              <li key={s.date}>
                {s.day} : {s.nullReason ?? 'raison non servie'}
                {s.coverage && ` (${s.coverage})`}
              </li>
            ))}
          </ul>
        </div>
      )}

      {view.missing.length > 0 ? (
        <div className="text-xs text-text-secondary space-y-1">
          <p>Titres de l’indice non lus :</p>
          <ul className="list-disc pl-5 space-y-0.5">
            {view.missing.map((s) => (
              <li key={s.date}>
                {s.day} :
                {s.missingFinra.length > 0 && ` sans ligne FINRA : ${s.missingFinra.join(', ')}.`}
                {s.missingClose.length > 0 && ` sans clôture : ${s.missingClose.join(', ')}.`}
              </li>
            ))}
          </ul>
        </div>
      ) : (
        view.sessions.length > 0 && (
          <p className="text-xxs text-text-tertiary">Tous les titres de l’indice lus à chaque séance servie.</p>
        )
      )}

      {view.notAPurchase && <p className="text-xs text-text-secondary">{view.notAPurchase}</p>}
      {view.validation && <p className="text-xxs text-text-tertiary">{view.validation}</p>}

      <ExpandableNote
        label="Comment lire ce bloc"
        items={[
          'Chaque point est une séance : la part du volume échangé hors bourse que FINRA publie comme déclaré vendu à découvert, sur les titres du S&P 500 de ce jour-là, pondérée par la valeur échangée en dollars.',
          'Un jour férié n’a pas de point : FINRA ne publie pas de fichier ce jour-là.',
          `Une séance n’a pas de part quand moins de ${formatPercent(view.threshold, { decimals: 0, withSign: false })} des titres ont pu être lus : la courbe s’interrompt, rien n’est reporté.`,
          'Le calcul est refait chaque soir de semaine ; la page lit son résultat, pas FINRA en direct.',
          ...(view.sources ? [view.sources] : []),
        ]}
        numbered={false}
      />
    </Frame>
  );
}
