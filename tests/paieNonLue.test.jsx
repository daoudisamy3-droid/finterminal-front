import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import CompensationSection from '../src/components/governance/CompensationSection';
import { extractGovernance } from '../src/utils/tickerData';
import fixture from '../scripts/fixtures/governance_paie_non_lue_2026_12_17.json';
import ancienne from '../scripts/fixtures/governance_dirigeants_2026_12_14.json';

const section = (reponse) => {
  const g = extractGovernance(reponse);
  return render(
    <CompensationSection
      executiveCompensation={g.executiveCompensation}
      directorCompensation={g.directorCompensation}
    />
  );
};

const nonLues = (reponse) => reponse.data.executive_compensation.rows_not_read;

describe('F140 : lignes de paie publiées mais pas lues', () => {
  it('ABT : tableau partiel, la phrase compte ce qui manque', () => {
    expect(nonLues(fixture.ABT)).toBeGreaterThan(1);
    section(fixture.ABT);
    expect(
      screen.getByText(
        `La société publie ${nonLues(fixture.ABT)} lignes de paie de plus que nous n’avons pas su lire.`
      )
    ).toBeTruthy();
  });

  it('PHM : aucune ligne lue, la carte reste et le dit', () => {
    expect(fixture.PHM.data.executive_compensation.rows).toEqual([]);
    section(fixture.PHM);
    expect(screen.getByText('Rémunération des dirigeants nommés')).toBeTruthy();
    expect(
      screen.getByText(
        `La société publie ${nonLues(fixture.PHM)} lignes de paie que nous n’avons pas su lire.`
      )
    ).toBeTruthy();
  });

  it('HWM : tout est lu, rien de plus', () => {
    expect(nonLues(fixture.HWM)).toBe(0);
    section(fixture.HWM);
    expect(screen.queryByText(/n’avons pas su lire/)).toBeNull();
  });

  it('un back qui ne sert pas le compte n’affiche rien', () => {
    expect(ancienne.PODD.data.executive_compensation.rows_not_read).toBeUndefined();
    section(ancienne.PODD);
    expect(screen.queryByText(/n’avons pas su lire/)).toBeNull();
  });
});
