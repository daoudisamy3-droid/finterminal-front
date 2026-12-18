import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import PayVsPerformanceChart from '../src/components/governance/PayVsPerformanceChart';
import { extractGovernance } from '../src/utils/tickerData';
import { withheldView, yearsText } from '../src/utils/scaleErrors';
import fixture from '../scripts/fixtures/governance_echelle_2026_12_18.json';
import unite from '../scripts/fixtures/governance_unite_2026_12_18.json';
import ancienne from '../scripts/fixtures/governance_hors_total_2026_12_18.json';

// recharts l'exige au montage, jsdom ne l'a pas.
vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });

const bloc = (reponse) => {
  const g = extractGovernance(reponse);
  return render(
    <PayVsPerformanceChart
      payVsPerformance={g.payVsPerformance}
      payTableServed={g.executiveCompensation.rows.some((r) => r.total != null)}
    />
  );
};

const phrase = () => screen.queryByText(/à une échelle ou dans une unité fausse/);
const renvoi = () => screen.queryByText(/tableau des dirigeants ci-dessous/);
const trace = (vue) => vue.container.querySelector('.recharts-responsive-container');

describe('F142 : montants retirés pour échelle fausse', () => {
  it('LMAT : tout est retiré, la phrase remplace le graphique', () => {
    const vue = bloc(fixture.LMAT);
    expect(phrase().textContent).toContain(
      'rémunération attribuée, rémunération effectivement versée et TSR (2021 à 2025)'
    );
    expect(renvoi()).toBeTruthy();
    expect(trace(vue)).toBeNull();
  });

  it('SMR : le graphique reste, chaque grandeur porte ses années', () => {
    const vue = bloc(fixture.SMR);
    expect(phrase().textContent).toContain(
      'rémunération effectivement versée (2025) ; TSR (2022 à 2025)'
    );
    expect(phrase().textContent).not.toContain('attribuée');
    // Le tableau des dirigeants porte la paie attribuée, jamais la versée.
    expect(renvoi()).toBeNull();
    expect(trace(vue)).toBeTruthy();
  });

  it('WOR : une année à plusieurs dirigeants retirée compte aussi', () => {
    expect(fixture.WOR.data.pay_vs_performance.years[3].scale_errors).toContain('peos');
    const vue = bloc(fixture.WOR);
    expect(phrase().textContent).toContain('(2022 à 2026)');
    expect(screen.queryByText('Années sans barre')).toBeNull();
    expect(trace(vue)).toBeNull();
  });

  it('EOG, et un back qui ne sert pas le champ : rien, graphique présent', () => {
    expect(ancienne.EOG.data.pay_vs_performance.years[0].scale_errors).toBeUndefined();
    for (const corps of [fixture.EOG, ancienne.EOG]) {
      const vue = bloc(corps);
      expect(phrase()).toBeNull();
      expect(trace(vue)).toBeTruthy();
      vue.unmount();
    }
  });

  it('F143 WLDN : rendements publiés en pourcentage, la paie reste', () => {
    const vue = bloc(unite.WLDN);
    const texte = phrase().textContent;
    expect(texte).toContain('TSR (');
    expect(texte).not.toContain('rémunération');
    // La paie attribuée est servie : pas de renvoi au tableau, le graphique reste.
    expect(renvoi()).toBeNull();
    expect(trace(vue)).toBeTruthy();
  });

  it('F143 SLQT : trois exercices sans rendement, la même phrase', () => {
    const vue = bloc(unite.SLQT);
    expect(phrase().textContent).toContain('TSR (2024 à 2026)');
    expect(trace(vue)).toBeTruthy();
  });

  it('F143 EOG : un rendement de 268 reste servi, aucune phrase', () => {
    const vue = bloc(unite.EOG);
    expect(phrase()).toBeNull();
    expect(trace(vue)).toBeTruthy();
  });

  it('un champ retiré que le graphique ne montre pas n’ajoute rien', () => {
    const years = [
      { fiscalYearEnd: '2024-12-31', peoTotalComp: 1, scaleErrors: ['peer_group_tsr'] },
    ];
    expect(withheldView({ years })).toEqual({ groups: [], payWithheld: false, nothingLeft: false });
  });

  it('des années qui ne se suivent pas sont énumérées', () => {
    expect(yearsText(['2021', '2023', '2024'])).toBe('2021, 2023, 2024');
    expect(yearsText(['2024', '2025'])).toBe('2024 et 2025');
  });
});
