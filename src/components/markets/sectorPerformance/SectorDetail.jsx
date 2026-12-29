import { useMemo, useState } from 'react';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

import { LoadingSkeleton } from '../../ui';
import { useMarketsSectorDetail } from '../../../hooks/useMarketsSectorDetail';
import { dayDisplay } from '../../../utils/marketsSectorPerformance';
import { monthDisplay, pct, sectorDetailView } from '../../../utils/sectorDetail';
import { formatNumber } from '../../../utils/format';
import { useMarketColors } from '../colors';

// Les blocs sont exportés : une paire de devises en détail (F179) les reprend,
// servie par le même moteur. Les titres par défaut sont ceux du secteur.
export function Block({ title, line, children }) {
  return (
    <div className="rounded-card border border-border bg-bg-card p-3 space-y-2 min-w-0">
      <div>
        <h4 className="text-xs font-semibold text-text-primary">{title}</h4>
        {line && <p className="text-xxs text-text-tertiary">{line}</p>}
      </div>
      {children}
    </div>
  );
}

// `formatLabel` : l'axe abrège la date en mois, l'infobulle la dit en entier
// (F171-3, Z4-12) ; sans lui, la courbe mensuelle garde le libellé de l'axe.
// Exportée pour la référence mensuelle d'une matière première (F180), tracée
// dans son unité sur son propre graphique.
export function Curve({ data, xKey, label, formatX, formatLabel = formatX, formatY }) {
  const C = useMarketColors();
  const tick = { fill: C.textTertiary, fontSize: 10 };
  return (
    <div className="h-52" role="img" aria-label={label}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 6, right: 10, bottom: 0, left: 4 }}>
          <CartesianGrid stroke={C.cardBorder} strokeDasharray="2 4" vertical={false} />
          <XAxis dataKey={xKey} tick={tick} tickLine={false} axisLine={{ stroke: C.cardBorder }} tickFormatter={formatX} minTickGap={48} />
          <YAxis domain={['auto', 'auto']} tick={tick} tickLine={false} axisLine={false} width={56} tickFormatter={formatY} />
          <Tooltip
            formatter={(v) => [formatY(v), label]}
            labelFormatter={formatLabel}
            contentStyle={{ backgroundColor: C.cardBg, border: `0.5px solid ${C.cardBorder}`, fontSize: 11 }}
          />
          <Line dataKey="value" stroke={C.textSecondary} strokeWidth={1.5} dot={false} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

const cell = 'py-1 pl-2 text-right font-mono font-tabular text-text-primary whitespace-nowrap';
const head = 'py-1 pl-2 text-right font-normal text-text-tertiary';

export function Level({ view, title = 'Courbe (100 à la première séance)' }) {
  return (
    <Block title={title} line={view.level.line}>
      <p className="text-xs text-text-secondary">
        <span className="font-mono font-tabular text-base text-text-primary">{view.level.latest}</span> au {view.level.latestDate ?? '—'}
      </p>
      <Curve
        data={view.level.points}
        xKey="date"
        label="Niveau"
        formatX={(d) => dayDisplay(d)?.slice(3) ?? ''}
        formatLabel={(d) => dayDisplay(d) ?? ''}
        formatY={(v) => formatNumber(v, 0)}
      />
    </Block>
  );
}

export function Drawdown({ d, title = 'Baisses depuis le plus haut' }) {
  return (
    <Block title={title} line={d.line}>
      <p className="text-xs text-text-secondary">
        Pire baisse <span className="font-mono font-tabular text-text-primary">{d.max}</span>
        {d.peak && d.trough ? ` : du ${d.peak} au ${d.trough}` : ''}
        {d.recovery ? ` ; ${d.recovery}` : ''}.
      </p>
      <p className="text-xs text-text-secondary">
        Aujourd’hui <span className="font-mono font-tabular text-text-primary">{d.current}</span>
        {d.currentPeak ? ` sous le plus haut du ${d.currentPeak}` : ''}.
      </p>
      <Curve
        data={d.points}
        xKey="date"
        label="Écart au plus haut"
        formatX={(x) => dayDisplay(x)?.slice(3) ?? ''}
        formatLabel={(x) => dayDisplay(x) ?? ''}
        formatY={(v) => pct(v, { decimals: 0 })}
      />
    </Block>
  );
}

