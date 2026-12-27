// F166 — macro : des écarts en points, deux PIB qui ne se comparent pas, des
// dates à la précision de leur période (audit d'affichage du 2026-12-25,
// constats Z4-1, Z4-3, Z1-4, Z4-4, Z4-10, Z1-13, Z1-14, Z6-7).
// Corps des VRAIES routes, gelés : `/macro/us/extended` et les deux tableaux de
// bord du 2026-09-17, `/markets/valuation-history` du 2026-09-18.
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import EXT from '../scripts/fixtures/macro_extended_2026_09_17.json';
import DASH from '../scripts/fixtures/macro_dashboards_2026_09_17.json';
import VAL from '../scripts/fixtures/valuation_history_trimmed_2026_09_18.json';

import { changeView, groupView, indicatorView, observationDateText } from '../src/utils/macroExtended.js';
import { DIFFERENCE_SERIES, displayUnit } from '../src/components/macro/extendedLabels.js';
import { gdpView } from '../src/components/macro/labels.js';
import { GdpCard } from '../src/components/macro/ActivityCard.jsx';
import { situationCards } from '../src/utils/macroSituation.js';
import { valuationHistoryView, valuationValueText } from '../src/utils/marketDiscovery.js';

const rates = EXT.rates.data.rates.indicators;
const credit = EXT.credit.data.credit.indicators;
const liquidity = EXT.liquidity.data.liquidity.indicators;
const cycle = EXT.cycle.data.cycle.indicators;

describe('Z4-1 — un écart de taux se lit en points', () => {
  it('les dix séries d’écart servies sont toutes en « percent » dans le gel', () => {
    const served = { ...rates, ...credit };
    for (const key of DIFFERENCE_SERIES) expect(served[key]?.unit, key).toBe('percent');
  });

  it('la tuile écrit « pt » sur la valeur, comme sur sa variation', () => {
    const v = indicatorView(rates.spread_10y_2y, 'spread_10y_2y');
    expect(v.valueText).toBe('0,27 pt');
    expect(v.unit).toBe('percentage_points');
    expect(v.changes[0].text).toBe('-0,11 pt');
    expect(indicatorView(credit.high_yield_spread, 'high_yield_spread').valueText).toBe('2,70 pt');
    expect(indicatorView(credit.baa_spread_10y, 'baa_spread_10y').valueText).toBe('1,48 pt');
  });

  it('un taux n’est pas requalifié : le 10 ans reste en %', () => {
    expect(indicatorView(rates.treasury_10y, 'treasury_10y').valueText).toMatch(/ %$/);
    expect(displayUnit('effr', 'percent')).toBe('percent');
  });

  it('seule une unité « percent » est requalifiée : une autre unité servie passe telle quelle', () => {
    expect(displayUnit('spread_10y_2y', 'percentage_points')).toBe('percentage_points');
    expect(displayUnit('spread_10y_2y', 'index')).toBe('index');
    expect(displayUnit('spread_10y_2y', undefined)).toBe(null);
  });

  it('le groupe crédit rend les huit écarts en points, le SLOOS (solde net en %) non', () => {
    const view = groupView(EXT.credit, 'credit');
    const byKey = Object.fromEntries(view.indicators.map((i) => [i.key, i]));
    for (const key of ['ig_oas', 'bbb_oas', 'high_yield_spread', 'ccc_oas', 'em_corp_oas', 'euro_hy_oas', 'aaa_spread_10y', 'baa_spread_10y']) {
      expect(byKey[key].valueText, key).toMatch(/ pt$/);
    }
    expect(byKey.sloos_ci_large.valueText).toBe('0,00 %');
  });
});

describe('Z4-4 — la date à la précision de la période', () => {
  it('trimestriel : SLOOS servi 2026-07-01 s’écrit T3 2026', () => {
    expect(indicatorView(credit.sloos_ci_large, 'sloos_ci_large').dateText).toBe('T3 2026');
  });
  it('mensuel : l’emploi servi 2026-08-01 s’écrit août 2026', () => {
    expect(indicatorView(cycle.nonfarm_payrolls, 'nonfarm_payrolls').dateText).toBe('août 2026');
  });
  it('quotidien : le jour reste', () => {
    expect(indicatorView(rates.spread_10y_2y, 'spread_10y_2y').dateText).toBe('16/09/2026');
  });
  it('les quatre trimestres, et une fréquence inconnue garde le jour', () => {
    expect(['01', '04', '07', '10'].map((m) => observationDateText(`2026-${m}-01`, 'quarterly'))).toEqual([
      'T1 2026', 'T2 2026', 'T3 2026', 'T4 2026',
    ]);
    expect(observationDateText('2026-10-01', undefined)).toBe('01/10/2026');
    expect(observationDateText(null, 'monthly')).toBe('—');
  });
});

