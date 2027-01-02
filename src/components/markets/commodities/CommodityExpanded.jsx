import { useMemo, useState } from 'react';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

import { LoadingSkeleton } from '../../ui';
import { useMarketColors } from '../colors';
import { useTickerOHLCVIntraday } from '../../../hooks/useTickerOHLCV';
import { usePinkSheetSeries } from '../../../hooks/usePinkSheet';
import { useCftcHistory } from '../../../hooks/useCommodityBadges';
import { seriesView } from '../../../utils/pinkSheet';
import { formatNumber } from '../../../utils/format';
import { dayDisplay } from '../../../utils/marketsSectorPerformance';
import {
  CFTC_ABSENT,
  CFTC_CONTRACT,
  CFTC_SEPARATE,
  PINK_KEY,
  STOCKS,
  YAHOO_SYMBOL,
  barTime,
  cftcHistoryView,
  intradayWindow,
  ohlcvPoints,
  windowBounds,
} from '../../../utils/commodityBadges';
import CommodityDetail from './CommodityDetail';
import GasStorageSection from '../../macro/GasStorageSection';
import PetroleumSection from '../../macro/PetroleumSection';

// Cotées : Jour → Un an sur Yahoo ; 5 ans, 10 ans et Max sur la moyenne
// mensuelle de la Banque mondiale (une autre série, étiquetée).
const RANGES = [
  { key: 'day', label: 'Jour' },
  { key: 'week', label: 'Semaine' },
  { key: 'month', label: 'Mois' },
  { key: 'year', label: 'Un an' },
  { key: 'ps60', label: '5 ans (mensuel)', months: 60 },
  { key: 'ps120', label: '10 ans (mensuel)', months: 120 },
  { key: 'max', label: 'Max (mensuel, 1960 →)', months: 1200 },
];

// Banque mondiale seule : la série est mensuelle, les zooms aussi.
const PINK_RANGES = [
  { key: 'ps12', label: '1 an', months: 12 },
  { key: 'ps60', label: '5 ans', months: 60 },
  { key: 'ps120', label: '10 ans', months: 120 },
  { key: 'max', label: 'Max (1960 →)', months: 1200 },
];

/** Stocks hebdomadaires de l'EIA rattachés à une série du Pink Sheet seule (pétrole brut). */
const PINK_STOCKS = { crude_oil_average: 'petroleum', crude_oil_dubai: 'petroleum' };

const YAHOO_BASIS =
  'Contrat à terme le plus proche (série continue Yahoo), changements d’échéance sans raccord : ni le prix comptant, ni le contrat coté de la carte.';
const PINK_BASIS =
  'Moyenne MENSUELLE publiée par la Banque mondiale (Pink Sheet), un point par mois : une autre série, jamais raccordée à la courbe Yahoo. Une moyenne lisse les variations.';

function Note({ children }) {
  const C = useMarketColors();
  return (
    <p className="text-[11px]" style={{ color: C.textSecondary }}>
      {children}
    </p>
  );
}

