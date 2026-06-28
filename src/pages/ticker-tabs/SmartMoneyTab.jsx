import { useParams } from 'react-router-dom';
import { useTickerProfile } from '../../hooks/useTickerProfile';
import { useTickerInsiders } from '../../hooks/useTickerInsiders';
import { useTickerHolders } from '../../hooks/useTickerHolders';
import { LoadingSkeleton, DataUnavailable } from '../../components/ui';
import InsiderStatsCard from '../../components/smart-money/InsiderStatsCard';
import InsiderTransactionsTable from '../../components/smart-money/InsiderTransactionsTable';
import HoldersMajorStats from '../../components/smart-money/HoldersMajorStats';
import HoldersTable from '../../components/smart-money/HoldersTable';

function InsidersPane({ result, currency }) {
  const { isLoading, isError, data } = result;

  if (isLoading) {
    return <LoadingSkeleton className="h-96" />;
  }
  if (isError) {
    return <DataUnavailable reason="Erreur de chargement" />;
  }

  const source = data?.source;
  const signal = data?.signal;
  const transactions = data?.transactions ?? [];

  if (source !== 'edgar' || !signal) {
    return (
      <DataUnavailable reason="Signal insider indisponible pour ce ticker" />
    );
  }

  return (
    <>
      <InsiderStatsCard signal={signal} currency={currency} />
      <InsiderTransactionsTable transactions={transactions} currency={currency} />
    </>
  );
}

export default function SmartMoneyTab() {
  const { symbol } = useParams();
  const upperSymbol = (symbol || '').toUpperCase();
  const { data: profile } = useTickerProfile(upperSymbol);
  const currency = profile?.currency || 'USD';

  const insidersResult = useTickerInsiders(upperSymbol);
  const {
    data: holders,
    isLoading: holdersLoading,
    isError: holdersError,
  } = useTickerHolders(upperSymbol);

  return (
    <div className="p-6 grid grid-cols-2 gap-4">
      <div className="space-y-4">
        <InsidersPane result={insidersResult} currency={currency} />
      </div>

      <div className="space-y-4">
        {holdersLoading ? (
          <LoadingSkeleton className="h-96" />
        ) : holdersError || !holders ? (
          <DataUnavailable reason="Holders institutionnels indisponibles" />
        ) : (
          <>
            <HoldersMajorStats major={holders.major} />
            <HoldersTable
              institutional={holders.institutional}
              mutualfund={holders.mutualfund}
              currency={currency}
            />
          </>
        )}
      </div>
    </div>
  );
}
