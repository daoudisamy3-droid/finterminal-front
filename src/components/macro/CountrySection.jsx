import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

import { useMarketColors } from '../markets/colors';
import { useThemeColors } from '../../theme/useThemeColors';
import { useWorldBankCountry } from '../../hooks/useWorldBank';
import { countryView, detailView, parseCodes, wbValueText } from '../../utils/worldBank';
import { WB_COUNTRY_CHOICES, WB_DEFAULT_COUNTRY, WB_PERIODS } from './worldBankLabels';
import IndicatorTile from './IndicatorTile';
import SectionShell, { Card } from './SectionShell';

const SANS = 'system-ui, -apple-system, BlinkMacSystemFont, Inter, sans-serif';

export const controlStyleOf = (C) => ({
  backgroundColor: C.cardBg,
  border: `0.5px solid ${C.cardBorder}`,
  borderRadius: '8px',
  color: C.textPrimary,
  fontFamily: SANS,
  fontSize: '12px',
  padding: '6px 8px',
});

/** Pied commun aux deux blocs : la citation SERVIE, mot pour mot, et sa licence. */
export function WorldBankAttribution({ attribution, excluded = [] }) {
  const C = useMarketColors();
  if (!attribution) return null;
  return (
    <div className="mt-3 text-[10px] leading-relaxed" style={{ color: C.textTertiary }} data-testid="wb-attribution">
      <div>
        {attribution.citation}
        {attribution.licenseUrl && (
          <>
            {' · '}
            <a href={attribution.licenseUrl} target="_blank" rel="noopener noreferrer" style={{ textDecoration: 'underline' }}>
              licence
            </a>
          </>
        )}
      </div>
      {attribution.producers.length > 0 && (
        <div>
          Producteurs d’origine :{' '}
          {attribution.producers.map((p) => (p.label ? `${p.label} — ${p.who}` : p.who)).join(' ; ')}
        </div>
      )}
      {attribution.transformation && <div>Transformation : {attribution.transformation}</div>}
      {excluded.map((e) => (
        <div key={e.code}>
          Écarté par le back : <span className="font-mono">{e.code}</span> — {e.why}
        </div>
      ))}
    </div>
  );
}

/**
 * Macro › Pays, la fiche (Banque mondiale, `/macro/world-bank/country/{code}`).
 *
 * Une entité choisie dans l'adresse (`?pays=FRA`), trois tuiles ; un clic sur
 * une tuile ouvre son historique complet, une fenêtre au choix et ses
 * statistiques. UNE requête par entité, l'historique entier (1960 →) : la
 * fenêtre se choisit sans relire le back.
 */
