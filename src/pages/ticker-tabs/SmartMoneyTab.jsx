import { useParams } from 'react-router-dom';
import { useTickerProfile } from '../../hooks/useTickerProfile';
import { useTickerInsiders } from '../../hooks/useTickerInsiders';
import { useTickerHolders } from '../../hooks/useTickerHolders';
import { LoadingSkeleton, DataUnavailable } from '../../components/ui';
import InsiderStatsCard from '../../components/smart-money/InsiderStatsCard';
import InsiderTransactionsTable from '../../components/smart-money/InsiderTransactionsTable';
import HoldersMajorStats from '../../components/smart-money/HoldersMajorStats';
import HoldersTable from '../../components/smart-money/HoldersTable';

export default function SmartMoneyTab() {
  const { symbol } = useParams();
  const upperSymbol = (symbol || '').toUpperCase();
  const { data: profile } = useTickerProfile(upperSymbol);
  const currency = profile?.currency || 'USD';

  const {
    data: insiders,
    isLoading: insidersLoading,
    isError: insidersError,
  } = useTickerInsiders(upperSymbol);
  const {
    data: holders,
    isLoading: holdersLoading,
    isError: holdersError,
  } = useTickerHolders(upperSymbol);

  if (insidersLoading || holdersLoading) {
    return (
      <div className="p-6 grid grid-cols-2 gap-4">
        <LoadingSkeleton className="h-96" />
        <LoadingSkeleton className="h-96" />
      </div>
    );
  }

  return (
    <div className="p-6 grid grid-cols-2 gap-4">
      <div className="space-y-4">
        {insidersError ? (
          <DataUnavailable reason="Transactions insiders indisponibles" />
        ) : !insiders || insiders.length === 0 ? (
          <DataUnavailable reason="Aucune transaction insider rapportée pour ce ticker (typique pour les marchés européens)" />
        ) : (
          <>
            <InsiderStatsCard transactions={insiders} currency={currency} />
            <InsiderTransactionsTable
              transactions={insiders}
              currency={currency}
            />
          </>
        )}
      </div>

      <div className="space-y-4">
        {holdersError || !holders ? (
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
