// F126 : au-delà de 100 %, le bloc Détention porte la même phrase que la fiche
// synthèse ; à 100 % et en dessous, et sur une part absente, rien de plus.
// Corps de la vraie route (holders_2026_12_13 : PODD 111,138, EOG 97,353995).
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import fixture from '../scripts/fixtures/holders_2026_12_13.json';
import HoldersAggregateStats from '../src/components/smart-money/HoldersAggregateStats.jsx';
import { INSTITUTIONS_ABOVE_100_NOTE } from '../src/components/overview/tearSheetLabels.js';
import { extractHolders } from '../src/utils/tickerData.js';

const aggregateOf = (symbol) => extractHolders(fixture[symbol].body).aggregate;
const show = (aggregate) => render(<HoldersAggregateStats aggregate={aggregate} />);
const note = () => screen.queryByText(INSTITUTIONS_ABOVE_100_NOTE);

describe('part des institutions au-dessus de 100 %', () => {
  it('PODD : la valeur servie, jamais bornée, et la phrase', () => {
    show(aggregateOf('PODD'));
    expect(screen.getByText(/111,14/)).toBeTruthy();
    expect(note()).toBeTruthy();
  });

  it('EOG : sous 100 %, rien de plus', () => {
    show(aggregateOf('EOG'));
    expect(screen.getByText(/97,35/)).toBeTruthy();
    expect(note()).toBeNull();
  });

  it('100 % tout rond et part absente : rien de plus', () => {
    for (const institutionalOwnershipPct of [100, null]) {
      const { unmount } = show({ ...aggregateOf('PODD'), institutionalOwnershipPct });
      expect(note()).toBeNull();
      unmount();
    }
  });
});
