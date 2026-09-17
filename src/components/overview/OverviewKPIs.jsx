import { useMemo } from 'react';
import { useTickerQuote } from '../../hooks/useTickerQuote';
import { useTickerRatios } from '../../hooks/useTickerRatios';
import { useTickerFundamentals } from '../../hooks/useTickerFundamentals';
import { KPICard, LoadingSkeleton } from '../ui';
import { formatLargeNumber, formatNumber, formatPercent, aggregateSymbol as symbolFor } from '../../utils/format';

export default function OverviewKPIs({ symbol, currency = null }) {
  const { data: quote, isLoading: quoteLoading } = useTickerQuote(symbol);
  const { data: ratios, isLoading: ratiosLoading } = useTickerRatios(symbol);
  const { data: fundamentals, isLoading: fundLoading } =
    useTickerFundamentals(symbol);

  const isLoading = quoteLoading || ratiosLoading || fundLoading;

  const revenueGrowth = useMemo(() => {
    if (!fundamentals || !fundamentals.income || fundamentals.income.length === 0) return null;
    const revenueRow = fundamentals.income.find((r) => r.label === "Chiffre d'affaires");
    if (!revenueRow || !fundamentals.years || fundamentals.years.length < 2) return null;
    const recentYear = fundamentals.years[0];
    const previousYear = fundamentals.years[1];
    const recent = revenueRow.values[recentYear];
    const previous = revenueRow.values[previousYear];
    if (!recent || !previous || previous === 0) return null;
    return (recent - previous) / previous;
  }, [fundamentals]);

  // La capitalisation est le seul montant de ce bloc, et son unité n'est pas
  // celle du prix sur une cotation en sous-unité (mesuré sur RIO.L).
  const currencySymbol = symbolFor(currency);

  const growthColor =
    revenueGrowth !== null && revenueGrowth < 0
      ? 'text-semantic-negative'
      : revenueGrowth !== null && revenueGrowth > 0
      ? 'text-semantic-positive'
      : undefined;

  const kpis = [
    {
      label: 'Market Cap',
      value: formatLargeNumber(quote?.marketCap, currencySymbol),
    },
    {
      label: 'P/E TTM',
      value: ratios?.peTtm ? formatNumber(ratios.peTtm, 1) : '—',
    },
    {
      label: 'P/B',
      value: ratios?.pb ? formatNumber(ratios.pb, 1) : '—',
    },
    {
      label: 'ROE',
      value: ratios?.roe
        ? formatPercent(ratios.roe, { alreadyPercent: false, withSign: false })
        : '—',
    },
    {
      label: 'Marge nette',
      value: ratios?.netMargin
        ? formatPercent(ratios.netMargin, {
            alreadyPercent: false,
            withSign: false,
          })
        : '—',
    },
    {
      label: 'Croiss. CA YoY',
      value:
        revenueGrowth !== null
          ? formatPercent(revenueGrowth, {
              alreadyPercent: false,
              withSign: true,
            })
          : '—',
      valueClassName: growthColor,
    },
  ];

  if (isLoading) {
    return (
      <div className="grid grid-cols-6 gap-4">
        {kpis.map((_, i) => (
          <LoadingSkeleton key={i} className="h-[100px]" />
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-6 gap-4">
      {kpis.map((kpi) => (
        <KPICard
          key={kpi.label}
          label={kpi.label}
          value={kpi.value}
          valueClassName={kpi.valueClassName}
        />
      ))}
    </div>
  );
}
