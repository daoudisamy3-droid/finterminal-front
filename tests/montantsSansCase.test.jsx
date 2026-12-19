import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import CompensationSection from '../src/components/governance/CompensationSection';
import { UNCLASSIFIED_NOTE } from '../src/components/governance/labels';
import { extractGovernance } from '../src/utils/tickerData';
import { formatLargeNumber } from '../src/utils/format';
import fixture from '../scripts/fixtures/governance_sans_case_2026_12_19.json';
import ancienne from '../scripts/fixtures/governance_hors_total_2026_12_18.json';

const section = (reponse) => {
  const g = extractGovernance(reponse);
  return render(
    <CompensationSection
      executiveCompensation={g.executiveCompensation}
      directorCompensation={g.directorCompensation}
    />
  );
};
const servies = (symbol) => fixture[symbol].data.executive_compensation.rows;
const lignes = (vue) => [...vue.container.querySelectorAll('tbody tr')];
const texte = (tr) => tr.textContent.replace(/\s+/g, ' ');
const attendu = ({ title, amount }) =>
  `${title} : ${formatLargeNumber(amount, '$')}`.replace(/\s+/g, ' ');
const horsTotal = () => screen.queryByText(/ne font pas le total publié/);

describe('F147 : montants de paie publiés sous un intitulé propre à la société', () => {
  it.each(['PRK', 'WOR', 'ALLO'])('%s : chaque montant sous la ligne de SON dirigeant', (symbol) => {
    const rendues = lignes(section(fixture[symbol]));
    let i = 0;
    for (const row of servies(symbol)) {
      expect(texte(rendues[i])).toContain(row.name);
      i += 1;
      if (!row.unclassified) continue;
      for (const montant of row.unclassified) expect(texte(rendues[i])).toContain(attendu(montant));
      i += 1;
    }
    expect(rendues).toHaveLength(i);
    expect(screen.getByText(UNCLASSIFIED_NOTE)).toBeTruthy();
  });

  it('PRK : le montant n’est rangé ni en bonus ni en incitatifs', () => {
    const g = extractGovernance(fixture.PRK);
    expect(g.executiveCompensation.rows[0]).toMatchObject({
      bonus: null,
      nonEquityIncentive: null,
      unclassified: [{ title: 'Annual Incentive Compensation', amount: 758000 }],
    });
  });

  it('PRK et WOR : toutes les lignes sont expliquées, l’avertissement disparaît', () => {
    for (const symbol of ['PRK', 'WOR']) {
      expect(fixture[symbol].data.executive_compensation.rows_off_total).toBe(servies(symbol).length);
      const vue = section(fixture[symbol]);
      expect(horsTotal()).toBeNull();
      vue.unmount();
    }
  });

  it('ALLO : l’avertissement ne compte que les deux lignes restantes', () => {
    expect(fixture.ALLO.data.executive_compensation.rows_off_total).toBe(4);
    section(fixture.ALLO);
    expect(horsTotal().textContent).toMatch(/^Sur 2 lignes,/);
  });

  it('EOG : rien à ajouter, rien d’affiché', () => {
    const vue = section(fixture.EOG);
    expect(lignes(vue)).toHaveLength(servies('EOG').length);
    expect(screen.queryByText(UNCLASSIFIED_NOTE)).toBeNull();
    expect(horsTotal()).toBeNull();
  });

  it('un back qui ne sert pas le champ : l’avertissement reste entier', () => {
    expect(ancienne.PRK.data.executive_compensation.rows[0].unclassified).toBeUndefined();
    section(ancienne.PRK);
    expect(screen.queryByText(UNCLASSIFIED_NOTE)).toBeNull();
    expect(horsTotal().textContent).toMatch(/^Sur 9 lignes,/);
  });
});
