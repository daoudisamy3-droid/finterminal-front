import { useParams } from 'react-router-dom';
import { useTickerProfile } from '../../hooks/useTickerProfile';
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
export default function AnalystsTab() {
  const { symbol } = useParams();
  const upperSymbol = (symbol || '').toUpperCase();
  const { data: profile } = useTickerProfile(upperSymbol);
  const quoteCurrency = profile?.currency ?? null;
  // Le CHIFFRE D'AFFAIRES des surprises de résultats est un montant PUBLIÉ,
  // donc en devise de publication — pas en devise de cotation. Même règle que
  // `ForwardEstimatesTable`, qui lit déjà le `reportedCurrency` de sa ligne.
  const reportingCurrency = profile?.financialCurrency ?? profile?.currency ?? null;

  const { data: estimates, isLoading: estimatesLoading } =
    useTickerAnalystEstimates(upperSymbol);
  const { data: grades, isLoading: gradesLoading } =
    useTickerAnalystGrades(upperSymbol);
  const { data: recommendations, isLoading: recommendationsLoading } =
    useTickerRecommendations(upperSymbol);
  const { data: surprises, isLoading: surprisesLoading } =
    useTickerEarningsSurprises(upperSymbol);

  const isLoading =
    estimatesLoading ||
    gradesLoading ||
    recommendationsLoading ||
    surprisesLoading;

  if (isLoading) {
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

  const hasForwardEstimates =
    estimates?.type === 'forward' && estimates.rows.length > 0;

  return (
    <div className="p-4 sm:p-6 space-y-4">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <PriceTargetCard symbol={upperSymbol} currency={quoteCurrency} />
        <RecommendationsGauge
          recommendations={recommendations}
          gradesData={grades}
        />
      </div>

      <RecommendationsTrend recommendations={recommendations} />

      {hasForwardEstimates ? (
        <ForwardEstimatesTable estimates={estimates} fallbackCurrency={quoteCurrency} />
      ) : (
        <div className="bg-bg-card border border-border rounded-card p-4">
          <DataUnavailable reason={estimatesUnavailableReason(estimates)} />
        </div>
      )}

      <GrowthEstimatesTable symbol={upperSymbol} />

      <EstimateRevisionsChart symbol={upperSymbol} />

      <AnalystActionsTable symbol={upperSymbol} currency={quoteCurrency} />

      <EarningsSurprisesTable surprises={surprises} currency={reportingCurrency} />
    </div>
  );
}
