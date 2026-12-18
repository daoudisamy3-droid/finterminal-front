import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import VotingProposalsList from '../src/components/governance/VotingProposalsList';
import { extractGovernance } from '../src/utils/tickerData';
import fixture from '../scripts/fixtures/governance_convocation_2026_12_18.json';
import ancienne from '../scripts/fixtures/governance_unite_2026_12_18.json';

const bloc = (reponse, proposals) => {
  const g = extractGovernance(reponse);
  return render(
    <VotingProposalsList
      proposals={proposals ?? g.votingProposals}
      withRecommendation={g.coverage.proposalsWithRecommendation}
      laterFiling={g.proxy?.laterFiling}
    />
  );
};

const phrase = () => screen.queryByText(/convocation plus récente/);

describe('F144 : une convocation plus récente que la circulaire lue', () => {
  it('MOD : la date et le lien, sous les résolutions de l’annuelle', () => {
    const later = fixture.MOD.data.proxy.later_filing;
    bloc(fixture.MOD);
    expect(phrase().textContent).toContain('déposée le 13/10/2026');
    expect(screen.getByRole('link').getAttribute('href')).toBe(later.edgar_url);
    expect(screen.getAllByRole('listitem').length).toBe(fixture.MOD.data.voting_proposals.length);
  });

  it('sans résolution lue, la phrase reste', () => {
    bloc(fixture.MOD, []);
    expect(phrase()).toBeTruthy();
    expect(screen.queryByText(/avec recommandation du conseil/)).toBeNull();
  });

  it('LKFN et EOG (null), et un back qui ne sert pas le champ : rien', () => {
    expect(fixture.LKFN.data.proxy.later_filing).toBeNull();
    expect(ancienne.EOG.data.proxy.later_filing).toBeUndefined();
    for (const corps of [fixture.LKFN, fixture.EOG, ancienne.EOG]) {
      const vue = bloc(corps);
      expect(phrase()).toBeNull();
      vue.unmount();
    }
  });

  it('ni convocation ni résolution : aucun bloc', () => {
    expect(bloc(fixture.EOG, []).container.innerHTML).toBe('');
  });
});