export default function CountrySection({ id = 'pays-fiche', title = 'Fiche pays' }) {
  const C = useMarketColors();
  const [search, setSearch] = useSearchParams();
  const code = (parseCodes(search.get('pays'))[0] ?? WB_DEFAULT_COUNTRY);
  const [openKey, setOpenKey] = useState(null);
  const [other, setOther] = useState('');
  const query = useWorldBankCountry(code);
  const view = useMemo(() => (query.data ? countryView(query.data) : null), [query.data]);
  const shellView = view?.state === 'malformed' ? { state: 'empty' } : view;
  const open = view?.state === 'ready' ? view.tiles.find((t) => t.key === openKey) ?? null : null;

  const choose = (next) => {
    const params = new URLSearchParams(search);
    params.set('pays', next);
    setSearch(params, { replace: true });
    setOpenKey(null);
  };
  const known = WB_COUNTRY_CHOICES.some((c) => c.code === code);
  const controlStyle = controlStyleOf(C);

  const toolbar = (
    <div className="flex flex-wrap items-end gap-2">
      <label className="flex flex-col gap-1 text-[10px] uppercase tracking-[0.08em]" style={{ color: C.textSecondary }}>
        Pays ou agrégat
        <select
          aria-label="Pays ou agrégat"
          value={known ? code : ''}
          onChange={(e) => e.target.value && choose(e.target.value)}
          style={controlStyle}
        >
          {!known && <option value="">{code} (saisi)</option>}
          {WB_COUNTRY_CHOICES.map((c) => (
            <option key={c.code} value={c.code}>
              {c.label} · {c.code}
            </option>
          ))}
        </select>
      </label>
      <form
        className="flex items-end gap-1.5"
        onSubmit={(e) => {
          e.preventDefault();
          const next = parseCodes(other)[0];
          if (next) choose(next);
          setOther('');
        }}
      >
        <label className="flex flex-col gap-1 text-[10px] uppercase tracking-[0.08em]" style={{ color: C.textSecondary }}>
          Autre code Banque mondiale
          <input
            aria-label="Autre code Banque mondiale"
            value={other}
            onChange={(e) => setOther(e.target.value)}
            placeholder="ex. VNM"
            maxLength={3}
            style={{ ...controlStyle, width: '96px' }}
          />
        </label>
        <button type="submit" className="text-[11px] rounded-md px-2.5 py-1.5" style={{ border: `0.5px solid ${C.cardBorder}`, color: C.textSecondary }}>
          Ouvrir
        </button>
      </form>
    </div>
  );

  return (
    <SectionShell
      id={id}
      title={title}
      hint="Croissance du PIB, inflation et population, valeurs annuelles telles que publiées"
      visible
      query={query}
      view={shellView}
      skeletonHeight={260}
      toolbar={toolbar}
      emptyReason="Réponse vide ou illisible : aucun indicateur à montrer."
    >
      {view?.state === 'ready' && (
        <div className="space-y-2.5">
          <div className="text-[12px]" style={{ color: C.textSecondary }}>
            <span style={{ color: C.textPrimary, fontWeight: 600 }}>{view.entity.name ?? view.entity.code}</span>
            {' · '}
            <span className="font-mono">{view.entity.code}</span>
            {view.kindLabel && ` · ${view.kindLabel}`}
            {view.entity.kind === 'aggregate' && ' (un groupe de pays, pas un pays)'}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {view.tiles.map((tile) => (
              <button
                key={tile.key}
                type="button"
                className="text-left w-full"
                aria-pressed={tile.key === openKey}
                aria-label={`${tile.label} : voir l’historique`}
                onClick={() => setOpenKey(tile.key === openKey ? null : tile.key)}
                style={{ borderRadius: '10px', outline: tile.key === openKey ? `1px solid ${C.textSecondary}` : 'none' }}
              >
                <IndicatorTile indicator={tile} />
              </button>
            ))}
          </div>
          {view.missing.length > 0 && (
            <div className="text-[11px]" style={{ color: C.textTertiary }}>
              {view.missing.map((m) => `${m.label} : ${m.sentence}`).join(' · ')}
            </div>
          )}
          {open && <IndicatorDetail tile={open} entityName={view.entity.name ?? view.entity.code} />}
          {!open && (
            <div className="text-[10px]" style={{ color: C.textMuted }}>
              Cliquez une tuile pour son historique depuis 1960, une fenêtre au choix et ses statistiques.
            </div>
          )}
          <WorldBankAttribution attribution={view.attribution} excluded={view.excluded} />
        </div>
      )}
    </SectionShell>
  );
}

