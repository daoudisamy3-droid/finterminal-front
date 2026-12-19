import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import CompensationSection from '../src/components/governance/CompensationSection';
import { UNCLASSIFIED_NOTE } from '../src/components/governance/labels';
import { extractGovernance } from '../src/utils/tickerData';
import { formatLargeNumber } from '../src/utils/format';
import fixture from '../scripts/fixtures/governance_admin_sans_case_2026_12_19.json';
import ancienne from '../scripts/fixtures/governance_hors_total_2026_12_18.json';

// La carte des administrateurs est fermée par défaut : on l'ouvre.
const section = (reponse) => {
  const g = extractGovernance(reponse);
  const vue = render(
    <CompensationSection
      executiveCompensation={g.executiveCompensation}
      directorCompensation={g.directorCompensation}
    />
  );
  fireEvent.click(screen.getByRole('button', { name: /administrateur/i }));
  return vue;
};
const servies = (symbol) => fixture[symbol].data.director_compensation.rows;
// Le tableau des dirigeants vient avant : on ne lit que le dernier.
const lignes = (vue) => {
  const tableaux = vue.container.querySelectorAll('table');
  return [...tableaux[tableaux.length - 1].querySelectorAll('tbody tr')];
};
const texte = (tr) => tr.textContent.replace(/\s+/g, ' ');
const attendu = ({ title, amount }) =>
  `${title} : ${formatLargeNumber(amount, '$')}`.replace(/\s+/g, ' ');
const horsTotal = () => screen.queryByText(/ne font pas le total publié/);

describe('F149 : montants des administrateurs publiés sous un intitulé propre à la société', () => {
  it.each(['FEMY', 'NAII'])('%s : chaque montant sous la ligne de SON administrateur', (symbol) => {
    const rendues = lignes(section(fixture[symbol]));
    let i = 0;
    for (const row of servies(symbol)) {
      expect(texte(rendues[i])).toContain(row.name);
      i += 1;
      expect(row.unclassified).not.toBeNull();
      for (const montant of row.unclassified) expect(texte(rendues[i])).toContain(attendu(montant));
      i += 1;
    }
    expect(rendues).toHaveLength(i);
    expect(screen.getAllByText(UNCLASSIFIED_NOTE).length).toBeGreaterThan(0);
  });

  it('FEMY : « Awards » reste sous son intitulé, jamais rangé en actions', () => {
    const g = extractGovernance(fixture.FEMY);
    expect(g.directorCompensation.rows[0]).toMatchObject({
      name: 'Charles Larsen',
      stockAwards: null,
      equityAwards: null,
      unclassified: [{ title: 'Awards', amount: 12813 }],
    });
  });

  it('FEMY et NAII : toutes les lignes sont expliquées, l’avertissement disparaît', () => {
    for (const symbol of ['FEMY', 'NAII']) {
      expect(fixture[symbol].data.director_compensation.rows_off_total).toBe(servies(symbol).length);
      const vue = section(fixture[symbol]);
      expect(horsTotal()).toBeNull();
      vue.unmount();
    }
  });

  it('ARCT : aucun montant à part, la ligne hors total reste dite', () => {
    expect(fixture.ARCT.data.director_compensation.rows_off_total).toBe(1);
    expect(servies('ARCT').every((row) => row.unclassified === null)).toBe(true);
    section(fixture.ARCT);
    expect(horsTotal().textContent).toMatch(/^Sur 1 ligne,/);
  });

  it('EOG : rien à ajouter, rien d’affiché', () => {
    const vue = section(fixture.EOG);
    expect(lignes(vue)).toHaveLength(servies('EOG').length);
    expect(screen.queryByText(UNCLASSIFIED_NOTE)).toBeNull();
    expect(horsTotal()).toBeNull();
  });

  it('un back qui ne sert pas le champ : l’avertissement reste entier', () => {
    const lignesAncienne = ancienne.PRK.data.director_compensation.rows;
    expect(lignesAncienne.every((row) => row.unclassified === undefined)).toBe(true);
    section(ancienne.PRK);
    expect(screen.queryByText(UNCLASSIFIED_NOTE)).toBeNull();
  });
});
