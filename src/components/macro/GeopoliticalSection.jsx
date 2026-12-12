import { useMemo, useState } from 'react';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

import { useMarketColors } from '../markets/colors';
import { useMacroGeopolitical } from '../../hooks/useMacroGeopolitical';
import { geopoliticalView, gprDateText, gprValueText } from '../../utils/macroGeopolitical';
import { GPR_FREQUENCIES } from './geopoliticalLabels';
import SectionShell, { Card } from './SectionShell';

const SANS = 'system-ui, -apple-system, BlinkMacSystemFont, Inter, sans-serif';

/**
 * Section « Risque géopolitique » — `/macro/geopolitical-risk` (F119), après les
 * détroits. DEUX INDICES, DEUX BASES, jamais raccordés ; aucune ligne de
 * référence, aucune teinte : l'indice se lit, l'écran ne le juge pas.
 */
export default function GeopoliticalSection({ id, title, visible }) {
  const MC = useMarketColors();
  const [frequency, setFrequency] = useState(GPR_FREQUENCIES[0].key);
  const choice = GPR_FREQUENCIES.find((f) => f.key === frequency);
  const query = useMacroGeopolitical(choice.key, choice.points, { enabled: visible });
  const view = useMemo(() => (query.data ? geopoliticalView(query.data) : null), [query.data]);
  const shellView = view?.state === 'malformed' ? { state: 'empty' } : view;

  const toolbar = (
    <div className="flex flex-wrap gap-1.5" role="group" aria-label="Fréquence du risque géopolitique">
      {GPR_FREQUENCIES.map((f) => (
        <button
          key={f.key}
          type="button"
          aria-pressed={f.key === frequency}
          onClick={() => setFrequency(f.key)}
          className="text-[11px] rounded-md px-2.5 py-1"
          style={{
            border: `0.5px solid ${MC.cardBorder}`,
            backgroundColor: f.key === frequency ? MC.cardBg : 'transparent',
            color: f.key === frequency ? MC.textPrimary : MC.textTertiary,
          }}
        >
          {f.label}
        </button>
      ))}
    </div>
  );

  return (
    <SectionShell
      id={id}
      title={title}
      hint="Part des articles de presse consacrés aux tensions géopolitiques — une mesure, pas un avis"
      visible={visible}
      query={query}
      view={shellView}
      skeletonHeight={360}
      toolbar={toolbar}
      emptyReason="Réponse vide ou illisible : aucune observation à montrer."
    >
      {view?.state === 'ready' && (
        <div className="space-y-2.5">
          {view.indexes.map((index) => (
            <IndexCard key={index.key} index={index} view={view} />
          ))}
          <Card padding="12px 16px">
            <div className="text-[11px] leading-relaxed" style={{ color: MC.textSecondary }}>
              {view.citation}
              {view.license ? ` · licence ${view.license}` : ''}
              {view.sourcePage && (
                <>
                  {' · '}
                  <a
                    href={view.sourcePage}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ color: MC.textSecondary, textDecoration: 'underline' }}
                  >
                    page des auteurs
                  </a>
                </>
              )}
            </div>
            <div className="mt-1 text-[10px]" style={{ color: MC.textTertiary }}>
              {view.served ?? '—'} observations montrées sur {view.available ?? '—'}, série depuis le{' '}
              {view.firstDateText}
              {view.missingDays ? ` · ${view.missingDays} jours absents du fichier` : ''}
              {view.frequency === 'monthly'
                ? ' · le mensuel est publié par les auteurs, ce n’est pas la moyenne du quotidien'
                : ''}
            </div>
          </Card>
        </div>
      )}
    </SectionShell>
  );
}

function IndexCard({ index, view }) {
  const MC = useMarketColors();
  // Trois traits d'une même famille neutre : aucune couleur de gain ou de perte.
  const strokes = [
    { stroke: MC.textPrimary, strokeWidth: 1.5 },
    { stroke: MC.textSecondary, strokeWidth: 1, strokeDasharray: '6 3' },
    { stroke: MC.textTertiary, strokeWidth: 1, strokeDasharray: '2 3' },
  ];
  return (
    <Card padding="14px 16px">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="text-[11px]" style={{ color: MC.textSecondary }}>
          {index.title} · base {index.base} · dernière observation : {view.lastDateText}
        </div>
        <div className="flex flex-wrap gap-4">
          {index.series.map((s, i) => (
            <div key={s.key} className="text-[11px]" style={{ color: MC.textTertiary }}>
              <svg width="18" height="6" aria-hidden="true" className="inline-block mr-1">
                <line x1="0" y1="3" x2="18" y2="3" {...strokes[i]} />
              </svg>
              {s.label}{' '}
              <span className="font-mono font-tabular text-[13px]" style={{ color: MC.textPrimary }}>
                {s.latestText}
              </span>
            </div>
          ))}
        </div>
      </div>
      <div className="mt-2" style={{ height: '220px' }}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={index.points} margin={{ top: 6, right: 10, bottom: 0, left: 4 }}>
            <CartesianGrid stroke={MC.cardBorder} strokeDasharray="2 4" vertical={false} />
            <XAxis
              dataKey="date"
              tick={{ fill: MC.textTertiary, fontSize: 10, fontFamily: SANS }}
              axisLine={{ stroke: MC.cardBorder }}
              tickLine={false}
              tickFormatter={(d) => (view.frequency === 'monthly' ? d.slice(0, 4) : gprDateText(d).slice(3))}
              minTickGap={40}
            />
            <YAxis
              domain={[0, 'auto']}
              tick={{ fill: MC.textTertiary, fontSize: 10, fontFamily: SANS }}
              axisLine={false}
              tickLine={false}
              width={40}
            />
            <Tooltip content={<GprTooltip series={index.series} frequency={view.frequency} />} />
            {index.series.map((s, i) => (
              <Line key={s.key} type="linear" dataKey={s.key} {...strokes[i]} dot={false} isAnimationActive={false} />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
}

function GprTooltip({ active, payload, series, frequency }) {
  const MC = useMarketColors();
  if (!active || !payload?.length) return null;
  const point = payload[0].payload;
  return (
    <div
      className="bg-bg"
      style={{
        border: `0.5px solid ${MC.cardBorder}`,
        borderRadius: '8px',
        padding: '8px 10px',
        fontFamily: SANS,
        fontSize: '11px',
        color: MC.textSecondary,
      }}
    >
      <div style={{ color: MC.textPrimary, fontWeight: 600 }}>{gprDateText(point.date, frequency)}</div>
      {series.map((s) => (
        <div key={s.key} className="font-mono font-tabular">
          {s.label} : {gprValueText(point[s.key])}
        </div>
      ))}
    </div>
  );
}
