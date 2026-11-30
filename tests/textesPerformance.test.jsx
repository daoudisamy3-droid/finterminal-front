// F47 — la carte Performance ne recopie plus les textes écrits pour la machine, sur
// le corps servi par la vraie route (portefeuille d'exemple).
import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import FX from '../scripts/fixtures/portfolio_contribution_2026_11_30.json';
import { portfolioPerformanceView } from '../src/utils/portfolioPerformance';

const state = vi.hoisted(() => ({ value: {} }));
vi.mock('../src/hooks/usePortfolioPerformance', () => ({
  usePortfolioPerformance: () => state.value,
}));

import PerformanceCard from '../src/components/portfolio/PerformanceCard';

const BODY = FX.content.body;

function show(body) {
  state.value = { isLoading: false, isError: false, data: portfolioPerformanceView(body) };
  const view = render(<PerformanceCard />);
  const toggle = screen.queryByRole('button', { name: /Hypothèses de calcul/ });
  if (toggle) fireEvent.click(toggle);
  return view;
}

describe('Portefeuille › Performance : aucun texte écrit pour la machine', () => {
  it('le corps servi porte bien des noms de champs et des chemins', () => {
    const served = [...BODY.assumptions, BODY.value_change.note, BODY.money_weighted.mirr_vs_xirr_note].join(' ');
    expect(served).toMatch(/`twr`/);
    expect(served).toContain('docs/phase0/');
    expect(served).toContain('/portfolio/history');
  });

  it('aucun nom de champ, aucune route, aucun chemin à l’écran', () => {
    const { container } = show(BODY);
    const text = container.textContent;
    expect(text).not.toMatch(/`|docs\/|\/portfolio\/|risk_free|mean_annual|mirr_vs|typed_portfolio|payload/);
  });

  it('garde les conventions et formules que ces textes étaient seuls à dire', () => {
    const { container } = show(BODY);
    const text = container.textContent;
    expect(screen.getByRole('button', { name: /Hypothèses de calcul \(11\)/ })).toBeTruthy();
    expect(text).toContain('La performance est le TWR.');
    expect(text).toContain('si les deux taux posés valaient le XIRR, le MIRR vaudrait le XIRR');
    expect(text).toContain('dividendes comptés à leur date de paiement saisie');
    expect(text).toContain('Annualisation par √252');
    expect(text).toContain(`Indice ${BODY.benchmark.symbol} en rendement total`);
    expect(text).toContain('Treynor = moyenne(r_p − rf) × 252 / β');
  });

  // F48 — la source des taux posés est un code servi (`estr`, `caller`).
  it('la source des taux s’écrit « €STR », jamais le code', () => {
    expect(BODY.money_weighted.mirr_finance_rate_source).toBe('estr');
    const text = show(BODY).container.textContent;
    expect(text).toMatch(/%\s·\s€STR/);
    expect(text).not.toMatch(/·\s*estr/);
  });

  it('un taux imposé ne montre pas son code, un code inconnu reste tel quel', () => {
    const text = show({
      ...BODY,
      money_weighted: {
        ...BODY.money_weighted,
        mirr_finance_rate_source: 'caller',
        mirr_finance_rate_overridden: true,
        mirr_reinvestment_rate: BODY.money_weighted.mirr_reinvestment_rate * 2,
        mirr_reinvestment_rate_source: 'sofr',
      },
    }).container.textContent;
    expect(text).toContain('imposé par l’appelant');
    expect(text).not.toContain('caller');
    expect(text).toMatch(/·\ssofr/);
  });

  it('une formule inconnue : aucune hypothèse décrite, une phrase', () => {
    show({ ...BODY, method: { ...BODY.method, formula: 'autre' } });
    expect(screen.queryByRole('button', { name: /Hypothèses de calcul/ })).toBeNull();
    expect(screen.getByText(/méthode de calcul que cet écran ne décrit pas/)).toBeTruthy();
  });
});