function PriceCurve({ points, xKey, formatX, formatLabel, label }) {
  const C = useMarketColors();
  const tick = { fill: C.textTertiary, fontSize: 10 };
  return (
    <div className="h-[340px]" role="img" aria-label={label}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={points} margin={{ top: 6, right: 12, bottom: 0, left: 4 }}>
          <CartesianGrid stroke={C.cardBorder} strokeDasharray="2 4" vertical={false} />
          <XAxis dataKey={xKey} tick={tick} tickLine={false} axisLine={{ stroke: C.cardBorder }} tickFormatter={formatX} minTickGap={56} />
          <YAxis domain={['auto', 'auto']} tick={tick} tickLine={false} axisLine={false} width={64} tickFormatter={(v) => formatNumber(v, v < 100 ? 2 : 0)} />
          <Tooltip
            formatter={(v) => [formatNumber(v, 2), label]}
            labelFormatter={formatLabel}
            contentStyle={{ backgroundColor: C.cardBg, border: `0.5px solid ${C.cardBorder}`, fontSize: 11 }}
          />
          <Line dataKey="value" stroke={C.textSecondary} strokeWidth={1.5} dot={false} isAnimationActive={false} connectNulls={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

function YahooRange({ symbol, range }) {
  const intraday = range !== 'year';
  const query = useTickerOHLCVIntraday(symbol, intraday ? '1hour' : '1day', intraday ? '1mo' : '1y');
  const points = useMemo(() => {
    const all = ohlcvPoints(query.data);
    return intraday ? intradayWindow(all, range) : all;
  }, [query.data, intraday, range]);

  if (query.isLoading) return <LoadingSkeleton className="h-[340px]" />;
  if (query.isError) return <Note>La série de cours n’a pas pu être chargée. Réessayez dans un instant.</Note>;
  if (!points.length) {
    return (
      <Note>
        Indisponible : la source de cours n’a servi aucune barre {intraday ? 'horaire' : 'quotidienne'} pour ce contrat
        {query.data?.source === 'none' ? ' (aucune source n’a répondu)' : ''}.
      </Note>
    );
  }
  const b = windowBounds(points);
  const partial = intraday ? query.data?.partial_candles?.last : null;
  return (
    <div className="space-y-2">
      <Note>
        {intraday ? 'Barres d’une heure' : 'Clôtures quotidiennes'} du {b.from} au {b.to} ({b.count.toLocaleString('fr-FR')}{' '}
        points) : <span className="font-mono font-tabular">{formatNumber(b.fromValue, 2)}</span> →{' '}
        <span className="font-mono font-tabular">{formatNumber(b.toValue, 2)}</span>
        {partial ? ' · dernière barre encore en cours' : ''}. Heures de la place, lues sur la ligne servie.
      </Note>
      <PriceCurve
        points={points}
        xKey="t"
        label={intraday ? 'Cours horaire' : 'Clôture'}
        formatX={(t) => (intraday ? barTime(t) : (dayDisplay(t)?.slice(0, 5) ?? ''))}
        formatLabel={(t) => (intraday ? barTime(t) : (dayDisplay(t) ?? ''))}
      />
      <Note>{YAHOO_BASIS}</Note>
    </div>
  );
}

function PinkRange({ pinkKey, months = 1200 }) {
  const C = useMarketColors();
  const query = usePinkSheetSeries(pinkKey, months);
  const view = useMemo(() => (query.data ? seriesView(query.data, pinkKey) : null), [query.data, pinkKey]);
  if (query.isLoading) return <LoadingSkeleton className="h-[340px]" />;
  if (query.isError) return <Note>La série de la Banque mondiale n’a pas pu être chargée.</Note>;
  if (view?.state === 'unavailable') {
    return <Note>{view.unavailableReasonLabel ?? `Indisponible (raison servie : ${view.unavailableReason ?? '—'}).`}</Note>;
  }
  if (view?.state !== 'ready') return <Note>Série mensuelle indisponible : la forme servie n’est pas celle attendue.</Note>;
  return (
    <div className="space-y-2">
      <Note>
        {view.label} · {view.unit} · de {view.firstMonth ?? '—'} à {view.latestMonth ?? '—'} · dernier mois{' '}
        <span className="font-mono font-tabular">{view.latestText}</span>
        {view.updatedText ? ` · classeur ${view.updatedText}` : ''}
        {view.missingMonths > 0 ? ` · ${view.missingMonths} mois sans valeur (courbe coupée)` : ''}.
      </Note>
      <PriceCurve points={view.points} xKey="month" label={`Moyenne du mois (${view.unit})`} formatX={(m) => m} formatLabel={(m) => m} />
      <Note>{PINK_BASIS}</Note>
      <div className="overflow-x-auto">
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
                <td className="py-1 pr-3" style={{ color: C.textSecondary }}>{r.month}</td>
                <td className="py-1 text-right font-mono font-tabular" style={{ color: C.textPrimary }}>{r.text}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Note>Source : Banque mondiale, Pink Sheet{view.updatedText ? ` · classeur du ${view.updatedText}` : ''}.</Note>
    </div>
  );
}

function RangePicker({ ranges, range, onRange }) {
  return (
    <div className="flex flex-wrap gap-1" role="group" aria-label="Période de la courbe">
      {ranges.map((r) => (
        <button
          key={r.key}
          type="button"
          aria-pressed={range === r.key}
          onClick={() => onRange(r.key)}
          className={`px-3 py-1 text-xs rounded-card border ${
            range === r.key ? 'border-text-secondary text-text-primary bg-bg-card' : 'border-border text-text-secondary'
          }`}
        >
          {r.label}
        </button>
      ))}
    </div>
  );
}

function PinkCurveTab({ pinkKey }) {
  const [range, setRange] = useState('max');
  const months = PINK_RANGES.find((r) => r.key === range)?.months ?? 1200;
  return (
    <div className="space-y-3">
      <RangePicker ranges={PINK_RANGES} range={range} onRange={setRange} />
      <Note>Série mensuelle : ni jour ni semaine (la Banque mondiale publie une moyenne par mois).</Note>
      <PinkRange pinkKey={pinkKey} months={months} />
    </div>
  );
}

function CurveTab({ commodityKey }) {
  const [range, setRange] = useState('month');
  const monthly = RANGES.find((r) => r.key === range)?.months ?? null;
  return (
    <div className="space-y-3">
      <RangePicker ranges={RANGES} range={range} onRange={setRange} />
      {monthly ? (
        <PinkRange pinkKey={PINK_KEY[commodityKey]} months={monthly} />
      ) : (
        <YahooRange symbol={YAHOO_SYMBOL[commodityKey]} range={range} />
      )}
    </div>
  );
}

function PositioningTab({ commodityKey }) {
  const contract = CFTC_CONTRACT[commodityKey] ?? null;
  if (!contract) return <Note>Positionnement indisponible. {CFTC_ABSENT[commodityKey] ?? ''}</Note>;
  const separate = CFTC_SEPARATE[commodityKey] ?? [];
  return (
    <div className="space-y-6">
      <PositioningPane contract={contract} />
      {separate.length > 0 && (
        <Note>
          Contrats voisins, lus à part et jamais additionnés au précédent (autre contrat, autre population de
          positions) :
        </Note>
      )}
      {separate.map((c) => (
        <PositioningPane key={c} contract={c} />
      ))}
    </div>
  );
}

// Exporté pour F207 : les treize contrats sans carte le montrent sous leur fiche.
export function PositioningPane({ contract }) {
  const C = useMarketColors();
  const query = useCftcHistory(contract);
  const view = useMemo(() => (query.data ? cftcHistoryView(query.data) : null), [query.data]);
  if (query.isLoading) return <LoadingSkeleton className="h-[340px]" />;
  if (query.isError) return <Note>Le positionnement n’a pas pu être chargé. Réessayez dans un instant.</Note>;
  if (view?.state === 'unavailable') return <Note>{view.reasonLabel ?? 'Positionnement indisponible.'}</Note>;
  if (view?.state !== 'ready') return <Note>Réponse illisible : la forme servie n’est pas celle attendue.</Note>;
  return (
    <div className="space-y-2">
      <p className="text-xs" style={{ color: C.textPrimary }}>{view.label}</p>
      <Note>
        CFTC, rapport « Commitments of Traders » désagrégé, contrats à terme seuls · {view.marketName ?? view.label}
        {view.units ? ` · ${view.units.toLowerCase()}` : ''} · population : {view.category ?? '—'}.
      </Note>
      <Note>
        Rapports du {view.firstReport ?? '—'} au {view.lastReport ?? '—'} (positions du mardi, publiées le vendredi)
        {view.ageDays != null ? ` · dernier rapport vieux de ${view.ageDays} jours` : ''}
        {view.datasetModified ? ` · jeu mis à jour le ${view.datasetModified}` : ''}. Une mesure déclarée, pas un avis : ni objectif
        de cours ni recommandation.
      </Note>
      <div className="overflow-x-auto">
        <table className="w-full text-[11px]">
          <thead>
            <tr style={{ color: C.textTertiary }}>
              <th className="text-left font-normal py-1 pr-3">Date</th>
              <th className="text-right font-normal py-1 pr-3">Long</th>
              <th className="text-right font-normal py-1 pr-3">Short</th>
              <th className="text-right font-normal py-1 pr-3">Net</th>
              <th className="text-right font-normal py-1 pr-3">Variation 1 sem.</th>
              <th className="text-right font-normal py-1 pr-3">Intérêt ouvert</th>
              <th className="text-right font-normal py-1">Net / intérêt ouvert</th>
            </tr>
          </thead>
          <tbody className="font-mono font-tabular">
            {view.rows.map((r) => (
              <tr key={r.date} style={{ borderTop: `0.5px solid ${C.cardBorder}` }}>
                <td className="py-1 pr-3" style={{ color: C.textPrimary }}>{r.date}</td>
                <td className="py-1 pr-3 text-right" style={{ color: C.textSecondary }}>{r.long}</td>
                <td className="py-1 pr-3 text-right" style={{ color: C.textSecondary }}>{r.short}</td>
                <td className="py-1 pr-3 text-right" style={{ color: C.textPrimary }}>{r.net}</td>
                <td className="py-1 pr-3 text-right" style={{ color: C.textSecondary }} title={r.changeReason ?? undefined}>
                  {r.change}
                </td>
                <td className="py-1 pr-3 text-right" style={{ color: C.textSecondary }}>{r.openInterest}</td>
                <td className="py-1 text-right" style={{ color: C.textSecondary }}>{r.pctOi}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function StocksTab({ kind }) {
  return kind === 'gas' ? (
    <GasStorageSection id="badge-stocks-gaz" title="Stocks de gaz naturel (EIA)" visible />
  ) : (
    <PetroleumSection id="badge-stocks-petrole" title="Stocks de pétrole (EIA)" visible />
  );
}

/**
 * Les sous-onglets de la vue agrandie d'une matière première. Chaque onglet
 * ne lit sa route qu'une fois ouvert (ExpandedModal ne monte que l'onglet
 * choisi). Aucun verdict, aucun objectif de cours : aucune source gratuite
 * structurée n'en publie pour une matière première.
 */
export function commodityTabs(commodityKey, label) {
  const tabs = [
    { key: 'courbe', label: 'Courbe', render: () => <CurveTab commodityKey={commodityKey} /> },
    { key: 'positionnement', label: 'Positionnement (CFTC)', render: () => <PositioningTab commodityKey={commodityKey} /> },
  ];
  if (STOCKS[commodityKey]) {
    tabs.push({ key: 'stocks', label: 'Stocks (EIA)', render: () => <StocksTab kind={STOCKS[commodityKey]} /> });
  }
  tabs.push({
    key: 'fiche',
    label: 'Fiche détaillée',
    render: ({ close }) => <CommodityDetail code={commodityKey} label={label} onClose={close} />,
  });
  return tabs;
}

/**
 * Sous-onglets d'une série du Pink Sheet sans contrat coté : la courbe
 * mensuelle (1 an, 5 ans, 10 ans, depuis 1960), et les stocks de l'EIA pour le
 * pétrole brut. Pas d'onglet de positionnement : aucun contrat CFTC n'est lu
 * pour ces séries ; pas de fiche : elle lit un contrat coté.
 */
export function pinkTabs(pinkKey) {
  const tabs = [{ key: 'courbe', label: 'Courbe (mensuelle)', render: () => <PinkCurveTab pinkKey={pinkKey} /> }];
  if (PINK_STOCKS[pinkKey]) {
    tabs.push({ key: 'stocks', label: 'Stocks (EIA)', render: () => <StocksTab kind={PINK_STOCKS[pinkKey]} /> });
  }
  return tabs;
}
