import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

import { useMarketColors } from '../markets/colors';
import { useThemeColors } from '../../theme/useThemeColors';
import { useWorldBankCompare } from '../../hooks/useWorldBank';
import { compareView, parseCodes, wbValueText } from '../../utils/worldBank';
import {
  WB_COUNTRY_CHOICES,
  WB_DEFAULT_COMPARE,
  WB_INDICATORS,
  WB_MAX_COMPARE,
} from './worldBankLabels';
import SectionShell, { Card } from './SectionShell';
import { WorldBankAttribution, YearTooltip, controlStyleOf } from './CountrySection';

const SANS = 'system-ui, -apple-system, BlinkMacSystemFont, Inter, sans-serif';

const labelOf = (code) => WB_COUNTRY_CHOICES.find((c) => c.code === code)?.label ?? code;

/**
 * Macro › Pays, le comparateur (`/macro/world-bank/compare`).
 *
 * Un indicateur, jusqu'à dix entités (le plafond du back), choisis dans
 * l'adresse (`?indicateur=inflation&comparer=FRA,USA`). Un petit graphique par
 * entité plutôt que dix traits sur un seul : aucune palette ne distingue dix
 * séries sans légende à déchiffrer. Les taux partagent une échelle ; chaque
 * population garde la sienne, et l'écran le dit.
 */
