import { useParams } from 'react-router-dom';
import { useTickerProfile } from '../../hooks/useTickerProfile';
import { useTickerInsiders } from '../../hooks/useTickerInsiders';
import { useTickerHolders } from '../../hooks/useTickerHolders';
import { useTickerOwnershipFilings } from '../../hooks/useTickerOwnershipFilings';
import { LoadingSkeleton, DataUnavailable } from '../../components/ui';
import InsiderStatsCard from '../../components/smart-money/InsiderStatsCard';
import InsiderTransactionsTable from '../../components/smart-money/InsiderTransactionsTable';
import HoldersBreadthCard from '../../components/smart-money/HoldersBreadthCard';
import HoldersAggregateStats from '../../components/smart-money/HoldersAggregateStats';
import HoldersTable from '../../components/smart-money/HoldersTable';
import OwnershipBlocksTable from '../../components/smart-money/OwnershipBlocksTable';
import PlannedSalesTable from '../../components/smart-money/PlannedSalesTable';

function InsidersPane({ result, currency }) {
  const { isLoading, isError, data } = result;

  if (isLoading) {
    return <LoadingSkeleton className="h-96" />;
  }
  // Hors couverture SEC : le back explique pourquoi, on relaie son message
  // plutôt qu'une raison générique.
  if (data?.unavailable) {
    return <DataUnavailable reason={data.detail} />;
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

function HoldersPane({ result, currency }) {
  const { isLoading, isError, data } = result;

  if (isLoading) {
    return <LoadingSkeleton className="h-96" />;
  }
  if (data?.unavailable) {
    return <DataUnavailable reason={data.detail} />;
  }
  if (isError || !data) {
    return <DataUnavailable reason="Holders institutionnels indisponibles" />;
  }

  // Deux cas de verdict null, à ne pas confondre :
  // - aucune ligne de breadth en base (source yfinance) : rien à montrer côté
  //   signal, mais les tops yfinance restent servis ;
  // - couverture sous le plancher de matérialité : les comptes existent et
  //   doivent s'afficher, seul le verdict est refusé. Refuser de conclure
  //   n'est pas refuser de montrer.
  const hasBreadth = data.source === 'sec_bulk' && Boolean(data.signal);

  return (
    <>
      {hasBreadth ? (
        <HoldersBreadthCard
          signal={data.signal}
          asOfQuarter={data.asOfQuarter}
          sourceDataset={data.asOfSourceDataset}
        />
      ) : (
        <DataUnavailable reason="Breadth 13F non calculée pour ce ticker" />
      )}
      <HoldersAggregateStats aggregate={data.aggregate} />
      <HoldersTable
        institutional={data.institutional}
        mutualfund={data.mutualfund}
        currency={currency}
      />
    </>
  );
}

export default function SmartMoneyTab() {
  const { symbol } = useParams();
  const upperSymbol = (symbol || '').toUpperCase();
  const { data: profile } = useTickerProfile(upperSymbol);
  const currency = profile?.currency || 'USD';

  const insidersResult = useTickerInsiders(upperSymbol);
  const holdersResult = useTickerHolders(upperSymbol);
  const ownershipResult = useTickerOwnershipFilings(upperSymbol);

  return (
    <div className="p-6 space-y-4">
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-4">
          <InsidersPane result={insidersResult} currency={currency} />
        </div>

        <div className="space-y-4">
          <HoldersPane result={holdersResult} currency={currency} />
        </div>
      </div>

      {/* Rangée pleine largeur : deux tables larges qui ne tiendraient pas
          dans une colonne de la grille. */}
      <OwnershipPane result={ownershipResult} currency={currency} />
    </div>
  );
}

function OwnershipPane({ result, currency }) {
  const { isLoading, isError, data } = result;

  if (isLoading) {
    return <LoadingSkeleton className="h-64" />;
  }
  if (data?.unavailable) {
    return <DataUnavailable reason={data.detail} />;
  }
  if (isError || !data) {
    return <DataUnavailable reason="Dépôts de propriété indisponibles" />;
  }

  return (
    <div className="space-y-4">
      <OwnershipBlocksTable blocks={data.blocks} counts={data.counts} />
      <PlannedSalesTable
        plannedSales={data.plannedSales}
        counts={data.counts}
        disclaimer={data.disclaimer}
        currency={currency}
      />
    </div>
  );
}
