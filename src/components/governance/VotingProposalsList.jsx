import { BOARD_RECOMMENDATION_MAP, PROPOSAL_TYPE_LABELS } from './labels';

export default function VotingProposalsList({ proposals, withRecommendation }) {
  const rows = proposals ?? [];
  if (rows.length === 0) return null;

  return (
    <div className="bg-bg-card border border-border rounded-card overflow-hidden">
      <div className="px-4 py-3 border-b border-border flex items-baseline justify-between gap-3">
        <h3 className="text-sm font-semibold text-text-primary">
          Résolutions soumises au vote
        </h3>
        {/* La couverture des recommandations est erratique et c'est le
            document, pas un défaut de lecture : AAPL n'en porte qu'une sur
            cinq, JPM les sept. Le dire évite de lire une absence comme un
            bug. */}
        <span className="text-xxs text-text-tertiary">
          {withRecommendation}/{rows.length} avec recommandation du conseil
        </span>
      </div>

      <ul>
        {rows.map((proposal, index) => {
          const recommendation = proposal.boardRecommendation
            ? BOARD_RECOMMENDATION_MAP[proposal.boardRecommendation] ?? null
            : null;
          const typeLabel = proposal.proposalType
            ? PROPOSAL_TYPE_LABELS[proposal.proposalType] ?? null
            : null;

          return (
            <li
              key={proposal.number ?? index}
              className="border-b border-border last:border-b-0 px-4 py-3 flex items-start gap-3 hover:bg-bg-hover transition-colors"
            >
              <span className="font-mono font-tabular text-xs text-text-tertiary shrink-0 w-6 pt-0.5">
                {proposal.number ?? '—'}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm text-text-primary leading-snug">
                  {proposal.description ?? '—'}
                </p>
                {typeLabel && (
                  <p className="text-xxs text-text-tertiary mt-0.5">
                    {typeLabel}
                  </p>
                )}
              </div>
              {/* Rien plutôt qu'un badge vide quand le conseil ne s'est pas
                  prononcé dans le document — jamais de « null » affiché. */}
              {recommendation && (
                <span
                  title={recommendation.title}
                  className={`shrink-0 px-2 py-0.5 rounded-badge text-xxs font-semibold ${recommendation.bg} ${recommendation.color}`}
                >
                  {recommendation.label}
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