export default function CountryCompareSection({ id = 'pays-comparer', title = 'Comparer des pays' }) {
  const C = useMarketColors();
  const [search, setSearch] = useSearchParams();
  const indicator = WB_INDICATORS.some((i) => i.key === search.get('indicateur'))
    ? search.get('indicateur')
    : WB_INDICATORS[1].key;
  const served = search.has('comparer') ? parseCodes(search.get('comparer')) : WB_DEFAULT_COMPARE;
  const countries = served.slice(0, WB_MAX_COMPARE);
  const [other, setOther] = useState('');
  const query = useWorldBankCompare(indicator, countries);
  const view = useMemo(() => (query.data ? compareView(query.data) : null), [query.data]);
  const shellView = view?.state === 'malformed' ? { state: 'empty' } : view;
  const controlStyle = controlStyleOf(C);

  const update = (changes) => {
    const params = new URLSearchParams(search);
    for (const [k, v] of Object.entries(changes)) params.set(k, v);
    setSearch(params, { replace: true });
  };
  const setCountries = (list) => update({ comparer: list.join(',') });
  const add = (code) => {
    if (!code || countries.includes(code) || countries.length >= WB_MAX_COMPARE) return;
    setCountries([...countries, code]);
  };
  const full = countries.length >= WB_MAX_COMPARE;

  const toolbar = (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Indicateur comparé">
        {WB_INDICATORS.map((i) => (
          <button
            key={i.key}
            type="button"
            aria-pressed={i.key === indicator}
            onClick={() => update({ indicateur: i.key })}
            className="text-[11px] rounded-md px-2.5 py-1"
            style={{
              border: `0.5px solid ${C.cardBorder}`,
              backgroundColor: i.key === indicator ? C.cardBg : 'transparent',
              color: i.key === indicator ? C.textPrimary : C.textTertiary,
            }}
          >
            {i.short}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-1.5" aria-label="Entités comparées">
        {countries.map((code) => (
          <span
            key={code}
            className="inline-flex items-center gap-1 text-[11px] rounded-md px-2 py-0.5"
            style={{ border: `0.5px solid ${C.cardBorder}`, color: C.textSecondary }}
          >
            {labelOf(code)}
            <button
              type="button"
              aria-label={`Retirer ${labelOf(code)}`}
              onClick={() => setCountries(countries.filter((c) => c !== code))}
              style={{ color: C.textTertiary }}
            >
              ×
            </button>
          </span>
        ))}
        <select
          aria-label="Ajouter un pays ou un agrégat"
          value=""
          disabled={full}
          onChange={(e) => add(e.target.value)}
          style={controlStyle}
        >
          <option value="">{full ? `${WB_MAX_COMPARE} entités au plus` : 'Ajouter…'}</option>
          {WB_COUNTRY_CHOICES.filter((c) => !countries.includes(c.code)).map((c) => (
            <option key={c.code} value={c.code}>
              {c.label} · {c.code}
            </option>
          ))}
        </select>
        <form
          className="flex items-center gap-1"
          onSubmit={(e) => {
            e.preventDefault();
            add(parseCodes(other)[0]);
            setOther('');
          }}
        >
          <input
            aria-label="Ajouter un code Banque mondiale"
            value={other}
            onChange={(e) => setOther(e.target.value)}
            placeholder="code"
            maxLength={3}
            disabled={full}
            style={{ ...controlStyle, width: '72px' }}
          />
        </form>
      </div>
    </div>
  );

  let body = null;
  if (countries.length === 0) {
    body = (
      <Card>
        <p className="text-[13px]" style={{ color: C.textSecondary }}>
          Aucune entité choisie : ajoutez un pays ou un agrégat.
        </p>
      </Card>
    );
  }

  return (
    <SectionShell
      id={id}
      title={title}
      hint="Un indicateur, jusqu’à dix pays ou agrégats côte à côte"
      visible
      query={countries.length ? query : { isLoading: false }}
      view={countries.length ? shellView : { state: 'ready' }}
      skeletonHeight={320}
      toolbar={toolbar}
      emptyReason="Réponse vide ou illisible : aucune série à comparer."
    >
      {body}
      {countries.length > 0 && view?.state === 'ready' && <CompareBody view={view} />}
    </SectionShell>
  );
}

function CompareBody({ view }) {
  const C = useMarketColors();
  return (
    <div className="space-y-2.5">
      <Card padding="12px 16px">
        <div className="overflow-x-auto">
          <table className="w-full text-[12px]" data-testid="wb-compare-table">
            <thead>
              <tr style={{ color: C.textTertiary }}>
                <th className="text-left font-normal py-1">Entité</th>
                <th className="text-right font-normal py-1">{view.label}</th>
                <th className="text-right font-normal py-1">Année</th>
                <th className="text-right font-normal py-1">Sur un an</th>
              </tr>
            </thead>
            <tbody>
              {view.rows.map((r) => (
                <tr key={r.code} style={{ borderTop: `0.5px solid ${C.cardBorder}` }}>
                  <td className="py-1" style={{ color: C.textSecondary }}>
                    {r.name} <span className="font-mono text-[10px]">{r.code}</span>
                    {r.kind === 'aggregate' && <span className="text-[10px]" style={{ color: C.textTertiary }}> · agrégat</span>}
                  </td>
                  <td className="py-1 text-right font-mono font-tabular" style={{ color: C.textPrimary }}>
                    {r.latestText}
                    {r.latestReason && <div className="font-sans text-[10px]" style={{ color: C.textTertiary }}>{r.latestReason}</div>}
                  </td>
                  <td className="py-1 text-right font-mono font-tabular" style={{ color: C.textSecondary }}>{r.latestPeriod ?? '—'}</td>
                  <td className="py-1 text-right font-mono font-tabular" style={{ color: C.textSecondary }}>
                    {r.yoy.text ?? '—'}
                    {!r.yoy.text && r.yoy.reason && <div className="font-sans text-[10px]" style={{ color: C.textTertiary }}>{r.yoy.reason}</div>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {view.unknown.length > 0 && (
          <p className="mt-2 text-[11px]" style={{ color: C.textTertiary }} data-testid="wb-unknown">
            Codes absents de la table chargée depuis la Banque mondiale : {view.unknown.join(', ')}.
          </p>
        )}
        <p className="mt-1 text-[10px]" style={{ color: C.textTertiary }}>
          Pays et agrégats ne s’additionnent pas : un agrégat regroupe des pays déjà listés ailleurs.
        </p>
      </Card>
      <div className="text-[10px]" style={{ color: C.textMuted }}>
        {view.sharedScale
          ? 'Même échelle pour tous les graphiques.'
          : 'Chaque graphique a sa propre échelle : une population se compare par sa forme, pas par la hauteur du trait.'}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
        {view.rows.map((r) => (
          <SmallChart key={r.code} row={r} view={view} />
        ))}
      </div>
      <WorldBankAttribution attribution={view.attribution} />
    </div>
  );
}

function SmallChart({ row, view }) {
  const C = useMarketColors();
  const LINE = useThemeColors().info;
  const fmt = (v) => wbValueText(v, view.unit);
  return (
    <Card padding="10px 12px">
      <div className="text-[11px]" style={{ color: C.textSecondary }}>
        {row.name} · dernière valeur{' '}
        <span className="font-mono font-tabular" style={{ color: C.textPrimary }}>{row.latestText}</span>
        {row.latestPeriod ? ` (${row.latestPeriod})` : ''}
      </div>
      <div className="mt-1.5" style={{ height: '140px' }}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={row.chart} margin={{ top: 4, right: 6, bottom: 0, left: 0 }}>
            <CartesianGrid stroke={C.cardBorder} strokeDasharray="2 4" vertical={false} />
            <XAxis dataKey="period" tick={{ fill: C.textTertiary, fontSize: 9, fontFamily: SANS }} axisLine={{ stroke: C.cardBorder }} tickLine={false} minTickGap={24} />
            <YAxis
              domain={view.domain ?? ['auto', 'auto']}
              tick={{ fill: C.textTertiary, fontSize: 9, fontFamily: SANS }}
              axisLine={false}
              tickLine={false}
              width={58}
              tickFormatter={fmt}
            />
            <Tooltip content={<YearTooltip unit={view.unit} />} />
            <Line type="linear" dataKey="value" stroke={LINE} strokeWidth={1.4} dot={false} isAnimationActive={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
      {row.empty > 0 && (
        <div className="mt-0.5 text-[9px]" style={{ color: C.textMuted }}>
          {row.empty} case{row.empty > 1 ? 's' : ''} vide{row.empty > 1 ? 's' : ''} publiée{row.empty > 1 ? 's' : ''} : trou dans la courbe, jamais 0
        </div>
      )}
    </Card>
  );
}
