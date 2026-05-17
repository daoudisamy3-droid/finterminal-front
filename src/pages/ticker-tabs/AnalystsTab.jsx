import { useParams } from 'react-router-dom';
import { useTickerProfile } from '../../hooks/useTickerProfile';
import { useTickerAnalystEstimates } from '../../hooks/useTickerAnalystEstimates';
import { useTickerEarningsSurprises } from '../../hooks/useTickerEarningsSurprises';
import { LoadingSkeleton, DataUnavailable } from '../../components/ui';
import PriceTargetCard from '../../components/analysts/PriceTargetCard';
import RecommendationsGauge from '../../components/analysts/RecommendationsGauge';
import ForwardEstimatesTable from '../../components/analysts/ForwardEstimatesTable';
import EarningsSurprisesTable from '../../components/analysts/EarningsSurprisesTable';

export default function AnalystsTab() {
  const { symbol } = useParams();
  const upperSymbol = (symbol || '').toUpperCase();
  const { data: profile } = useTickerProfile(upperSymbol);
  const currency = profile?.currency || 'USD';

  const { data: estimates, isLoading: estimatesLoading } =
    useTickerAnalystEstimates(upperSymbol);
  const { data: surprises, isLoading: surprisesLoading } =
    useTickerEarningsSurprises(upperSymbol);

  if (estimatesLoading || surprisesLoading) {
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

  const isForward = estimates?.type === 'forward';
  const isRecommendations = estimates?.type === 'recommendations';

  return (
    <div className="p-6 space-y-4">
      <div className="grid grid-cols-2 gap-4">
        <PriceTargetCard symbol={upperSymbol} currency={currency} />
        {isRecommendations ? (
          <RecommendationsGauge estimates={estimates} />
        ) : (
          <div className="bg-bg-card border border-border rounded-card p-5">
            <div className="text-xxs uppercase tracking-wider text-text-tertiary mb-3">
              Recommandations analystes
            </div>
            <div className="text-text-tertiary text-sm py-6 text-center">
              Détail Strong Buy / Buy / Hold / Sell non disponible pour ce ticker.
              <br />
              Voir la cible consensus ci-contre.
            </div>
          </div>
        )}
      </div>

      {isForward ? (
        <ForwardEstimatesTable estimates={estimates} currency={currency} />
      ) : (
        <div className="bg-bg-card border border-border rounded-card p-4">
          <DataUnavailable reason="Estimations EPS/Revenue forward non disponibles pour ce ticker (typique pour les marchés européens)" />
        </div>
      )}

      <EarningsSurprisesTable surprises={surprises} currency={currency} />
    </div>
  );
}
