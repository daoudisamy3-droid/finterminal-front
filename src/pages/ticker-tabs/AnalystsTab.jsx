import { useParams } from 'react-router-dom';
import { useTickerProfile } from '../../hooks/useTickerProfile';
import { useAccountsCurrency } from '../../hooks/useAccountsCurrency';
import { useTickerAnalystEstimates } from '../../hooks/useTickerAnalystEstimates';
import { useTickerAnalystGrades } from '../../hooks/useTickerAnalystGrades';
import { useTickerRecommendations } from '../../hooks/useTickerRecommendations';
import { useTickerEarningsSurprises } from '../../hooks/useTickerEarningsSurprises';
import { LoadingSkeleton, DataUnavailable } from '../../components/ui';
import PriceTargetCard from '../../components/analysts/PriceTargetCard';
import RecommendationsGauge from '../../components/analysts/RecommendationsGauge';
import RecommendationsTrend from '../../components/analysts/RecommendationsTrend';
import ForwardEstimatesTable from '../../components/analysts/ForwardEstimatesTable';
import GrowthEstimatesTable from '../../components/analysts/GrowthEstimatesTable';
import EstimateRevisionsChart from '../../components/analysts/EstimateRevisionsChart';
import AnalystActionsTable from '../../components/analysts/AnalystActionsTable';
import EarningsSurprisesTable from '../../components/analysts/EarningsSurprisesTable';
import { estimatesUnavailableReason } from '../../utils/analysts';

// Deux devises distinctes circulent dans cet onglet, et aucune ne se déduit
// de l'autre (RIO.L : cotation en GBp, comptes en USD) :
// - la devise de COTATION du profil, pour les objectifs de cours ;
// - la devise de PUBLICATION, que `/analyst-estimates` porte ligne à ligne
//   (`reportedCurrency`, chemin yfinance). Le profil n'y sert que de repli
//   quand la source ne la donne pas (FMP, plan US).
//
// Les trois blocs ajoutés (croissance, révisions, historique des notes) ont
// chacun leurs propres états et ne bloquent pas le squelette de l'onglet.
//
// Trois vues depuis F2-a (tâche 1 du lot 2 du labo), lues dans l'adresse :
// `consensus` (objectif de cours, recommandations et leur tendance),
// `estimations` (estimations à venir, croissance, révisions), `historique`
// (actions des analystes, surprises de résultats). Chacune ne lance que ses
// requêtes et n'attend que les siennes ; une clé absente ou inconnue ouvre le
// consensus.
export default function AnalystsTab({ view }) {
  const { symbol } = useParams();
  const upperSymbol = (symbol || '').toUpperCase();
  const { data: profile } = useTickerProfile(upperSymbol);
  const quoteCurrency = profile?.currency ?? null;
  // Le CHIFFRE D'AFFAIRES des surprises de résultats est un montant PUBLIÉ,
  // donc en devise de publication — pas en devise de cotation. Même règle que
  // `ForwardEstimatesTable`, qui lit déjà le `reportedCurrency` de sa ligne.
  // Jamais la cotation en repli (F163 : NVO, couronnes affichées en dollars).
  const reportingCurrency = useAccountsCurrency(upperSymbol);

  switch (view) {
    case 'estimations':
      return <EstimatesView symbol={upperSymbol} quoteCurrency={quoteCurrency} />;
    case 'historique':
      return (
        <HistoryView
          symbol={upperSymbol}
          quoteCurrency={quoteCurrency}
          reportingCurrency={reportingCurrency}
        />
      );
    default:
      return <ConsensusView symbol={upperSymbol} quoteCurrency={quoteCurrency} />;
  }
}

function ConsensusView({ symbol, quoteCurrency }) {
  const { data: grades, isLoading: gradesLoading } = useTickerAnalystGrades(symbol);
  const { data: recommendations, isLoading: recommendationsLoading } =
    useTickerRecommendations(symbol);

  if (gradesLoading || recommendationsLoading) {
    return (
      <div className="p-6 space-y-4">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <LoadingSkeleton className="h-56" />
          <LoadingSkeleton className="h-56" />
        </div>
        <LoadingSkeleton className="h-64" />
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-6 space-y-4">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <PriceTargetCard symbol={symbol} currency={quoteCurrency} />
        <RecommendationsGauge
          recommendations={recommendations}
          gradesData={grades}
        />
      </div>

      <RecommendationsTrend recommendations={recommendations} />
    </div>
  );
}

function EstimatesView({ symbol, quoteCurrency }) {
  const { data: estimates, isLoading } = useTickerAnalystEstimates(symbol);

  if (isLoading) {
    return (
      <div className="p-6 space-y-4">
        <LoadingSkeleton className="h-64" />
      </div>
    );
  }

  const hasForwardEstimates =
    estimates?.type === 'forward' && estimates.rows.length > 0;

  return (
    <div className="p-4 sm:p-6 space-y-4">
      {hasForwardEstimates ? (
        <ForwardEstimatesTable estimates={estimates} fallbackCurrency={quoteCurrency} />
      ) : (
        <div className="bg-bg-card border border-border rounded-card p-4">
          <DataUnavailable reason={estimatesUnavailableReason(estimates)} />
        </div>
      )}

      <GrowthEstimatesTable symbol={symbol} />

      <EstimateRevisionsChart symbol={symbol} />
    </div>
  );
}

function HistoryView({ symbol, quoteCurrency, reportingCurrency }) {
  const { data: surprises, isLoading } = useTickerEarningsSurprises(symbol);

  return (
    <div className="p-4 sm:p-6 space-y-4">
      <AnalystActionsTable symbol={symbol} currency={quoteCurrency} />

      {isLoading ? (
        <LoadingSkeleton className="h-64" />
      ) : (
        <EarningsSurprisesTable surprises={surprises} currency={reportingCurrency} />
      )}
    </div>
  );
}
