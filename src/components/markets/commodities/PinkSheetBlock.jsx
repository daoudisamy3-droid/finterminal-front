import { useMemo, useState } from 'react';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

import { useMarketColors } from '../colors';
import { usePinkSheetCatalogue, usePinkSheetDefinitions, usePinkSheetSeries } from '../../../hooks/usePinkSheet';
import { catalogueView, definitionsView, notesMatching, seriesView } from '../../../utils/pinkSheet';
import { formatNumber } from '../../../utils/format';
import { PS_CAVEATS, PS_MONTHS, PS_NOTES_NOT_JOINED, PS_NOT_USD, PS_UNKNOWN_KEY } from './pinkSheetLabels';
import SectionShell, { Card, SectionFooter, SectionSkeleton } from '../../macro/SectionShell';

const SANS = 'system-ui, -apple-system, BlinkMacSystemFont, Inter, sans-serif';

/**
 * Bloc « Cours mensuels — Banque mondiale », sous les cotations à terme. Ses
 * requêtes sont à lui : une panne de Yahoo au-dessus ne le retire pas, et
 * inversement. Une série à la fois : les unités diffèrent d'une série à l'autre.
 */
export default function PinkSheetBlock({ visible }) {
  const [chosen, setChosen] = useState(null);
  const [months, setMonths] = useState(120);
  const catalogueQuery = usePinkSheetCatalogue({ enabled: visible });
  const catalogue = useMemo(() => (catalogueQuery.data ? catalogueView(catalogueQuery.data) : null), [catalogueQuery.data]);
  const ready = catalogue?.state === 'ready';
  const key = chosen ?? (ready ? catalogue.defaultKey : null);

  return (
    <SectionShell
      id="cours-mensuels"
      title="Cours mensuels — Banque mondiale"
      hint="71 matières premières et indices de prix, un point par mois"
      visible={visible}
      query={catalogueQuery}
      view={catalogue?.state === 'malformed' ? { state: 'empty' } : catalogue}
      skeletonHeight={520}
      emptyReason="Réponse illisible : la forme servie n’est pas celle attendue."
      toolbar={ready ? <Pickers options={catalogue.options} value={key} onChange={setChosen} months={months} onMonths={setMonths} /> : null}
    >
      {ready && (
        <div className="space-y-2.5">
          <Series seriesKey={key} months={months} visible={visible} />
          <Definitions />
        </div>
      )}
    </SectionShell>
  );
}

