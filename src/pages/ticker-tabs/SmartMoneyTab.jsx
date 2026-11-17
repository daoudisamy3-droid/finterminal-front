import { useParams } from 'react-router-dom';
import { useTickerProfile } from '../../hooks/useTickerProfile';
import { useTickerInsiders } from '../../hooks/useTickerInsiders';
import { useTickerHolders } from '../../hooks/useTickerHolders';
import { useTickerOwnershipFilings } from '../../hooks/useTickerOwnershipFilings';
import { useTickerShortInterest } from '../../hooks/useTickerShortInterest';
import { LoadingSkeleton, DataUnavailable } from '../../components/ui';
import InsiderStatsCard from '../../components/smart-money/InsiderStatsCard';
import InsiderTransactionsTable from '../../components/smart-money/InsiderTransactionsTable';
import HoldersBreadthCard from '../../components/smart-money/HoldersBreadthCard';
import HoldersAggregateStats from '../../components/smart-money/HoldersAggregateStats';
import HoldersTable from '../../components/smart-money/HoldersTable';
import OwnershipBlocksTable from '../../components/smart-money/OwnershipBlocksTable';
import PlannedSalesTable from '../../components/smart-money/PlannedSalesTable';
import ShortInterestCard from '../../components/smart-money/ShortInterestCard';
import ShortInterestChart from '../../components/smart-money/ShortInterestChart';
import OffExchangeVolumeCard from '../../components/smart-money/OffExchangeVolumeCard';
import LazySection from '../../components/macro/LazySection';
import { useTickerOffExchange } from '../../hooks/useTickerOffExchange';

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
  // Devise de COTATION : ces écrans portent des prix. Plus de dollar par
  // défaut — une devise absente rend un montant nu, pas un montant en $.
  const currency = profile?.currency ?? null;

  const insidersResult = useTickerInsiders(upperSymbol);
  const holdersResult = useTickerHolders(upperSymbol);
  const ownershipResult = useTickerOwnershipFilings(upperSymbol);
  const shortInterestResult = useTickerShortInterest(upperSymbol);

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

      {/* Rangée pleine largeur : le bloc porte une série temporelle, qu'une
          demi-colonne écraserait. Placé avant les dépôts de propriété parce
          qu'il est de même nature que la rangée du haut — un signal daté — et
          non une table documentaire. */}
      <ShortInterestPane result={shortInterestResult} />

      {/* Rangée pleine largeur, juste après les positions courtes : même
          source (FINRA), même nature de donnée datée et publiée avec retard.
          Montée au défilement : la route lit FINRA puis Yahoo à froid (R41-2). */}
      <LazySection id="smart-money-off-exchange">
        {(visible) => <OffExchangeSection symbol={upperSymbol} visible={visible} />}
      </LazySection>

      {/* Rangée pleine largeur : deux tables larges qui ne tiendraient pas
          dans une colonne de la grille. */}
      <OwnershipPane result={ownershipResult} currency={currency} />
    </div>
  );
}


function OffExchangeSection({ symbol, visible }) {
  const result = useTickerOffExchange(symbol, visible);
  if (!visible) return <LoadingSkeleton className="h-64" />;
  return <OffExchangeVolumeCard result={result} />;
}

function ShortInterestPane({ result }) {
  const { isLoading, isError, data } = result;

  if (isLoading) {
    return <LoadingSkeleton className="h-96" />;
  }
  // Hors couverture AVANT l'erreur : FINRA ne résout pas les tickers à
  // séparateur (BRK-B y vit sous BRKB) et ne couvre pas les émetteurs
  // étrangers. Le back explique lequel des deux cas s'applique — on relaie
  // son message, qui est plus précis que n'importe quelle raison générique.
  if (data?.unavailable) {
    return <DataUnavailable reason={data.detail} />;
  }
  if (isError || !data) {
    return <DataUnavailable reason="Short interest indisponible" />;
  }

  // Aucun cycle déclaré est un ÉTAT LÉGITIME, pas une panne : le back répond
  // 200 avec `latest: null`. Personne n'a déclaré de position courte sur ce
  // titre — c'est un fait, et <DataUnavailable/> annoncerait à tort un
  // incident.
  if (!data.latest || data.series.length === 0) {
    return (
      <div className="bg-bg-card border border-border rounded-card p-6 text-center">
        <div className="text-xxs uppercase tracking-wider text-text-tertiary mb-2">
          Positions courtes (short interest)
        </div>
        <p className="text-sm text-text-secondary">
          Aucune position courte déclarée ce cycle
        </p>
        <p className="text-xs text-text-tertiary mt-3">Source : FINRA</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <ShortInterestCard latest={data.latest} coverage={data.coverage} />
      <ShortInterestChart axis={data.axis} coverage={data.coverage} />
      {/* Attribution requise par les conditions d'usage FINRA. */}
      <div className="text-xxs text-text-tertiary text-right">
        Source : FINRA — short interest bimensuel (Rule 4560)
      </div>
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
      <OwnershipBlocksTable
        blocks={data.blocks}
        counts={data.counts}
        blockChanges={data.blockChanges}
      />
      <PlannedSalesTable
        plannedSales={data.plannedSales}
        counts={data.counts}
        disclaimer={data.disclaimer}
        currency={currency}
      />
    </div>
  );
}
