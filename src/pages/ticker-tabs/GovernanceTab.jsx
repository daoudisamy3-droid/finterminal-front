import { useParams } from 'react-router-dom';
import { FileX } from 'lucide-react';
import { useTickerGovernance } from '../../hooks/useTickerGovernance';
import { LoadingSkeleton, DataUnavailable } from '../../components/ui';
import PayRatioCard from '../../components/governance/PayRatioCard';
import PayVsPerformanceChart from '../../components/governance/PayVsPerformanceChart';
import CompensationSection from '../../components/governance/CompensationSection';
import VotingProposalsList from '../../components/governance/VotingProposalsList';
import MeetingVotesBlock from '../../components/governance/MeetingVotesBlock';
import ProxyCircularBlock from '../../components/governance/ProxyCircularBlock';
import ProxyContestsBlock from '../../components/governance/ProxyContestsBlock';
import ProxyFooter from '../../components/governance/ProxyFooter';

/**
 * Aucun proxy déposé : c'est un 200, pas une erreur.
 *
 * Une holding fraîchement créée ou une IPO récente n'a simplement pas encore
 * tenu d'assemblée. `DataUnavailable` annoncerait une donnée manquante ;
 * ici la donnée n'a pas lieu d'exister, et le dire est plus juste.
 */
function NoProxyFiled({ symbol }) {
  return (
    <div className="border border-dashed border-border rounded-card p-8 flex flex-col items-center justify-center text-center gap-2">
      <FileX size={24} className="text-text-tertiary" />
      <p className="text-sm text-text-secondary">Aucun proxy déposé</p>
      <p className="text-xs text-text-tertiary max-w-md leading-relaxed">
        {symbol} n'a pas encore déposé de circulaire de vote (DEF 14A) à la
        SEC — société récemment introduite ou holding sans assemblée tenue.
      </p>
    </div>
  );
}

export default function GovernanceTab() {
  const { symbol } = useParams();
  const { isLoading, isError, data } = useTickerGovernance(symbol);

  if (isLoading) {
    return <LoadingSkeleton className="h-96" />;
  }
  // Hors couverture SEC avant l'erreur : une limite de couverture n'est pas
  // une panne, et la présenter comme telle invite à retenter une requête dont
  // la réponse ne changera jamais.
  if (data?.unavailable) {
    return <DataUnavailable reason={data.detail} />;
  }
  if (isError || !data) {
    return <DataUnavailable reason="Gouvernance indisponible pour ce ticker" />;
  }
  if (data.unavailableReason === 'no_proxy_filed') {
    return <NoProxyFiled symbol={symbol} />;
  }

  // Les blocs sont testés pour leur NULLITÉ, pas pour la vacuité de leurs
  // tableaux : le back rend `pay_ratio: null` et `pay_vs_performance: null`,
  // pas des objets vides, quand le dépôt ne les porte pas.
  const hasPvp = Boolean(data.payVsPerformance?.years?.length);

  return (
    <div className="space-y-4">
      <PayRatioCard payRatio={data.payRatio} />

      {hasPvp && (
        <PayVsPerformanceChart
          payVsPerformance={data.payVsPerformance}
          payTableServed={data.executiveCompensation.rows.some((r) => r.total != null)}
        />
      )}

      <CompensationSection
        executiveCompensation={data.executiveCompensation}
        directorCompensation={data.directorCompensation}
      />

      {/* R42-3 : lu dans le jeu du jeudi, pas dans la circulaire. */}
      <ProxyContestsBlock contests={data.contests} />

      <VotingProposalsList
        proposals={data.votingProposals}
        withRecommendation={data.coverage.proposalsWithRecommendation}
        laterFiling={data.proxy?.laterFiling}
      />

      {/* Les voix publiées après l'assemblée suivent les résolutions de la
          circulaire ; le bloc porte sa propre date de dépôt, car le dernier
          8-K 5.07 n'est pas toujours celui de cette circulaire. */}
      <MeetingVotesBlock votes={data.meetingVotes} />

      <ProxyCircularBlock circular={data.circular} />

      <ProxyFooter proxy={data.proxy} disclaimer={data.disclaimer} />
    </div>
  );
}
