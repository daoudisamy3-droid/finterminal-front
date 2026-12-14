import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import PayRatioCard from '../src/components/governance/PayRatioCard';
import { extractGovernance } from '../src/utils/tickerData';
import fixture from '../scripts/fixtures/governance_mediane_2026_12_14.json';

const carte = (symbol) =>
  render(<PayRatioCard payRatio={extractGovernance(fixture[symbol]).payRatio} />);

const RAISON = /ni avec le ratio publié ni avec la paie du dirigeant/;

describe('F133 : le salaire médian retiré dit pourquoi', () => {
  it('RS : la raison est écrite sous le tiret, la paie du dirigeant reste', () => {
    carte('RS');
    expect(screen.getByText(RAISON)).toBeTruthy();
    expect(screen.queryByText(/ratio_mismatch/)).toBeNull();
    expect(screen.queryByText(/Incohérence dans le dépôt/)).toBeNull();
  });

  it('ABBV : les deux montants retirés ont chacun leur phrase', () => {
    carte('ABBV');
    expect(screen.getByText(RAISON)).toBeTruthy();
    expect(screen.getByText(/deux montants différents/)).toBeTruthy();
  });

  it('TMDX : médiane absente sans raison, aucune phrase', () => {
    carte('TMDX');
    expect(screen.queryByText(RAISON)).toBeNull();
  });
});
