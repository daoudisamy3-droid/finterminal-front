import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import { ValuationBandsBlock } from '../src/components/valuation/RelativeValuationBlocks';
import { valuationBandsView } from '../src/utils/valuation';
import fixture from '../scripts/fixtures/multiple_douze_mois_2026_12_20.json';
import avantD228 from '../scripts/fixtures/postes_manquants_2026_12_20.json';

globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

const monter =(corps) => render(<ValuationBandsBlock view={valuationBandsView(corps)} />).container;
const points = (corps, cle) =>
  [...monter(corps).querySelectorAll(`[data-band="${cle}"] [data-point]`)].map((n) => n.textContent);
const copie = (corps) => JSON.parse(JSON.stringify(corps));

describe('F153 : le multiple sur douze mois à côté de celui de l’exercice', () => {
  it('EOG : les deux multiples, chacun nommé et avec son percentile', () => {
    const [exercice, douzeMois, ...reste] = points(fixture.EOG, 'pe');
    expect(reste).toEqual([]);
    expect(exercice).toContain('Exercice 2025');
    expect(exercice).toContain('15,51');
    expect(exercice).toContain('43,8 % de son propre historique');
    expect(douzeMois).toContain('Douze mois au 30/09/2026');
    expect(douzeMois).toContain('9,43');
    expect(douzeMois).toContain('12,5 % de son propre historique');
  });

  it('GOOGL : un percentile mesuré à zéro s’écrit, il ne disparaît pas', () => {
    const [exercice, douzeMois] = points(fixture.GOOGL, 'pe');
    expect(exercice).toContain('50,0 %');
    expect(douzeMois).toContain('14,49');
    expect(douzeMois).toContain('0,0 % de son propre historique');
  });

  it('P/B : un seul point, il n’a pas de flux à reporter sur douze mois', () => {
    expect(points(fixture.EOG, 'pb')).toHaveLength(1);
    expect(monter(fixture.EOG).textContent).not.toContain('trailing');
  });

  it('CRWD : comptes retraités, la raison est en français et propre aux douze mois', () => {
    const [exercice, douzeMois] = points(fixture.CRWD, 'pe');
    expect(exercice).toContain('Résultat net nul ou négatif');
    expect(douzeMois).toContain('—');
    expect(douzeMois).toContain('corrigé');
    expect(douzeMois).not.toContain('percentile');
  });

  it('RIO : sans capitalisation, la cause est dite une fois, aucun poste accusé', () => {
    expect(fixture.RIO.data.bands.pe.ttm_reason).toBeTruthy();
    expect(points(fixture.RIO, 'pe')).toHaveLength(1);
  });

  it.each(['EOG','GOOGL', 'CRWD', 'JPM', 'NAVN', 'RIO'])('%s : aucun code brut à l’écran', (s) => {
    const corps = fixture[s];
    const texte = monter(corps).textContent;
    Object.values(corps.data.bands).forEach((b) => {
      if (b.ttm_reason) expect(texte).not.toContain(b.ttm_reason);
    });
    expect(texte).not.toContain('Raison servie');
  });

  it('toutes les raisons propres aux douze mois ont leur phrase', () => {
    [
      'no_fiscal_year_value',
      'not_us_gaap_usd',
      'latest_interim_not_published_under_same_tag',
      'prior_year_to_date_not_in_same_filing',
      'prior_year_to_date_restated',
      'year_to_date_at_a_thousand_scale',
      'trailing_window_not_available',
      'trailing_window_too_old',
      'missing_inputs',
    ].forEach((code) => {
      const corps = copie(fixture.EOG);
      Object.assign(corps.data.bands.pe, { ttm: null, ttm_reason: code });
      const { ttm } = valuationBandsView(corps).bands[0];
      expect(ttm.text).toBe('—');
      expect(ttm.reason).toBeTruthy();
      expect(ttm.reason).not.toContain(code);
    });
  });

  it('une raison inconnue garde son code', () => {
    const corps = copie(fixture.EOG);
    Object.assign(corps.data.bands.pe, { ttm: null, ttm_reason: 'raison_neuve' });
    expect(points(corps, 'pe')[1]).toContain('raison_neuve');
  });

  it('serveur d’avant D228 : l’exercice seul, aucun tiret de plus', () => {
    expect(points(avantD228.XOM.bands, 'pe')).toHaveLength(1);
    expect(monter(avantD228.XOM.bands).textContent).not.toContain('Douze mois');
  });
});
