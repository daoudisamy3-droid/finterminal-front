import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import TreasurySection from '../src/components/macro/TreasurySection';
import OfrSection from '../src/components/macro/OfrSection';
import { FORBIDDEN_LIQ_WORDS } from '../src/components/macro/liquiditeSourcesLabels';
import { changeText, ofrView, treasuryDebtView, treasuryInterestView, valueText } from '../src/utils/macroLiquidite';
// Réponses des deux routes RECONSTRUITES par le code des PR back #1449 et #1452
// sur leurs fixtures réelles (`scripts/fixtures/gen_macro_liquidite_2026_12_28.py`).
import FX from '../scripts/fixtures/macro_liquidite_2026_12_28.json';

vi.stubGlobal(
  'ResizeObserver',
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
);

const ok = (data) => ({ data, isLoading: false, isError: false });
let treasuryAnswers = {};
let ofrAnswers = {};
const asked = [];
vi.mock('../src/hooks/useMacroLiquidite', () => ({
  useMacroTreasury: (dataset, start, options) => {
    asked.push(['treasury', dataset, start ?? null, options.enabled]);
    return treasuryAnswers[dataset] ?? ok(FX.treasury[dataset === 'debt' ? 'debt_since_1997' : 'interest']);
  },
  useMacroOfr: (series, points, options) => {
    asked.push(['ofr', series, points, options.enabled]);
    return ofrAnswers[series ?? 'all'] ?? ok(FX.ofr.series);
  },
}));

const words = (text) => FORBIDDEN_LIQ_WORDS.filter((w) => new RegExp(`(^|[^\\p{L}])${w}([^\\p{L}]|$)`, 'iu').test(text));

describe('lecture pure des deux routes', () => {
  it('dette : trois séries, absences de 1997 servies null avec leur raison, jamais 0', () => {
    const v = treasuryDebtView(FX.treasury.debt_since_1997);
    expect(v.state).toBe('ready');
    const pub = v.indicators.find((i) => i.key === 'debt_held_public');
    expect(pub.missing.length).toBe(3);
    expect(pub.missing.every((p) => p.value === null && p.reason === 'published_null_by_source')).toBe(true);
    expect(pub.history.some((p) => p.value === 0)).toBe(false);
    const total = v.indicators.find((i) => i.key === 'debt_total');
    expect(total.valueText).toBe('40\u202f833,9 Md$');
    expect(total.dateText).toBe('au 23/12/2026');
  });

  it('intérêts : le total est marqué calculé par FinTerminal, sous-totaux par catégorie', () => {
    const v = treasuryInterestView(FX.treasury.interest);
    expect(v.computedByUs).toBe(true);
    expect(v.linesSummed).toBe(38);
    expect(v.indicators.map((i) => i.label)).toEqual([
      'Charge d’intérêts du mois — total calculé',
      'Intérêts — comptes de l’État (GAS)',
      'Intérêts — titres détenus par le public',
    ]);
    expect(v.indicators[0].sourceText).toContain('total calculé par FinTerminal');
  });

  it('raisons d’absence servies : écrites en clair', () => {
    expect(treasuryDebtView(FX.treasury.debt_no_rows).unavailableReasonLabel).toBe(
      'Pas encore de donnée : le premier chargement n’a pas tourné.'
    );
    expect(ofrView(FX.ofr.store_unreachable).unavailableReasonLabel).toContain('La base de FinTerminal n’a pas répondu');
  });

  it('OFR : 18 séries rangées en six groupes, repo préliminaire, trou du financement nommé', () => {
    const v = ofrView(FX.ofr.series);
    expect(v.groups.map((g) => [g.key, g.indicators.length])).toEqual([
      ['fsi', 1],
      ['fsi-categories', 5],
      ['fsi-regions', 3],
      ['repo', 6],
      ['mmf', 1],
      ['fpf', 2],
    ]);
    expect(v.groups.find((g) => g.key === 'repo').preliminary).toBe(true);
    const holed = ofrView(FX.ofr.series_funding_null).groups[1].indicators.find((i) => i.key === 'OFR_FSI_FUNDING');
    expect(holed.latestDate).toBe('2026-12-22');
    expect(holed.dateText).toContain('23/12/2026 : aucune valeur publiée');
  });

  it('unités : taux en points, dollars en Md$ et %, signe sur la valeur arrondie', () => {
    expect(changeText(4.2, 4.22, 'rate')).toBe('+0,02 pt');
    expect(changeText(-2.145, -2.255, 'index')).toBe('-0,110');
    expect(changeText(5, 5.0001, 'rate')).toBe('0,00 pt');
    expect(valueText(15.329, 'ratio')).toBe('15,33');
  });
});

