import { useParams } from 'react-router-dom';
import { TrendingUp, Award, Shield, Coins } from 'lucide-react';
import { useTickerProfile } from '../../hooks/useTickerProfile';
import { useTickerRatios } from '../../hooks/useTickerRatios';
import { useTickerQuote } from '../../hooks/useTickerQuote';
import { useTickerDividendStats } from '../../hooks/useTickerDividendStats';
import { LoadingSkeleton, DataUnavailable } from '../../components/ui';
import ValuationCard from '../../components/valuation/ValuationCard';
import { formatNumber, formatPercent, formatCurrency } from '../../utils/format';
import { formatDateShort } from '../../utils/date';

const num = (v, decimals = 1) =>
  v !== null && v !== undefined && !isNaN(v) ? formatNumber(v, decimals) : '—';

const pct = (v, opts = {}) =>
  v !== null && v !== undefined && !isNaN(v)
    ? formatPercent(v, {
        alreadyPercent: false,
        withSign: false,
        decimals: 1,
        ...opts,
      })
    : '—';

export default function ValuationTab() {
  const { symbol } = useParams();
  const upperSymbol = (symbol || '').toUpperCase();
  const { data: profile } = useTickerProfile(upperSymbol);
  // Devise de COTATION : ces écrans portent des prix. Plus de dollar par
  // défaut — une devise absente rend un montant nu, pas un montant en $.
  const currency = profile?.currency ?? null;

  const {
    data: ratios,
    isLoading: ratiosLoading,
    isError: ratiosError,
  } = useTickerRatios(upperSymbol);
  const { data: quote } = useTickerQuote(upperSymbol);
  const { data: divStats } = useTickerDividendStats(upperSymbol);

  if (ratiosLoading) {
    return (
      <div className="p-6 grid grid-cols-2 gap-4">
        <LoadingSkeleton className="h-72" />
        <LoadingSkeleton className="h-72" />
        <LoadingSkeleton className="h-72" />
        <LoadingSkeleton className="h-72" />
      </div>
    );
  }

  if (ratiosError || !ratios) {
    return (
      <div className="p-6">
        <DataUnavailable reason="Aucun ratio disponible" />
      </div>
    );
  }

  // CARTE 1 — Valorisation
  const valuationMetrics = [
    { label: 'P/E TTM', value: num(ratios.peTtm) },
    { label: 'P/E Forward', value: num(ratios.peForward) },
    { label: 'P/B', value: num(ratios.pb) },
    { label: 'P/S', value: num(ratios.ps) },
    {
      label: 'PEG',
      value: num(ratios.peg, 2),
      color:
        ratios.peg !== null && !isNaN(ratios.peg)
          ? ratios.peg < 1
            ? 'text-semantic-positive'
            : ratios.peg > 2
            ? 'text-semantic-negative'
            : undefined
          : undefined,
    },
    { label: 'EV/EBITDA', value: num(ratios.evEbitda) },
    { label: 'EV/Revenue', value: num(ratios.evRevenue) },
    { label: 'Beta (5A)', value: num(quote?.beta || ratios.beta, 2) },
  ];

  // CARTE 2 — Rentabilité
  const profitabilityMetrics = [
    {
      label: 'ROE',
      value: pct(ratios.roe),
      color:
        ratios.roe !== null && !isNaN(ratios.roe)
          ? ratios.roe > 0.15
            ? 'text-semantic-positive'
            : ratios.roe < 0
            ? 'text-semantic-negative'
            : undefined
          : undefined,
    },
    { label: 'ROA', value: pct(ratios.roa) },
    { label: 'ROIC', value: pct(ratios.roic) },
    { label: 'Marge brute', value: pct(ratios.grossMargin) },
    { label: 'Marge opérationnelle', value: pct(ratios.operatingMargin) },
    {
      label: 'Marge nette',
      value: pct(ratios.netMargin),
      color:
        ratios.netMargin !== null && !isNaN(ratios.netMargin)
          ? ratios.netMargin > 0.1
            ? 'text-semantic-positive'
            : ratios.netMargin < 0
            ? 'text-semantic-negative'
            : undefined
          : undefined,
    },
  ];

  // CARTE 3 — Solidité
  const normalizeDebtEquity = (v) => {
    if (v === null || v === undefined || isNaN(v)) return null;
    return v > 5 ? v / 100 : v;
  };
  const debtEquityNorm = normalizeDebtEquity(ratios.debtEquity);

  const solidityMetrics = [
    {
      label: 'Debt/Equity',
      value: num(debtEquityNorm, 2),
      color:
        debtEquityNorm !== null
          ? debtEquityNorm < 0.5
            ? 'text-semantic-positive'
            : debtEquityNorm > 2
            ? 'text-semantic-negative'
            : undefined
          : undefined,
    },
    {
      label: 'Current Ratio',
      value: num(ratios.currentRatio, 2),
      color:
        ratios.currentRatio !== null && !isNaN(ratios.currentRatio)
          ? ratios.currentRatio > 1.5
            ? 'text-semantic-positive'
            : ratios.currentRatio < 1
            ? 'text-semantic-negative'
            : undefined
          : undefined,
    },
    { label: 'Quick Ratio', value: num(ratios.quickRatio, 2) },
    {
      label: 'Dette / EBITDA',
      value: num(ratios.debtEbitda, 2),
      color:
        ratios.debtEbitda !== null && !isNaN(ratios.debtEbitda)
          ? ratios.debtEbitda < 2
            ? 'text-semantic-positive'
            : ratios.debtEbitda > 4
            ? 'text-semantic-negative'
            : undefined
          : undefined,
    },
    { label: 'Couverture intérêts', value: num(ratios.interestCoverage, 1) },
  ];

  // CARTE 4 — Dividendes
  const dividendMetrics = [
    {
      label: 'Rendement',
      value:
        ratios.dividendYield !== null &&
        ratios.dividendYield !== undefined &&
        !isNaN(ratios.dividendYield)
          ? formatPercent(ratios.dividendYield, {
              alreadyPercent: true,
              withSign: false,
              decimals: 2,
            })
          : '—',
      color:
        ratios.dividendYield !== null &&
        ratios.dividendYield !== undefined &&
        !isNaN(ratios.dividendYield)
          ? ratios.dividendYield > 3
            ? 'text-semantic-positive'
            : undefined
          : undefined,
    },
    { label: 'Payout Ratio', value: pct(ratios.payoutRatio) },
    {
      label: 'Croissance 5A',
      value:
        divStats?.growthRate5Y !== null &&
        divStats?.growthRate5Y !== undefined
          ? formatPercent(divStats.growthRate5Y, {
              alreadyPercent: false,
              withSign: true,
              decimals: 1,
            }) + '/an'
          : '—',
      color:
        divStats?.growthRate5Y !== null &&
        divStats?.growthRate5Y !== undefined
          ? divStats.growthRate5Y > 0.05
            ? 'text-semantic-positive'
            : divStats.growthRate5Y < 0
            ? 'text-semantic-negative'
            : undefined
          : undefined,
    },
    {
      label: 'Années consécutives',
      value: divStats?.yearsConsecutive
        ? `${divStats.yearsConsecutive} ans`
        : '—',
    },
    {
      label: 'Dernier dividende',
      value: divStats?.lastAmount
        ? formatCurrency(divStats.lastAmount, currency)
        : '—',
    },
    {
      label: 'Date ex-div',
      value: divStats?.lastExDate ? formatDateShort(divStats.lastExDate) : '—',
    },
  ];

  return (
    <div className="p-6 grid grid-cols-2 gap-4">
      <ValuationCard
        title="Valorisation"
        icon={TrendingUp}
        metrics={valuationMetrics}
      />
      <ValuationCard
        title="Rentabilité"
        icon={Award}
        metrics={profitabilityMetrics}
      />
      <ValuationCard
        title="Solidité financière"
        icon={Shield}
        metrics={solidityMetrics}
      />
      <ValuationCard
        title="Dividendes"
        icon={Coins}
        metrics={dividendMetrics}
      />
    </div>
  );
}
