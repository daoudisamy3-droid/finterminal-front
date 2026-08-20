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
import EarningsSurprisesTable from '../../components/analysts/EarningsSurprisesTable';

// Le message affiché quand `/analyst-estimates` ne rend rien.
//
// Deux causes, deux phrases, et jamais un bandeau d'erreur : dans les deux cas
// il n'y a pas d'estimations à montrer pour ce titre, et l'appelant ne peut
// rien y faire. Voir `fetchTickerAnalystEstimates` pour le détail des deux
// réponses interceptées.
//
// On ne fusionne pas les deux phrases : « FMP ne couvre pas ce titre » et
// « FMP n'a pas répondu » ne sont pas la même affirmation, et on ne sait pas
// laquelle est vraie dans l'autre cas.
function estimatesUnavailableReason(estimates) {
  if (estimates?.degraded) {
    return "FMP n'a pas répondu pour ce titre — les estimations prévisionnelles ne sont pas servies. Les recommandations d'analystes ci-dessus, elles, le sont.";
  }
  return (
    estimates?.detail ??
    "Pas d'estimations FMP pour ce titre. Les recommandations d'analystes ci-dessus restent disponibles."
  );
}

export default function AnalystsTab() {
  const { symbol } = useParams();
  const upperSymbol = (symbol || '').toUpperCase();
  const { data: profile } = useTickerProfile(upperSymbol);
  const currency = profile?.currency || 'USD';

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
        <div className="grid grid-cols-2 gap-4">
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
    <div className="p-6 space-y-4">
      <div className="grid grid-cols-2 gap-4">
        <PriceTargetCard symbol={upperSymbol} currency={currency} />
        <RecommendationsGauge
          recommendations={recommendations}
          gradesData={grades}
        />
      </div>

      <RecommendationsTrend recommendations={recommendations} />

      {hasForwardEstimates ? (
        <ForwardEstimatesTable estimates={estimates} currency={currency} />
      ) : (
        <div className="bg-bg-card border border-border rounded-card p-4">
          <DataUnavailable reason={estimatesUnavailableReason(estimates)} />
        </div>
      )}

      <EarningsSurprisesTable surprises={surprises} currency={currency} />
    </div>
  );
}
