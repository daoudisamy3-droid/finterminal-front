/**
 * F127 — face au secteur, une case vide dit la cause de la société (back D167).
 * Fixture de la vraie route : `gen_relative_valuation_secteur_2026_12_13.py`.
 */
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { SectorBlock } from '../src/components/valuation/RelativeValuationBlocks';
import { relativeValuationView } from '../src/utils/valuation';
import fixture from '../scripts/fixtures/relative_valuation_secteur_2026_12_13.json';

const CAUSE = 'Poste non publié ou non lu.';

afterEach(cleanup);

describe('F127 — Percentiles sectoriels', () => {
  it('ADBE : les deux cases vides disent leur cause, la troisième n’ajoute rien', () => {
    const view = relativeValuationView(fixture.ADBE);
    expect(view.sector.metrics.map((m) => [m.key, m.reason])).toEqual([
      ['payout_ratio', CAUSE],
      ['fcf_dividend_coverage', CAUSE],
      ['shares_change_pct', null],
    ]);
    render(<SectorBlock view={view} />);
    expect(screen.getAllByText(CAUSE)).toHaveLength(2);
    expect(document.body.textContent).not.toMatch(/pas de dividende|missing_inputs/i);
  });

  it('une perte et un dividende non versé gardent leur phrase', () => {
    const payload = structuredClone(fixture.ADBE);
    const { metrics } = payload.data.sector;
    metrics.payout_ratio.reason = 'non_positive_net_income';
    metrics.fcf_dividend_coverage.reason = 'no_dividend_paid';
    const [payout, coverage] = relativeValuationView(payload).sector.metrics;
    expect(payout.reason).toBe('Résultat net nul ou négatif : le rapport n’est pas défini.');
    expect(coverage.reason).toBe('Aucun dividende versé sur l’exercice : le quotient n’existe pas.');
  });
});
