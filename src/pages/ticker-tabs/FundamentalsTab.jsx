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
import ProvenanceBanner from '../../components/coverage/ProvenanceBanner';
import CoverageRefusal from '../../components/coverage/CoverageRefusal';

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
  // Hors couverture — et le refus dit SA raison, qui n'est plus la même selon
  // la famille depuis que le back a ouvert celle-ci hors US.
  if (data?.unavailable) {
    return <CoverageRefusal view={data.refusal} title="Historique long" />;
  }
  if (isError || !data || data.years.length === 0) {
    return <DataUnavailable reason="Historique long indisponible pour ce ticker" />;
  }

  // LA DEVISE VIENT DU PAYLOAD QUAND IL LA PORTE. `/fundamentals/long` sert sa
  // devise de publication ; la déduire du profil marchait, mais faisait
  // dépendre l'étiquette d'un chiffre publié d'une AUTRE réponse.
  const amountCurrency = data.currency ?? currency;

  return (
    <section className="space-y-4">
      <ProvenanceBanner
        provenance={data.provenance}
        depth={data.depth}
        currencyBasis={data.currencyBasis}
      />
      <LongHistoryChart data={data} currency={amountCurrency} />
      <LongHistoryTable data={data} currency={amountCurrency} />
    </section>
  );
}
