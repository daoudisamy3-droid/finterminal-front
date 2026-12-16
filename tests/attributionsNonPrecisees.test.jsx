import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import CompensationSection from '../src/components/governance/CompensationSection';
import { extractGovernance } from '../src/utils/tickerData';
import fixture from '../scripts/fixtures/governance_attributions_2026_12_16.json';
import sansColonne from '../scripts/fixtures/governance_dirigeants_2026_12_14.json';

const section = (reponse) => {
  const g = extractGovernance(reponse);
  render(
    <CompensationSection
      executiveCompensation={g.executiveCompensation}
      directorCompensation={g.directorCompensation}
    />
  );
  fireEvent.click(screen.getByRole('button', { name: /administrateurs/i }));
};

const cellules = (nom) =>
  [...screen.getByTitle(nom).closest('tr').querySelectorAll('td')].map((td) => td.textContent);

describe('F136 : attributions dont l’émetteur ne dit pas si ce sont des actions ou des options', () => {
  it('ORI : une colonne à part, l’intitulé publié à côté, les actions restent vides', () => {
    section(fixture.ORI);
    expect(screen.getAllByText('Attributions non précisées')).toHaveLength(1);
    expect(screen.getByText('« Equity Awards »')).toBeTruthy();
    expect(screen.getByText(/ne dit pas s’il s’agit d’actions ou d’options/)).toBeTruthy();
    // Nom, jetons, actions, options, non précisées, autres, total.
    const [, jetons, actions, options, nonPrecise, , total] = cellules('Barbara A. Adachi');
    expect([actions, options]).toEqual(['—', '—']);
    expect(nonPrecise).toContain('75');
    expect(jetons).toContain('195');
    expect(total).toContain('270');
  });

  it('BRKR : même colonne chez les administrateurs', () => {
    section(fixture.BRKR);
    expect(cellules('Bonnie H. Anderson')[4]).toContain('165');
  });

  it('un tableau sans ces attributions n’a ni colonne ni note', () => {
    section(sansColonne.PODD);
    expect(screen.queryByText('Attributions non précisées')).toBeNull();
    expect(screen.queryByText(/ne dit pas s’il s’agit/)).toBeNull();
  });
});
