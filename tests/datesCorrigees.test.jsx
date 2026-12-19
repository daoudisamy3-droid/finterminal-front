import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import PayVsPerformanceChart from '../src/components/governance/PayVsPerformanceChart';
import { extractGovernance } from '../src/utils/tickerData';
import { correctedDatesView } from '../src/utils/correctedDates';
import fixture from '../scripts/fixtures/governance_dates_corrigees_2026_12_19.json';

// recharts l'exige au montage, jsdom ne l'a pas.
vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });

const bloc = (reponse) => {
  const g = extractGovernance(reponse);
  return render(<PayVsPerformanceChart payVsPerformance={g.payVsPerformance} />);
};

const phrase = () => screen.queryByText(/Dates d’exercice corrigées/);

describe('F148 : dates d’exercice corrigées par le back', () => {
  it('HHS : chaque exercice dit sa vraie date et celle que la société a balisée', () => {
    bloc(fixture.HHS);
    const texte = phrase().textContent;
    expect(texte).toContain('exercice clos le 31/12/2023 (balisé : 31/12/2022)');
    expect(texte).toContain('exercice clos le 31/12/2025 (balisé : 31/12/2024)');
  });

  it('ESTC et AMSC : cinq exercices, dans l’ordre servi', () => {
    for (const [symbole, premiere] of [
      ['ESTC', 'exercice clos le 30/04/2022 (balisé : 30/04/2021)'],
      ['AMSC', 'exercice clos le 31/03/2022 (balisé : 31/03/2021)'],
    ]) {
      const vue = bloc(fixture[symbole]);
      const texte = phrase().textContent;
      expect(texte).toContain(premiere);
      expect(texte.match(/exercice clos le/g)).toHaveLength(5);
      vue.unmount();
    }
  });

  it('EOG : le champ est partout null, aucune phrase', () => {
    const years = fixture.EOG.data.pay_vs_performance.years;
    expect(years.every((y) => y.fiscal_year_end_tagged === null)).toBe(true);
    bloc(fixture.EOG);
    expect(phrase()).toBeNull();
  });

  it('une vraie date absente : rien d’écrit, jamais une date fausse', () => {
    const years = [
      { fiscalYearEnd: null, fiscalYearEndTagged: '2022-12-31' },
      { fiscalYearEnd: '2024-12-31', fiscalYearEndTagged: null },
    ];
    expect(correctedDatesView({ years })).toEqual({ items: [] });
  });

  it('un back qui ne sert pas le champ : rien', () => {
    expect(correctedDatesView({ years: [{ fiscalYearEnd: '2024-12-31' }] }).items).toEqual([]);
    expect(correctedDatesView(null).items).toEqual([]);
  });
});
