import { useParams } from 'react-router-dom';
import { useTickerProfile } from '../../hooks/useTickerProfile';
import { useTickerFundamentals } from '../../hooks/useTickerFundamentals';
import { LoadingSkeleton, DataUnavailable } from '../../components/ui';
import FundamentalsTable from '../../components/fundamentals/FundamentalsTable';
import RevenueMarginsChart from '../../components/fundamentals/RevenueMarginsChart';
import DebtEquityChart from '../../components/fundamentals/DebtEquityChart';
import CashFlowChart from '../../components/fundamentals/CashFlowChart';

export default function FundamentalsTab() {
  const { symbol } = useParams();
  const upperSymbol = (symbol || '').toUpperCase();
  const { data: profile } = useTickerProfile(upperSymbol);
  const currency = profile?.currency || 'USD';
  const {
    data: fundamentals,
    isLoading,
    isError,
  } = useTickerFundamentals(upperSymbol);

  if (isLoading) {
    return (
      <div className="p-6 space-y-4">
        <LoadingSkeleton className="h-[320px]" />
        <LoadingSkeleton className="h-64" />
      </div>
    );
  }

  if (isError || !fundamentals) {
    return (
      <div className="p-6">
        <DataUnavailable reason="Aucune donnée fondamentale disponible pour ce ticker" />
      </div>
    );
  }

  const { years, income, balance, cashflow } = fundamentals;

  return (
    <div className="p-6 space-y-6">
      <section className="space-y-4">
        <RevenueMarginsChart incomeRows={income} years={years} currency={currency} />
        <FundamentalsTable
          title="Compte de résultat"
          rows={income}
          years={years}
          currency={currency}
        />
      </section>

      <section className="space-y-4">
        <DebtEquityChart balanceRows={balance} years={years} currency={currency} />
        <FundamentalsTable
          title="Bilan"
          rows={balance}
          years={years}
          currency={currency}
        />
      </section>

      <section className="space-y-4">
        <CashFlowChart cashflowRows={cashflow} years={years} currency={currency} />
        <FundamentalsTable
          title="Flux de trésorerie"
          rows={cashflow}
          years={years}
          currency={currency}
        />
      </section>
    </div>
  );
}