describe('à l’écran', () => {
  it('Trésor : tuiles, total calculé dit, clic → vue détaillée avec période et statistiques', () => {
    treasuryAnswers = {};
    const { container } = render(<TreasurySection id="tresor-us" title="Trésor" visible />);
    const text = container.textContent;
    expect(text).toContain('Dette fédérale totale');
    expect(text).toContain('Source : Trésor américain (Fiscal Data)');
    expect(screen.getByTestId('interest-computed').textContent).toContain('AUCUN total');
    expect(words(text)).toEqual([]);

    fireEvent.click(screen.getByRole('button', { name: 'Dette détenue par le public : vue détaillée' }));
    expect(screen.getByTestId('detail-stats').textContent).toContain('Absences3 points sans valeur');
    expect(container.textContent).toContain('— (publiée vide par le Trésor)');
    fireEvent.click(screen.getByRole('button', { name: '4 ans' }));
    const last = asked.filter((a) => a[0] === 'treasury').at(-1);
    expect(last[1]).toBe('debt');
    expect(last[3]).toBe(true);
  });

  it('Trésor : une table vide ne devient jamais un zéro, l’autre jeu reste', () => {
    treasuryAnswers = { debt: ok(FX.treasury.debt_no_rows), interest: ok(FX.treasury.interest_store_unreachable) };
    const { container } = render(<TreasurySection id="tresor-us" title="Trésor" visible />);
    expect(container.textContent).toContain('Pas encore de donnée : le premier chargement n’a pas tourné.');
    expect(container.textContent).toContain('La base de FinTerminal n’a pas répondu');
    expect(container.textContent).not.toMatch(/\b0,0 Md\$/);
    treasuryAnswers = {};
  });

  it('OFR : FSI, préliminaire, aucune comparaison au NFCI ni mot de jugement', () => {
    ofrAnswers = {};
    const { container } = render(<OfrSection id="ofr" title="OFR" visible />);
    const text = container.textContent;
    for (const t of ['OFR FSI — indice', '-2,255', 'Préliminaire · ', 'Repo GCF — taux', '4,22 %', 'Office of Financial Research']) {
      expect(text).toContain(t);
    }
    // Les notes servies sont rendues verbatim (celle du Form PF nie un « signal ») :
    // le contrôle porte sur ce que l'écran écrit lui-même.
    const notes = FX.ofr.series.data.series.map((b) => b.note).filter(Boolean);
    const own = notes.reduce((acc, n) => acc.split(n).join(''), text);
    expect(words(own)).toEqual([]);
    expect(asked).toContainEqual(['ofr', null, 280, true]);
  });

  it('OFR : clic sur une tuile, puis une autre période demande la seule série', () => {
    ofrAnswers = {};
    render(<OfrSection id="ofr" title="OFR" visible />);
    fireEvent.click(screen.getByRole('button', { name: 'Hedge funds — levier (10 plus gros) : vue détaillée' }));
    expect(screen.getByTestId('served-note').textContent).toContain('Form PF');
    fireEvent.click(screen.getByRole('button', { name: '~5 ans' }));
    expect(asked.at(-1)).toEqual(['ofr', 'FPF-ALLQHF_GAVN10_LEVERAGERATIO_AVERAGE', 1300, true]);
  });

  it('OFR : table vide, puis section hors écran sans demande', () => {
    ofrAnswers = { all: ok(FX.ofr.no_rows) };
    expect(render(<OfrSection id="ofr" title="OFR" visible />).container.textContent).toContain(
      'Pas encore de donnée : le premier chargement n’a pas tourné.'
    );
    ofrAnswers = { all: { data: undefined, isLoading: false, isError: true } };
    expect(render(<OfrSection id="ofr" title="OFR" visible />).container.textContent).toContain('La requête n’a pas abouti');
    ofrAnswers = {};
    render(<OfrSection id="ofr" title="OFR" visible={false} />);
    expect(asked.at(-1)[3]).toBe(false);
  });
});
