import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import PayRatioCard from '../src/components/governance/PayRatioCard';
import { extractGovernance } from '../src/utils/tickerData';
import fixture from '../scripts/fixtures/governance_mediane_2026_12_16.json';

const carte = (symbol) =>
  render(<PayRatioCard payRatio={extractGovernance(fixture[symbol]).payRatio} />);

const NON_LUE = /nous n’avons pas su le lire/;
const DIRIGEANT = /était la paie d’un dirigeant/;

describe('F137 : le salaire médian absent dit pourquoi', () => {
  it('WU : publié mais non lu, le ratio reste affiché', () => {
    carte('WU');
    expect(screen.getByText(NON_LUE)).toBeTruthy();
    expect(screen.getByText('293×')).toBeTruthy();
    expect(screen.queryByText(/not_read/)).toBeNull();
  });

  it('TIPT : le montant lu était la paie d’un dirigeant', () => {
    carte('TIPT');
    expect(screen.getByText(DIRIGEANT)).toBeTruthy();
    expect(screen.queryByText(/executive_total/)).toBeNull();
  });

  it('TMDX : le salaire médian est servi, aucune des deux phrases', () => {
    carte('TMDX');
    expect(screen.getByText(/127/)).toBeTruthy();
    expect(screen.queryByText(NON_LUE)).toBeNull();
    expect(screen.queryByText(DIRIGEANT)).toBeNull();
  });
});
