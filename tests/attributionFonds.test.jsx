// F172 : d'où vient la variation de valeur du livre fictif (`/fund/attribution`,
// back S3-1), sous les lignes du livre. Rendu sur la fixture de la VRAIE route
// (`scripts/fixtures/fund_attribution_2026_12_29.json`, symboles fictifs, fixing
// BCE simulé qui bouge), produite par `gen_fund_attribution_2026_12_29.py`.
import { describe, it, expect, afterEach, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { render, screen, cleanup, within } from '@testing-library/react';
import FundPage from '../src/pages/FundPage';
import { attributionView, closureText, unavailableText } from '../src/utils/fundAttribution';

let query;
vi.mock('../src/hooks/useFundBook', () => ({
  useFundAttribution: () => query,
  useFundBook: () => ({ isLoading: true }),
  useFundScorecard: () => ({ isLoading: true }),
  useFundProposals: () => ({ isLoading: true }),
  useFundCommittee: () => ({ isLoading: true }),
  useFundCommitteeScores: () => ({ isLoading: true }),
  useFundCommitteeRanking: () => ({ isLoading: true }),
}));

const FX = JSON.parse(
  readFileSync(join(__dirname, '..', 'scripts', 'fixtures', 'fund_attribution_2026_12_29.json'), 'utf8')
);
const clone = (o) => JSON.parse(JSON.stringify(o));
// Les montants portent des espaces insécables : on lit le texte à espaces simples.
const flat = (s) => s.replace(/[\s\u00a0\u202f]+/g, ' ');

function renderBody(body, state = {}) {
  query = { isLoading: false, isError: false, data: body, ...state };
  return render(<FundPage panel="livre" />);
}
const section = () => screen.getByRole('region', { name: 'D’où vient la variation de valeur' });
const rows = () => within(section()).getAllByRole('row').map((r) => flat(r.textContent));

afterEach(cleanup);

describe('Fonds › Livre — d’où vient la variation de valeur', () => {
  it('la fixture vient de la vraie route, avec un change qui bouge', () => {
    expect(FX.lignes.source).toBe('fund_attribution');
    expect(FX.lignes.data.lines.map((l) => l.symbol)).toEqual(['EXA', 'EXE.PA']);
    expect(FX.lignes.data.totals.fx_effect_eur).not.toBe(0);
  });

  it('deux effets par ligne, dans l’ordre servi, sans teinte', () => {
    renderBody(FX.lignes);
    const r = rows();
    expect(r[1]).toContain('EXA');
    expect(r[1]).toContain('USD');
    expect(r[1]).toContain('4 / 5');
    expect(r[1]).toContain('du 09/11/2026 au 13/11/2026');
    expect(r[1]).toContain('+109,49 €');
    expect(r[1]).toContain('+19,99 €');
    expect(r[1]).toContain('+129,47 €');
    expect(section().innerHTML).not.toMatch(/semantic-(positive|negative)/);
  });

  it('une ligne en euros : effet de change SERVI à zéro, affiché comme une mesure', () => {
    renderBody(FX.lignes);
    const euro = rows().find((t) => t.includes('EXE.PA'));
    expect(euro).toContain('EUR');
    expect(euro).toContain('+30,00 €');
    expect(euro).toContain('0,00 €');
    expect(euro).not.toContain('—');
  });

  it('les totaux servis, et les séances non décomposées comptées avec leur raison', () => {
    renderBody(FX.lignes);
    const text = flat(section().textContent);
    expect(text).toContain('+159,47 €');
    expect(text).toContain('+139,49 €');
    expect(text).toContain('8 / 10');
    expect(text).toContain('calculée au 28/12/2026');
    expect(text).toContain('Non décomposée — 1 séance : première séance de la ligne, rien à quoi la comparer.');
    expect(text).toContain('Contrôle : sur chaque séance décomposée, effet du cours + effet du change = variation.');
    expect(text).toContain('rangée dans l’effet du change');
  });

  it('un contrôle en échec se dit, sur la ligne et au total', () => {
    const body = clone(FX.lignes);
    body.data.totals.all_close = false;
    body.data.totals.max_abs_residual_eur = 0.012;
    body.data.lines[0].summary.all_close = false;
    body.data.lines[0].summary.max_abs_residual_eur = 0.012;
    renderBody(body);
    const text = flat(section().textContent);
    expect(text.match(/Contrôle en échec/g)).toHaveLength(2);
    expect(text).toContain('écart maximal 1,20e-2 €');
    expect(text).toContain('pas un effet de marché');
  });

  it('livre sans ligne valorisée : une phrase, aucun tableau', () => {
    renderBody(FX.vide);
    expect(section().textContent).toContain('Aucune ligne valorisée');
    expect(within(section()).queryByRole('table')).toBeNull();
  });

  it('base injoignable : dit, jamais « aucune ligne »', () => {
    renderBody(FX.unreachable);
    expect(section().textContent).toContain('Base du livre injoignable');
    expect(section().textContent).not.toContain('Aucune ligne valorisée');
  });

  it('chargement, erreur, forme illisible', () => {
    expect(attributionView(undefined, { isLoading: true }).state).toBe('pending');
    expect(attributionView(undefined, { isError: true }).state).toBe('failed');
    const body = clone(FX.lignes);
    body.data.lines = null;
    expect(attributionView(body).state).toBe('malformed');
    renderBody(body);
    expect(section().textContent).toContain('Réponse illisible');
  });

  it('raison inconnue : son code ; raison absente : dite absente', () => {
    expect(unavailableText([{ reason: 'raison_neuve' }, { reason: null }])).toBe(
      'Non décomposées — 1 séance : raison_neuve ; 1 séance : raison non servie.'
    );
    expect(unavailableText([])).toBeNull();
  });

  it('rien décomposé : aucun contrôle affirmé', () => {
    expect(closureText(FX.vide.data.totals)).toBeNull();
  });
});