function Pickers({ options, value, onChange, months, onMonths }) {
  const C = useMarketColors();
  const style = { border: `0.5px solid ${C.cardBorder}`, color: C.textPrimary, backgroundColor: C.cardBg, fontFamily: SANS };
  return (
    <div className="flex flex-wrap items-center gap-2">
      <select
        value={value ?? ''}
        onChange={(e) => onChange(e.target.value)}
        aria-label="Série mensuelle"
        className="text-[12px] rounded-lg px-2 py-1.5 max-w-full"
        style={style}
      >
        {options.map((o) => (
          <option key={o.key} value={o.key}>
            {o.label} ({o.unit})
          </option>
        ))}
      </select>
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Profondeur">
        {PS_MONTHS.map((m) => {
          const active = m.months === months;
          return (
            <button
              key={m.months}
              type="button"
              onClick={() => onMonths(m.months)}
              aria-pressed={active}
              className="text-[11px] shrink-0"
              style={{
                ...style,
                padding: '3px 10px',
                borderRadius: '999px',
                backgroundColor: active ? C.cardBg : 'transparent',
                color: active ? C.textPrimary : C.textTertiary,
                fontWeight: active ? 600 : 400,
              }}
            >
              {m.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Message({ children }) {
  const C = useMarketColors();
  return (
    <Card>
      <div className="text-[13px]" style={{ color: C.textSecondary }}>
        {children}
      </div>
    </Card>
  );
}

function Series({ seriesKey, months, visible }) {
  const C = useMarketColors();
  const query = usePinkSheetSeries(seriesKey, months, { enabled: visible });
  const view = useMemo(() => (query.data ? seriesView(query.data, seriesKey) : null), [query.data, seriesKey]);

  if (query.isLoading) return <SectionSkeleton height={360} />;
  if (query.isError) return <Message>La requête n’a pas abouti. Réessayez dans un instant.</Message>;
  if (view?.state === 'unavailable') {
    return <Message>{view.unavailableReasonLabel ?? `Indisponible (raison servie : ${view.unavailableReason ?? '—'}).`}</Message>;
  }
  if (view?.state === 'unknown') return <Message>{PS_UNKNOWN_KEY}</Message>;
  if (view?.state !== 'ready') return <Message>Réponse illisible : la forme servie n’est pas celle attendue.</Message>;

  return (
    <Card padding="14px 16px">
      <div className="text-[13px]" style={{ color: C.textPrimary, fontWeight: 500 }}>
        {view.label}
      </div>
      <div className="mt-1">
        <span className="font-mono font-tabular text-[22px]" style={{ color: C.textPrimary }}>
          {view.latestText}
        </span>
        <span className="ml-2 text-[11px]" style={{ color: C.textSecondary }}>
          {view.unit} · moyenne de {view.latestMonth}
        </span>
      </div>
      {!view.isUsdPrice && (
        <div className="mt-1 text-[11px]" style={{ color: C.amber }}>
          {PS_NOT_USD}
        </div>
      )}

      <div className="mt-3" style={{ height: '240px' }}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={view.points} margin={{ top: 6, right: 10, bottom: 0, left: 4 }}>
            <CartesianGrid stroke={C.cardBorder} strokeDasharray="2 4" vertical={false} />
            <XAxis
              dataKey="month"
              tick={{ fill: C.textTertiary, fontSize: 10, fontFamily: SANS }}
              axisLine={{ stroke: C.cardBorder }}
              tickLine={false}
              minTickGap={40}
            />
            <YAxis
              domain={['auto', 'auto']}
              tick={{ fill: C.textTertiary, fontSize: 10, fontFamily: SANS }}
              tickFormatter={(v) => formatNumber(v, 0)}
              axisLine={false}
              tickLine={false}
              width={60}
            />
            <Tooltip content={<PointTooltip unit={view.unit} />} />
            <Line dataKey="value" stroke={C.textSecondary} strokeWidth={1.5} dot={<IsolatedDot />} isAnimationActive={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
      {view.missingMonths > 0 && (
        <div className="text-[11px]" style={{ color: C.textSecondary }}>
          {view.missingMonths} mois sans valeur à la source sur la période : la courbe y est coupée.
        </div>
      )}

      <div className="mt-3 overflow-x-auto">
        <table className="w-full text-[11px]">
          <thead>
            <tr style={{ color: C.textTertiary }}>
              <th className="text-left font-normal py-1 pr-3">Mois</th>
              <th className="text-right font-normal py-1">{view.unit}</th>
            </tr>
          </thead>
          <tbody>
            {view.recent.map((r) => (
              <tr key={r.period} style={{ borderTop: `0.5px solid ${C.cardBorder}` }}>
                <td className="py-1 pr-3" style={{ color: C.textSecondary }}>
                  {r.month}
                </td>
                <td className="py-1 text-right font-mono font-tabular" style={{ color: C.textPrimary }}>
                  {r.text}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className="mt-3 space-y-0.5 text-[11px] leading-relaxed" style={{ color: C.textSecondary }}>
        {PS_CAVEATS.map((text) => (
          <li key={text}>{text}</li>
        ))}
      </ul>
      <SectionFooter
        source="Banque mondiale (Pink Sheet)"
        extra={`série depuis ${view.firstMonth} · classeur mis à jour le ${view.updatedText ?? '—'}`}
      />
    </Card>
  );
}

function IsolatedDot({ cx, cy, payload }) {
  const C = useMarketColors();
  if (!payload?.isolated || cy == null) return null;
  return <circle cx={cx} cy={cy} r={2} fill={C.textSecondary} />;
}

function PointTooltip({ active, payload, unit }) {
  const C = useMarketColors();
  if (!active || !payload?.length) return null;
  const p = payload[0].payload;
  return (
    <div
      className="bg-bg"
      style={{
        border: `0.5px solid ${C.cardBorder}`,
        borderRadius: '8px',
        padding: '8px 10px',
        fontFamily: SANS,
        fontSize: '11px',
        color: C.textSecondary,
      }}
    >
      <div style={{ color: C.textPrimary, fontWeight: 600 }}>{p.month}</div>
      <div className="font-mono font-tabular">
        {formatNumber(p.value)} {unit}
      </div>
    </div>
  );
}

// Les notes ne sont lues qu'à l'ouverture : une centaine de paragraphes en anglais.
function Definitions() {
  const C = useMarketColors();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState('');
  const query = usePinkSheetDefinitions({ enabled: open });
  const view = useMemo(() => (query.data ? definitionsView(query.data) : null), [query.data]);
  const notes = view?.state === 'ready' ? notesMatching(view.notes, typed) : [];

  return (
    <Card padding="12px 16px">
      <button
        type="button"
        onClick={() => setOpen((x) => !x)}
        aria-expanded={open}
        className="text-[12px]"
        style={{ color: C.textSecondary, textDecoration: 'underline', fontFamily: SANS }}
      >
        {open ? 'Masquer les notes de définition' : 'Notes de définition de la source (en anglais)'}
      </button>
      {open && query.isLoading && <SectionSkeleton height={120} />}
      {open && (query.isError || (view && view.state !== 'ready')) && (
        <div className="mt-2 text-[12px]" style={{ color: C.textSecondary }}>
          {view?.unavailableReasonLabel ?? 'Les notes n’ont pas pu être lues.'}
        </div>
      )}
      {open && view?.state === 'ready' && (
        <div className="mt-2">
          <div className="text-[11px] leading-relaxed" style={{ color: C.textTertiary }}>
            {view.count ?? '—'} notes, dont {view.flagged ?? '—'} marquées d’une étoile. {PS_NOTES_NOT_JOINED}
          </div>
          <input
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            aria-label="Chercher dans les notes"
            placeholder="Coal, Rice, Gold…"
            className="mt-2 text-[12px] rounded-lg px-2 py-1.5 w-56"
            style={{ border: `0.5px solid ${C.cardBorder}`, color: C.textPrimary, backgroundColor: C.cardBg }}
          />
          <ul className="mt-2 space-y-1 text-[11px] leading-relaxed max-h-80 overflow-y-auto" style={{ color: C.textSecondary }}>
            {notes.map((n) => (
              <li key={n.text}>
                {n.flagged ? '★ ' : ''}
                {n.text}
              </li>
            ))}
            {notes.length === 0 && <li>Aucune note ne contient « {typed} ».</li>}
          </ul>
        </div>
      )}
    </Card>
  );
}