export function Rolling({ rows, note = null }) {
  const [chosen, setChosen] = useState(null);
  const served = rows.filter((r) => r.points.length > 0);
  const current = served.find((r) => r.key === chosen) ?? served[0] ?? null;
  return (
    <Block title="Rendements glissants (en % par an)" line={current?.line}>
      <div className="overflow-x-auto">
        <table className="w-full text-xxs">
          <thead>
            <tr>
              <th className="py-1 text-left font-normal text-text-tertiary">Durée</th>
              <th className={head}>Dernier</th>
              <th className={head}>Le plus bas</th>
              <th className={head}>Médiane</th>
              <th className={head}>Le plus haut</th>
              <th className={head}>En baisse</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.key} className="border-t border-border">
                <td className="py-1 text-text-secondary">{r.label}</td>
                {r.reasonLabel ? (
                  <td colSpan={5} className="py-1 pl-2 text-text-secondary">{r.reasonLabel}</td>
                ) : (
                  <>
                    <td className={cell}>{r.latest.value}</td>
                    <td className={cell} title={r.min.month ?? undefined}>{r.min.value}</td>
                    <td className={cell}>{r.median}</td>
                    <td className={cell} title={r.max.month ?? undefined}>{r.max.value}</td>
                    <td className={cell}>{r.negative ?? '—'} sur {r.n ?? '—'}</td>
                  </>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {note && <p className="text-xxs text-text-tertiary">{note}</p>}
      {current && (
        <>
          <div className="flex flex-wrap gap-1" role="group" aria-label="Durée de la courbe">
            {served.map((r) => (
              <button
                key={r.key}
                type="button"
                aria-pressed={r.key === current.key}
                onClick={() => setChosen(r.key)}
                className={`px-2 py-0.5 text-xxs rounded-card border ${
                  r.key === current.key ? 'border-text-secondary text-text-primary' : 'border-border text-text-secondary'
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>
          <p className="text-xxs text-text-tertiary">
            Chaque point : le rendement annuel des {current.label} qui finissent ce mois-là. Le plus bas fini en {current.min.month ?? '—'},
            le plus haut en {current.max.month ?? '—'}.
          </p>
          <Curve
            data={current.points}
            xKey="month"
            label={`Rendement sur ${current.label}`}
            formatX={(m) => monthDisplay(m) ?? ''}
            formatY={(v) => pct(v, { decimals: 0 })}
          />
        </>
      )}
    </Block>
  );
}

export function Months({ view }) {
  return (
    <Block title="Mois par mois du calendrier" line={view.returnsLine}>
      {view.seasonalityNote && <p className="text-xs text-text-secondary">{view.seasonalityNote}</p>}
      <div className="overflow-x-auto">
        <table className="w-full text-xxs">
          <thead>
            <tr>
              <th className="py-1 text-left font-normal text-text-tertiary">Mois</th>
              <th className={head}>Années</th>
              <th className={head}>Moyenne</th>
              <th className={head}>Médiane</th>
              <th className={head}>Le plus bas</th>
              <th className={head}>Le plus haut</th>
              <th className={head}>En baisse</th>
            </tr>
          </thead>
          <tbody>
            {view.months.map((r) => (
              <tr key={r.month} className="border-t border-border">
                <td className="py-1 text-text-secondary">{r.name}</td>
                <td className={cell}>{r.n ?? '—'}</td>
                <td className={cell}>{r.mean}</td>
                <td className={cell}>{r.median}</td>
                <td className={cell}>{r.min}</td>
                <td className={cell}>{r.max}</td>
                <td className={cell}>{r.negative ?? '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Block>
  );
}

export function Distribution({ d, line }) {
  if (!d) return null;
  const rows = [
    ['Mois mesurés', d.n ?? '—'],
    ['Mois en baisse', d.negative ?? '—'],
    ['Moyenne', d.mean],
    ['Écart type', d.deviation],
    ['Le plus bas', d.min.month ? `${d.min.value} (${d.min.month})` : d.min.value],
    ['Premier quart sous', d.q1],
    ['Médiane', d.median],
    ['Dernier quart au-dessus de', d.q3],
    ['Le plus haut', d.max.month ? `${d.max.value} (${d.max.month})` : d.max.value],
  ];
  return (
    <Block title="Répartition des rendements d’un mois" line={line}>
      {d.reasonLabel ? (
        <p className="text-xs text-text-secondary">{d.reasonLabel}</p>
      ) : (
        <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-xxs">
          {rows.map(([label, value]) => (
            <div key={label} className="flex justify-between gap-2 border-t border-border pt-1">
              <dt className="text-text-secondary">{label}</dt>
              <dd className="font-mono font-tabular text-text-primary">{value}</dd>
            </div>
          ))}
        </dl>
      )}
    </Block>
  );
}

/**
 * Détail d'un secteur sous la carte (F128) : une requête, au clic seulement.
 * Hors États-Unis (P30 étape 1), `market` part avec le symbole, et le fonds lu
 * (`etf`, servi par la carte) est écrit sous le titre avec sa classification.
 */
export default function SectorDetail({ symbol, onClose, market = 'us', etf = null, classification = null, sectorLabel = null }) {
  const query = useMarketsSectorDetail(symbol, market);
  const view = useMemo(
    () => sectorDetailView(query.data, { isLoading: query.isLoading, isError: query.isError }),
    [query.data, query.isLoading, query.isError]
  );

  return (
    <section className="space-y-3" aria-label={`Détail du secteur ${symbol}`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h3 className="text-sm font-semibold text-text-primary">
          {view.state === 'ready' && (view.gicsSector ?? sectorLabel) ? `${view.gicsSector ?? sectorLabel} · ` : ''}
          <span className="font-mono">{symbol}</span> en détail
        </h3>
        <button type="button" onClick={onClose} className="px-2 py-0.5 text-xs rounded-card border border-border text-text-secondary">
          Fermer
        </button>
      </div>
      {etf && (
        <p className="text-xxs text-text-tertiary">
          ETF <span className="font-mono">{etf.symbol ?? symbol}</span>
          {etf.name && <> · {etf.name}</>}
          {etf.indexTracked && <> · suit {etf.indexTracked}</>}
          {' · '}{classification ?? 'classification non servie'}
          {' · '}{etf.currency ?? 'devise non servie'}
          {etf.distributionLabel && <> · {etf.distributionLabel}</>}
          {etf.venueMic && <> · coté sur {etf.venueMic}</>}
        </p>
      )}
      {view.state === 'pending' && <LoadingSkeleton className="h-48" />}
      {view.state === 'failed' && (
        <p className="text-xs text-text-secondary">Le détail de ce secteur n’a pas pu être chargé. La carte ci-dessus n’est pas concernée.</p>
      )}
      {view.state === 'none' && (
        <p className="text-xs text-text-secondary">
          {view.reasonLabel ?? 'Aucune donnée servie.'}
          {!view.reasonLabel && view.reason && <span className="font-mono"> ({view.reason})</span>}
        </p>
      )}
      {view.state === 'ready' && (
        <>
          <p className="text-xs text-text-secondary">
            Fonds coté depuis le <span className="font-mono font-tabular">{view.firstSession ?? '—'}</span>, lu jusqu’au{' '}
            <span className="font-mono font-tabular">{view.asOf ?? '—'}</span>
            {' · '}
            {view.basis ?? <>base non servie ({view.basisReason ?? '—'})</>}
            {view.excludedPartial && <> · séance du {view.excludedPartial} en cours, écartée</>}
            {view.droppedRows ? <> · {view.droppedRows} séance(s) sans clôture écartée(s)</> : null}
          </p>
          {view.running && (
            <p className="text-xs text-text-secondary">
              Mois en cours ({view.running.month}, au {view.running.asOf}) :{' '}
              <span className="font-mono font-tabular text-text-primary">{view.running.value}</span>, hors de tous les tableaux ci-dessous.
            </p>
          )}
          {view.missingMonths.length > 0 && (
            <p className="text-xs text-text-secondary">Mois sans rendement : {view.missingMonths.join(', ')}.</p>
          )}
          <div className="grid gap-3 lg:grid-cols-2">
            <Level view={view} />
            <Drawdown d={view.drawdown} />
          </div>
          <Rolling rows={view.rolling} />
          <div className="grid gap-3 lg:grid-cols-2">
            <Months view={view} />
            <Distribution d={view.distribution} line={view.returnsLine} />
          </div>
          {view.monthDefinition && <p className="text-xxs text-text-tertiary">Un mois : {view.monthDefinition}.</p>}
        </>
      )}
    </section>
  );
}
