// F191 : Fiche ticker › Synthèse, les ratios des filtres charia MSCI et S&P
// sous la carte halal (décision de Daoudi, ticket back #1557 : « les ratios,
// les seuils et les données manquantes, sans aucun verdict »). Le hook est
// simulé sur les corps de la VRAIE route (`shariah_ratios_2026_12_31.json`).
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import FX from '../scripts/fixtures/shariah_ratios_2026_12_31.json';

const { state } = vi.hoisted(() => ({ state: { query: null } }));

vi.mock('../src/hooks/useTickerShariahRatios', () => ({
  useTickerShariahRatios: () => state.query,
}));

import ShariahRatiosCard from '../src/components/halal/ShariahRatiosCard';

const okq = (data) => ({ data, isLoading: false, isError: false, error: null });
const errq = (status) => ({ data: undefined, isLoading: false, isError: true, error: { response: { status } } });
const text = () => screen.getByTestId('ratios-charia').textContent.replace(/\s+/g, ' ');
const side = (name) => screen.getByRole('region', { name: new RegExp(name) });
// Aucune clé du back ne doit atteindre l'écran.
const RAW_KEYS = /value_pct|at_or_below|below_maximum|statement_and_quote|fewer_than_36|input_not_served|interest_income_not_served|total_assets/;
const VERDICT = /\bconforme\b|\bhalal\b|\bharam\b|\bvalidé\b|\bexclu\b/i;

beforeEach(() => {
  state.query = okq(FX.EOG.body);
});

describe('Ratios des filtres charia — le bloc', () => {
  it('EOG : deux blocs côte à côte, chaque ratio avec son seuil, sa page et la lecture servie', () => {
    render(<ShariahRatiosCard symbol="EOG" />);
    const msci = within(side('MSCI Islamic')).getByText('Dette totale / actif total').closest('li').textContent;
    expect(msci.replace(/\s/g, ' ')).toContain('16,23 %');
    expect(msci).toContain('seuil 33,33 %');
    expect(msci).toContain('p. 7');
    expect(msci).toContain("MSCI : sous la marge d'entrée, ou égal");
    const sp = within(side('S&P Shariah')).getByText('Dette / capitalisation moyenne').closest('li').textContent;
    expect(sp.replace(/\s/g, ' ')).toContain('12,03 %');
    expect(sp).toContain('maximum 30 %');
    expect(sp).toContain('S&P : sous le maximum');
    // Les ratios MSCI ne sont pas dans le bloc S&P, et inversement.
    expect(side('S&P Shariah').textContent).not.toContain('actif total');
    expect(side('MSCI Islamic').textContent).not.toContain('capitalisation moyenne');
  });

  it('EOG : la fenêtre S&P, la note sur la dette et la part des intérêts, telles que servies', () => {
    render(<ShariahRatiosCard symbol="EOG" />);
    expect(text()).toContain('déc. 2023 à nov. 2026');
    expect(text()).toContain('36 mois avec une valeur sur 36');
    expect(text()).toContain(FX.EOG.body.data.inputs.debt_line_note);
    expect(text()).toContain('0,92 %');
    expect(text()).toContain(FX.EOG.body.data.interest_income_share.note);
    expect(text()).toContain('Ce que ce bloc ne calcule pas');
    expect(text()).toContain('exercice clos le 31/12/2025');
  });

  it('aucun statut d’ensemble, aucune teinte, aucune clé brute', () => {
    const { container } = render(<ShariahRatiosCard symbol="TMDX" />);
    state.query = okq(FX.TMDX.body);
    expect(text()).not.toMatch(VERDICT);
    expect(text()).not.toMatch(RAW_KEYS);
    expect(container.innerHTML).not.toMatch(/semantic-(positive|negative)|text-(green|red)-/);
  });

  it('TMDX : au-delà de la zone de sortie MSCI et sous le maximum S&P, les deux lectures sans arbitrage', () => {
    state.query = okq(FX.TMDX.body);
    render(<ShariahRatiosCard symbol="TMDX" />);
    expect(side('MSCI Islamic').textContent).toContain('MSCI : au-delà de la zone de sortie');
    expect(side('S&P Shariah').textContent).toContain('S&P : sous le maximum');
    expect(text()).toContain('produits d’intérêts non servis par la source');
    expect(text()).not.toMatch(VERDICT);
  });

  it('NVO (ADR) : S&P vide, les deux devises servies dites, jamais « non conforme »', () => {
    state.query = okq(FX.NVO.body);
    render(<ShariahRatiosCard symbol="NVO" />);
    const sp = side('S&P Shariah').textContent;
    expect(sp).toContain('comptes en DKK, capitalisation en USD : aucune conversion n’est faite');
    expect(sp).toContain('—');
    expect(text()).toContain('Une case « — » est une donnée inconnue, jamais une non-conformité.');
    expect(text()).not.toMatch(RAW_KEYS);
  });

  it('CRWV : coté depuis moins de 36 mois, la raison et la première clôture', () => {
    state.query = okq(FX.CRWV.body);
    render(<ShariahRatiosCard symbol="CRWV" />);
    const sp = side('S&P Shariah').textContent;
    expect(sp).toContain('coté depuis moins de 36 mois');
    expect(sp).toContain('première clôture mensuelle : avr. 2025');
    expect(sp).toContain(FX.CRWV.body.data.sp.young_listing_note);
    expect(side('MSCI Islamic').textContent.replace(/\s/g, ' ')).toContain('60,49 %');
  });

  it('les quatre états : chargement, Yahoo muet, symbole inconnu, corps illisible', () => {
    state.query = { data: undefined, isLoading: true, isError: false, error: null };
    const { rerender } = render(<ShariahRatiosCard symbol="EOG" />);
    expect(text()).not.toContain('%');

    state.query = errq(FX.YAHOO_MUET.http_status);
    rerender(<ShariahRatiosCard symbol="EOG" />);
    expect(text()).toContain('aucun ratio n’est calculé sur une lecture partielle');

    state.query = errq(FX.ZZZZQ.http_status);
    rerender(<ShariahRatiosCard symbol="ZZZZQ" />);
    expect(text()).toContain('Symbole inconnu de la source des comptes');

    state.query = okq({ source: 'yfinance', data: { shape_version: 1 } });
    rerender(<ShariahRatiosCard symbol="EOG" />);
    expect(text()).toContain('Réponse illisible');
  });
});