describe('Z1-14 — une variation absolue garde l’unité de la série', () => {
  it('ON RRP sans pourcentage (référence à 0) : des Md$, pas des points', () => {
    // Le vrai corps de `rrp_on`, avec la seule différence que le back sert quand
    // la référence vaut 0 : `change_3mo_pct: null`.
    const entry = { ...liquidity.rrp_on, change_3mo_pct: null };
    const c = changeView(entry, '3mo');
    expect(c.text).toBe('-6,55 Md$');
    expect(c.isPoints).toBe(false);
  });
  it('avec un pourcentage servi, rien ne change', () => {
    expect(changeView(liquidity.rrp_on, '3mo').text).toBe('-95,96 %');
  });
  it('un taux (unité percent) reste en points', () => {
    expect(changeView(rates.treasury_10y, '3mo').isPoints).toBe(true);
  });
  it('une série binaire n’écrit pas « Oui » pour une variation', () => {
    expect(changeView(cycle.nber_recession, '3mo').text).toBe('0,00');
  });
});

describe('Z1-4 / Z4-3 — deux PIB, deux mesures', () => {
  const eu = DASH.eu.data.gdp_eur;
  const us = DASH.us.data.gdp;

  it('chaque PIB porte sa mesure, lue sur sa série', () => {
    expect(gdpView(eu).measure).toBe('sur un an');
    expect(gdpView(us).measure).toBe('trimestre annualisé');
  });

  it('la série BCE se reconnaît à sa forme : zone à 20 (gel) comme à 21 (production)', () => {
    expect(eu.series_id).toContain('.I9.');
    expect(gdpView({ ...eu, series_id: eu.series_id.replace('.I9.', '.I10.') }).measure).toBe('sur un an');
  });

  it('un trimestre s’écrit T1..T4, pas un mois', () => {
    expect(gdpView({ ...us, date: '2026-07-01' }).dateText).toBe('T3 2026');
  });

  it('une série inconnue garde son label servi, sans mesure devinée', () => {
    const v = gdpView({ value: 1, date: '2026-07-01', series_id: 'AUTRE', label: 'PIB, libellé servi' });
    expect(v.measure).toBe('PIB, libellé servi');
    expect(v.dateText).toBe('Juil 2026');
  });

  it('la carte affiche les deux mesures et dit qu’elles ne se comparent pas', () => {
    render(<GdpCard euEntry={eu} usEntry={us} />);
    expect(screen.getByText(/Zone Euro · sur un an/)).toBeTruthy();
    expect(screen.getByText(/États-Unis · trimestre annualisé/)).toBeTruthy();
    expect(screen.getByText(/ne se comparent pas directement/)).toBeTruthy();
  });
});

describe('Z4-10 — Fed Funds : une moyenne du mois', () => {
  it('le titre du bandeau le dit, et le label servi aussi', () => {
    const fed = situationCards(DASH.eu.data, DASH.us.data).find((c) => c.key === 'fed');
    expect(fed.label).toBe('Fed Funds, moyenne du mois');
    expect(DASH.us.data.fed_funds_rate.label).toMatch(/moyenne mensuelle/);
  });
});

describe('Z1-13 / Z6-7 — valorisation du marché : l’unité servie est affichée', () => {
  const view = valuationHistoryView(VAL);
  it('les rendements en %, CAPE et P/E en ×', () => {
    expect(view.series.SP500_DIVIDEND_YIELD.unit).toBe('percent');
    expect(valuationValueText(view.series.SP500_DIVIDEND_YIELD.current.value, 'percent')).toBe('1,06 %');
    expect(valuationValueText(view.series.SHILLER_CAPE.current.value, view.series.SHILLER_CAPE.unit)).toBe('40,99 ×');
  });
  it('unité inconnue : nombre nu ; valeur absente : tiret', () => {
    expect(valuationValueText(3.5, 'autre')).toBe('3,50');
    expect(valuationValueText(null, 'percent')).toBe('—');
  });
});
