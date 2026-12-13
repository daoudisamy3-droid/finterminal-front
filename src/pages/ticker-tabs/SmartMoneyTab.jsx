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
import FailsToDeliverCard from '../../components/smart-money/FailsToDeliverCard';
import ShortVolumeCard from '../../components/smart-money/ShortVolumeCard';
import LazySection from '../../components/macro/LazySection';
import { useTickerOffExchange } from '../../hooks/useTickerOffExchange';
import { formatNumber } from '../../utils/format';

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
      <ZeroShareNote count={signal.n_zero_share_excluded} />
      <DuplicateNote count={signal.n_duplicate_excluded} />
      <PlanPurchaseNote count={signal.n_plan_purchase_excluded} />
      <BesidePlanNote count={signal.n_purchase_beside_plan} purchases={data.purchaseCount} />
    </>
  );
}

// F123 : un achat sans note, dans la même déclaration et le même jour qu'un achat
// attribué à un plan, reste compté (la règle pour l'écarter n'est pas prouvée,
// back D164) ; l'écran le dit. `null` : déclaration non relue, jamais « aucun ».
function BesidePlanNote({ count, purchases }) {
  let text = null;
  if (count === null) {
    text = 'Au moins un achat compté vient d’une déclaration qui n’a pas été relue : on ne sait pas s’il voisine un achat fait par un plan.';
  } else if (count > 0) {
    const plural = count > 1;
    text = `${formatNumber(count, 0)} des ${formatNumber(purchases, 0)} achats comptés ${plural ? 'n’ont' : 'n’a'} aucune note, mais la même déclaration attribue un autre achat du même jour à un plan. Rien ne dit ${plural ? 's’ils ont été décidés' : 's’il a été décidé'}.`;
  }
  return text ? <p className="text-xs text-text-tertiary">{text}</p> : null;
}

// F92 : un achat fait par un plan (achat des salariés, dividendes réinvestis)
// n'est pas un dirigeant qui achète ; le back l'écarte (D117) et dit combien.
function PlanPurchaseNote({ count }) {
  if (!(count > 0)) return null;
  const plural = count > 1;
  return (
    <p className="text-xs text-text-tertiary">
      {`${formatNumber(count, 0)} achat${plural ? 's' : ''} fait${plural ? 's' : ''} par un plan (achat des salariés, dividendes réinvestis) sur la fenêtre : écarté${plural ? 's' : ''} du tableau et des comptes.`}
    </p>
  );
}

// F25 : le back écarte les lignes déclarées à 0 titre et les compte, jamais en
// silence. La phrase ne dit pas que rien n'a été échangé : sur TTAN, le zéro est
// celui du déclarant, la vente étant celle d'un fonds.
function ZeroShareNote({ count }) {
  if (!(count > 0)) return null;
  const plural = count > 1;
  return (
    <p className="text-xs text-text-tertiary">
      {`${formatNumber(count, 0)} ligne${plural ? 's' : ''} déclarée${plural ? 's' : ''} à 0 action au Form 4 sur la fenêtre : écartée${plural ? 's' : ''} du tableau et des comptes.`}
    </p>
  );
}

// F26 : la même transaction déclarée par deux dépôts (un fonds et son
// administrateur) ne compte qu'une fois ; le back dit combien de lignes sortent.
function DuplicateNote({ count }) {
  if (!(count > 0)) return null;
  const plural = count > 1;
  return (
    <p className="text-xs text-text-tertiary">
      {`${formatNumber(count, 0)} ligne${plural ? 's' : ''} qui répétai${plural ? 'ent' : 't'} une transaction déjà déclarée par un autre dépôt Form 4 sur la fenêtre : écartée${plural ? 's' : ''} du tableau et des comptes.`}
    </p>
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

// Devise de COTATION : ces écrans portent des prix. Plus de dollar par
// défaut — une devise absente rend un montant nu, pas un montant en $.
function useQuoteCurrency(symbol) {
  const { data: profile } = useTickerProfile(symbol);
  return profile?.currency ?? null;
}

// F1-e (tâche 7 du labo) : une vue de 1 ACTIONS › Détention = UN panneau, et
// un panneau = ses seules requêtes. L'onglet empilé d'avant lançait /insiders,
// /holders, /ownership-filings et /short-interest à chaque ouverture ; ouvrir
// « Initiés » n'appelle plus que /insiders (et le profil, pour la devise).
// Chaque vue est un composant à part pour que seul SON hook soit monté.
function InsidersView({ symbol }) {
  const currency = useQuoteCurrency(symbol);
  return <InsidersPane result={useTickerInsiders(symbol)} currency={currency} />;
}

function HoldersView({ symbol }) {
  const currency = useQuoteCurrency(symbol);
  return <HoldersPane result={useTickerHolders(symbol)} currency={currency} />;
}

// Les défauts de livraison (R40-2) sous les positions courtes : leur propre
// requête, montée au défilement (un an de dates, lu dans notre base).
function ShortInterestView({ symbol }) {
  return (
    <>
      <ShortInterestPane result={useTickerShortInterest(symbol)} />
      <LazySection id="smart-money-fails-to-deliver">
        {(visible) => (visible ? <FailsToDeliverCard symbol={symbol} /> : <LoadingSkeleton className="h-64" />)}
      </LazySection>
      <LazySection id="smart-money-short-volume">
        {(visible) => (visible ? <ShortVolumeCard symbol={symbol} /> : <LoadingSkeleton className="h-64" />)}
      </LazySection>
    </>
  );
}

function OwnershipView({ symbol }) {
  const currency = useQuoteCurrency(symbol);
  return <OwnershipPane result={useTickerOwnershipFilings(symbol)} currency={currency} />;
}

// Clé de vue (manifeste, `detention.views`) -> panneau, dans l'ordre du
// manifeste : positions courtes, puis volumes hors bourse (même source FINRA,
// même donnée datée et publiée avec retard), puis dépôts de propriété. Une clé
// absente ou inconnue ouvre la première vue, Initiés, comme l'adresse nue.
export default function SmartMoneyTab({ view }) {
  const { symbol } = useParams();
  const upperSymbol = (symbol || '').toUpperCase();

  let pane;
  if (view === 'institutions') pane = <HoldersView symbol={upperSymbol} />;
  else if (view === 'vente-a-decouvert') pane = <ShortInterestView symbol={upperSymbol} />;
  else if (view === 'hors-bourse') {
    // Monté au défilement, comme avant : la route lit FINRA puis Yahoo à froid (R41-2).
    pane = (
      <LazySection id="smart-money-off-exchange">
        {(visible) => <OffExchangeSection symbol={upperSymbol} visible={visible} />}
      </LazySection>
    );
  } else if (view === 'blocs') pane = <OwnershipView symbol={upperSymbol} />;
  else pane = <InsidersView symbol={upperSymbol} />;

  return <div className="p-6 space-y-4">{pane}</div>;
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
