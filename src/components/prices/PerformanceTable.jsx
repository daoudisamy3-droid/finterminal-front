import { useTickerOHLCV, useTickerOHLCVEnvelope } from '../../hooks/useTickerOHLCV';
import { LoadingSkeleton, DataUnavailable } from '../ui';
import DataTable from '../table/DataTable';
import FxClosesNote from './FxClosesNote';
import {
  calculatePeriodPerformance,
  closedRows,
  historyCoversWindow,
} from '../../utils/technicalIndicators';
import { formatCurrency, formatSignedCurrency, formatPercent } from '../../utils/format';
import { formatDateShort } from '../../utils/date';
import { truncatedDetail } from '../../utils/truncatedHistory';

// Les deux règles du back qui corrigent la clôture des dividendes (`1day`).
const ADJUSTED_RULES = new Set(['source_adj_close', 'rebuilt_from_close_and_dividends']);

const PERIODS = [
  { label: '1 jour', days: 1 },
  { label: '1 semaine', days: 7 },
  { label: '1 mois', days: 30 },
  { label: '3 mois', days: 90 },
  { label: '6 mois', days: 180 },
  { label: '1 an', days: 365 },
  { label: '3 ans', days: 365 * 3 },
  { label: '5 ans', days: 365 * 5 },
];

export default function PerformanceTable({ symbol, currency = null }) {
  const { data: ohlcv, isLoading, isError, error } = useTickerOHLCV(symbol);
  // Même requête : `partial_candles` dit si la dernière ligne est la séance en cours.
  const { data: envelope } = useTickerOHLCVEnvelope(symbol);

  if (isLoading) {
    return (
      <div className="bg-bg-card border border-border rounded-card p-4">
        <LoadingSkeleton className="h-48" />
      </div>
    );
  }

  if (isError || !ohlcv || ohlcv.length === 0) {
    return (
      <div className="bg-bg-card border border-border rounded-card p-4">
        <DataUnavailable reason={truncatedDetail(error) ?? 'Performance non calculable'} />
      </div>
    );
  }

  // Dernière ligne servie sans cours : les prix de fin datent d'avant, et
  // l'écran le dit. La date est celle de la place (début de la chaîne servie),
  // pas celle du fuseau du navigateur.
  const lastClosed = closedRows(ohlcv).at(-1);
  const lastServed = ohlcv[ohlcv.length - 1];
  const day = (row) => formatDateShort(String(row.date).slice(0, 10));
  const running = envelope?.partial_candles?.last?.date;
  // Les deux dates de « 1 jour » : un week-end ou une séance sans cours
  // l'allonge, et en séance son prix de fin n'est pas encore une clôture.
  const oneDayDates = (perf) =>
    `${day({ date: perf.startDate })} → ${day({ date: perf.endDate })}` +
    (running && String(running).slice(0, 10) === String(perf.endDate).slice(0, 10)
      ? ' (séance en cours)'
      : '');

  // Une fenêtre plus longue que l'historique servi n'a pas de performance : elle
  // partait de la première séance (l'introduction en bourse) sous le nom « 3 ans ».
  const firstClosed = closedRows(ohlcv)[0];
  const rows = PERIODS.map((period) => {
    const perf = calculatePeriodPerformance(ohlcv, period.days);
    const shortHistory =
      period.days !== 1 && firstClosed && !historyCoversWindow(ohlcv, period.days);
    return {
      id: period.label,
      period: period.label,
      dates:
        period.days === 1 && perf
          ? oneDayDates(perf)
          : shortHistory
            ? `historique servi depuis le ${day(firstClosed)}`
            : null,
      priceStart: perf?.priceStart,
      priceEnd: perf?.priceEnd,
      change: perf?.change,
      changePercent: perf?.changePercent,
    };
  });

  // Les clôtures quotidiennes servies sont CORRIGÉES des dividendes et des
  // divisions (`adjustment_rule`, back) : le début d'une fenêtre n'est pas le
  // cours coté ce jour-là, et la variation compte les dividendes versés depuis
  // (RIO : 2,54 $ et 2,11 $ en 2026). Une règle absente ou inconnue n'affirme rien.
  const adjusted = ADJUSTED_RULES.has(envelope?.adjustment_rule?.default);

  const columns = [
    {
      key: 'period',
      label: 'Période',
      align: 'left',
      render: (row) => (
        <>
          {row.period}
          {row.dates && <div className="text-xxs text-text-tertiary">{row.dates}</div>}
        </>
      ),
    },
    {
      key: 'priceStart',
      label: adjusted ? 'Cours corrigé début' : 'Prix début',
      align: 'right',
      render: (row) => formatCurrency(row.priceStart, currency),
    },
    {
      key: 'priceEnd',
      label: adjusted ? 'Cours corrigé fin' : 'Prix fin',
      align: 'right',
      render: (row) => formatCurrency(row.priceEnd, currency),
    },
    {
      key: 'change',
      label: 'Variation',
      align: 'right',
      render: (row) => {
        if (row.change === null || row.change === undefined) return '—';
        const color =
          row.change >= 0 ? 'text-semantic-positive' : 'text-semantic-negative';
        return (
          <span className={color}>{formatSignedCurrency(row.change, currency)}</span>
        );
      },
    },
    {
      key: 'changePercent',
      label: '%',
      align: 'right',
      render: (row) => {
        if (row.changePercent === null || row.changePercent === undefined)
          return '—';
        const color =
          row.changePercent >= 0
            ? 'text-semantic-positive'
            : 'text-semantic-negative';
        return (
          <span className={color}>
            {formatPercent(row.changePercent, {
              alreadyPercent: false,
              withSign: true,
            })}
          </span>
        );
      },
    },
  ];

  return (
    <div className="bg-bg-card border border-border rounded-card p-4">
      <div className="text-xxs uppercase tracking-wider text-text-tertiary mb-3">
        Performance par période
      </div>
      {adjusted && (
        <p className="text-xs text-text-secondary mb-2">
          Cours corrigés des dividendes et des divisions, tels que la source les sert : le cours de
          début n’est pas celui coté ce jour-là, et la variation compte les dividendes versés depuis.
        </p>
      )}
      {lastClosed && lastClosed !== lastServed && (
        <p className="text-xs text-text-secondary mb-2">
          {`Dernière clôture servie : ${day(lastClosed)}. La ligne du ${day(lastServed)} n’a pas de cours.`}
        </p>
      )}
      <DataTable columns={columns} rows={rows} />
      <FxClosesNote symbol={symbol} className="mt-2" />
    </div>
  );
}
