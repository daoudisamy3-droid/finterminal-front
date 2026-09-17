import { useParams } from 'react-router-dom';
import { useTickerProfile } from '../../hooks/useTickerProfile';
import { useTickerFundamentals } from '../../hooks/useTickerFundamentals';
import { useTickerFundamentalsLong } from '../../hooks/useTickerFundamentalsLong';
import { LoadingSkeleton, DataUnavailable } from '../../components/ui';
import FundamentalsTable from '../../components/fundamentals/FundamentalsTable';
import RevenueMarginsChart from '../../components/fundamentals/RevenueMarginsChart';
import DebtEquityChart from '../../components/fundamentals/DebtEquityChart';
import CashFlowChart from '../../components/fundamentals/CashFlowChart';
import LongHistoryChart from '../../components/fundamentals/LongHistoryChart';
import LongHistoryTable from '../../components/fundamentals/LongHistoryTable';

export default function FundamentalsTab() {
  const { symbol } = useParams();
  const upperSymbol = (symbol || '').toUpperCase();
  const { data: profile } = useTickerProfile(upperSymbol);
  // DEVISE DE PUBLICATION, PAS DE COTATION. Cet onglet n'affiche que des
  // comptes publiés. Sur RIO.L, la devise de cotation est `GBp` et les
  // comptes sont en `USD` : étiqueter un chiffre publié en dollars avec la
  // devise de cotation serait faux d'une devise ET d'un facteur cent.
  const currency = profile?.financialCurrency ?? profile?.currency ?? null;
  const {
    data: fundamentals,
    isLoading,
    isError,
  } = useTickerFundamentals(upperSymbol);
  const longResult = useTickerFundamentalsLong(upperSymbol);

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

      <LongHistorySection result={longResult} currency={currency} />
    </div>
  );
}

function LongHistorySection({ result, currency }) {
  const { data, isLoading, isError } = result;

  if (isLoading) {
    return <LoadingSkeleton className="h-64" />;
  }
  // Hors couverture SEC — non-US, ou ADR déposant en IFRS : on relaie le
  // message du back, qui dit précisément lequel des deux.
  if (data?.unavailable) {
    return <DataUnavailable reason={data.detail} />;
  }
  if (isError || !data || data.years.length === 0) {
    return <DataUnavailable reason="Historique long SEC indisponible pour ce ticker" />;
  }

  return (
    <section className="space-y-4">
      <LongHistoryChart data={data} currency={currency} />
      <LongHistoryTable data={data} currency={currency} />
    </section>
  );
}
