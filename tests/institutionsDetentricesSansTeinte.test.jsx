// F90 : la variation du nombre d'institutions détentrices garde la couleur du
// texte (la variation brute dérive vers le haut : une hausse n'est pas un gain).
// Corps de la vraie route (ticker_holders TMDX, 2026-Q1 : 415 contre 429).
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import fixture from '../scripts/fixtures/holders_tmdx_2026_12_06.json';
import HoldersAggregateStats from '../src/components/smart-money/HoldersAggregateStats.jsx';
import { extractHolders } from '../src/utils/tickerData.js';

const { aggregate } = extractHolders(fixture);

describe('institutions détentrices : variation sans teinte', () => {
  it('TMDX : -14 et la flèche, sans teinte de gain ou de perte', () => {
    const { container } = render(<HoldersAggregateStats aggregate={aggregate} />);
    expect(screen.getByText(/-14|−14/)).toBeTruthy();
    expect(screen.getByText('▼')).toBeTruthy();
    expect(container.innerHTML).not.toMatch(/semantic-(positive|negative)/);
  });

  it('une hausse non plus : aucune teinte', () => {
    const { container } = render(
      <HoldersAggregateStats aggregate={{ ...aggregate, investorsHoldingChangeQoq: 5 }} />
    );
    expect(screen.getByText('▲')).toBeTruthy();
    expect(container.innerHTML).not.toMatch(/semantic-(positive|negative)/);
  });

  it('variation absente : un tiret, pas de flèche', () => {
    render(<HoldersAggregateStats aggregate={{ ...aggregate, investorsHoldingChangeQoq: null }} />);
    expect(screen.queryByText('▼')).toBeNull();
    expect(screen.queryByText('▲')).toBeNull();
  });
});