function IndicatorDetail({ tile, entityName }) {
  const C = useMarketColors();
  const LINE = useThemeColors().info;
  const [period, setPeriod] = useState(WB_PERIODS[0].key);
  const years = WB_PERIODS.find((p) => p.key === period)?.years ?? null;
  const detail = useMemo(() => detailView(tile, years), [tile, years]);
  const fmt = (v) => wbValueText(v, tile.unit);

  return (
    <Card padding="14px 16px">
      <div data-testid="wb-detail">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div className="text-[12px]" style={{ color: C.textPrimary, fontWeight: 600 }}>
            {tile.fullLabel ?? tile.label} — {entityName}
          </div>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Fenêtre de l’historique">
            {WB_PERIODS.map((p) => (
              <button
                key={p.key}
                type="button"
                aria-pressed={p.key === period}
                onClick={() => setPeriod(p.key)}
                className="text-[11px] rounded-md px-2.5 py-1"
                style={{
                  border: `0.5px solid ${C.cardBorder}`,
                  backgroundColor: p.key === period ? C.cardBg : 'transparent',
                  color: p.key === period ? C.textPrimary : C.textTertiary,
                }}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {detail.state !== 'ready' || !detail.stats ? (
          <p className="mt-2 text-[12px]" style={{ color: C.textSecondary }}>
            Aucune valeur publiée sur cette fenêtre.
          </p>
        ) : (
          <>
            <div className="mt-2" style={{ height: '220px' }}>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={detail.chart} margin={{ top: 6, right: 10, bottom: 0, left: 4 }}>
                  <CartesianGrid stroke={C.cardBorder} strokeDasharray="2 4" vertical={false} />
                  <XAxis
                    dataKey="period"
                    tick={{ fill: C.textTertiary, fontSize: 10, fontFamily: SANS }}
                    axisLine={{ stroke: C.cardBorder }}
                    tickLine={false}
                    minTickGap={24}
                  />
                  <YAxis
                    domain={['auto', 'auto']}
                    tick={{ fill: C.textTertiary, fontSize: 10, fontFamily: SANS }}
                    axisLine={false}
                    tickLine={false}
                    width={64}
                    tickFormatter={fmt}
                  />
                  <Tooltip content={<YearTooltip unit={tile.unit} />} />
                  {/* connectNulls absent : une case vide reste un trou dans la courbe. */}
                  <Line type="linear" dataKey="value" stroke={LINE} strokeWidth={1.6} dot={false} isAnimationActive={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
            <dl className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-1.5 text-[11px]" data-testid="wb-stats">
              <Stat label={`Première valeur (${detail.stats.first.period})`} value={detail.stats.first.text} />
              <Stat label={`Dernière valeur (${detail.stats.last.period})`} value={detail.stats.last.text} />
              <Stat label={`Plus bas (${detail.stats.min.period})`} value={detail.stats.min.text} />
              <Stat label={`Plus haut (${detail.stats.max.period})`} value={detail.stats.max.text} />
              {detail.stats.meanText && <Stat label="Moyenne simple des taux annuels" value={detail.stats.meanText} />}
              {detail.stats.changeText && (
                <Stat
                  label={`Écart ${detail.stats.first.period} → ${detail.stats.last.period}`}
                  value={detail.stats.changeText}
                />
              )}
              <Stat label="Années publiées" value={`${detail.stats.filled} sur ${detail.stats.filled + detail.stats.empty}`} />
            </dl>
            {detail.gaps.length > 0 && (
              <p className="mt-2 text-[10px]" style={{ color: C.textTertiary }} data-testid="wb-gaps">
                Cases vides, laissées en trou et jamais comptées comme 0 :{' '}
                {detail.gaps.map((g) => `${g.period} (${g.reason})`).join(', ')}.
              </p>
            )}
            <details className="mt-2">
              <summary className="text-[11px] cursor-pointer" style={{ color: C.textSecondary }}>
                Valeurs année par année ({detail.rows.length})
              </summary>
              <div className="mt-1 max-h-64 overflow-y-auto">
                <table className="w-full max-w-md text-[12px]">
                  <tbody>
                    {detail.rows.map((r) => (
                      <tr key={r.period} style={{ borderTop: `0.5px solid ${C.cardBorder}` }}>
                        <td className="py-1" style={{ color: C.textSecondary }}>{r.period}</td>
                        <td className="py-1 text-right font-mono font-tabular" style={{ color: C.textPrimary }}>
                          {r.text}
                          {r.reason && <span className="font-sans text-[10px]" style={{ color: C.textTertiary }}> ({r.reason})</span>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          </>
        )}
      </div>
    </Card>
  );
}

function Stat({ label, value }) {
  const C = useMarketColors();
  return (
    <div>
      <dt style={{ color: C.textTertiary }}>{label}</dt>
      <dd className="font-mono font-tabular" style={{ color: C.textPrimary }}>{value}</dd>
    </div>
  );
}

export function YearTooltip({ active, payload, unit }) {
  const C = useMarketColors();
  if (!active || !payload?.length) return null;
  return (
    <div
      style={{
        backgroundColor: 'var(--ft-bg-card)',
        border: `0.5px solid ${C.cardBorder}`,
        borderRadius: '8px',
        padding: '6px 8px',
        fontFamily: SANS,
        fontSize: '11px',
        color: C.textSecondary,
      }}
    >
      <div style={{ color: C.textPrimary }}>{payload[0].payload.period}</div>
      {payload.map((p) => (
        <div key={p.dataKey} className="font-mono font-tabular">
          {p.name && p.name !== 'value' ? `${p.name} : ` : ''}
          {wbValueText(p.value, unit, { exact: true })}
        </div>
      ))}
    </div>
  );
}
