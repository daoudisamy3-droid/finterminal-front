import { describe, it, expect } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import PeoYearsBlock from '../src/components/governance/PeoYearsBlock';
import { peoYearsView } from '../src/utils/proxyPeos';
import { extractGovernance } from '../src/utils/tickerData';
import fixture from '../scripts/fixtures/governance_deux_patrons_2026_12_18.json';
import ancienne from '../scripts/fixtures/governance_dirigeants_2026_12_14.json';

const vue = (reponse) => peoYearsView(extractGovernance(reponse).payVsPerformance);
const bloc = (reponse) => render(<PeoYearsBlock years={vue(reponse)} />);
const lignes = () => screen.queryAllByRole('row', { name: /ensemble, montant publié/ });
const cellules = (ligne) => within(ligne).getAllByRole('cell').map((c) => c.textContent);
const copie = (o) => JSON.parse(JSON.stringify(o));

describe('F145 : la paie publiée pour deux patrons ensemble', () => {
  it('PHUN : une ligne à part par année, jamais une personne de plus', () => {
    const annees = vue(fixture.PHUN);
    expect(annees.map((y) => y.people.length)).toEqual([2, 2, 2]);
    expect(annees[0].combined).toEqual({ granted: 691361, paid: 778251 });
    expect(annees[2].combined).toEqual({ granted: 485369, paid: 485369 });

    bloc(fixture.PHUN);
    expect(lignes().length).toBe(3);
    expect(cellules(lignes()[0])[0]).toBe('Les deux ensemble, montant publié');
    // La ligne suit les personnes de son année.
    const tableau = screen.getAllByRole('table')[2];
    expect(within(tableau).getAllByRole('row').at(-1)).toBe(lignes()[2]);
  });

  it('un des deux montants absent : « — », jamais 0', () => {
    const corps = copie(fixture.PHUN);
    corps.data.pay_vs_performance.years[2].peos_combined.peo_total_comp = null;
    bloc(corps);
    expect(cellules(lignes()[2])[1]).toBe('—');
  });

  it('trois personnes : le compte suit', () => {
    const corps = copie(fixture.PHUN);
    const annee = corps.data.pay_vs_performance.years[2];
    annee.peos.push({ ...annee.peos[0], executive_member: 'phun:TroisiemeMember' });
    bloc(corps);
    expect(cellules(lignes()[2])[0]).toBe('Les 3 ensemble, montant publié');
  });

  it('montants retirés pour échelle fausse : ni personne ni total', () => {
    const corps = copie(fixture.PHUN);
    Object.assign(corps.data.pay_vs_performance.years[2], {
      peos: null, peos_combined: null, scale_errors: ['peos', 'peos_combined'],
    });
    bloc(corps);
    expect(lignes().length).toBe(2);
  });

  it('PODD (null) et un back qui ne sert pas le champ : les personnes seules', () => {
    expect(fixture.PODD.data.pay_vs_performance.years[4].peos_combined).toBeNull();
    expect(ancienne.PODD.data.pay_vs_performance.years[4].peos_combined).toBeUndefined();
    for (const corps of [fixture.PODD, ancienne.PODD]) {
      const rendu = bloc(corps);
      expect(screen.getAllByRole('table').length).toBe(2);
      expect(lignes()).toEqual([]);
      rendu.unmount();
    }
  });

  it('EOG : les personnes seules en 2021, rien les autres années', () => {
    bloc(fixture.EOG);
    expect(vue(fixture.EOG).map((y) => y.year)).toEqual(['2021']);
    expect(lignes()).toEqual([]);
  });
});
