import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import CompensationSection from '../src/components/governance/CompensationSection';
import { extractGovernance } from '../src/utils/tickerData';
import fixture from '../scripts/fixtures/governance_hors_total_2026_12_18.json';
import ancienne from '../scripts/fixtures/governance_dirigeants_2026_12_14.json';

const section = (reponse) => {
  const g = extractGovernance(reponse);
  const vue = render(
    <CompensationSection
      executiveCompensation={g.executiveCompensation}
      directorCompensation={g.directorCompensation}
    />
  );
  fireEvent.click(screen.getByText('Rémunération des administrateurs'));
  return vue;
};

const suite =
  'les montants ne font pas le total publié : l’émetteur additionne mal, ou une colonne n’a pas été lue.';
const horsTotal = () => screen.queryAllByText(/ne font pas le total publié/);

describe('F141 : lignes de paie qui ne tombent pas sur leur total publié', () => {
  it('PODD : une phrase sous les administrateurs seulement', () => {
    expect(fixture.PODD.data.director_compensation.rows_off_total).toBe(1);
    section(fixture.PODD);
    expect(horsTotal()).toHaveLength(1);
    expect(screen.getByText(`Sur 1 ligne, ${suite}`)).toBeTruthy();
  });

  it('PRK : une phrase sous les dirigeants, au pluriel', () => {
    const n = fixture.PRK.data.executive_compensation.rows_off_total;
    expect(n).toBeGreaterThan(1);
    section(fixture.PRK);
    expect(horsTotal()).toHaveLength(1);
    expect(screen.getByText(`Sur ${n} lignes, ${suite}`)).toBeTruthy();
  });

  it('EOG : 0 n’affiche rien', () => {
    expect(fixture.EOG.data.executive_compensation.rows_off_total).toBe(0);
    expect(fixture.EOG.data.director_compensation.rows_off_total).toBe(0);
    section(fixture.EOG);
    expect(horsTotal()).toHaveLength(0);
  });

  it('un back qui ne sert pas le compte n’affiche rien', () => {
    expect(ancienne.PODD.data.director_compensation.rows_off_total).toBeUndefined();
    section(ancienne.PODD);
    expect(horsTotal()).toHaveLength(0);
  });
});
