/**
 * F183 — un taux, un taux réel ou un écart de crédit en détail, au clic dans
 * Macro › Taux. Fixture de la vraie route : `gen_macro_series_detail_2026_12_30.py`
 * (`/macro/us/series/{clé}/detail`, back #1510, vrai `FredClient` sur l'export
 * public de FRED) ; les groupes et la courbe sont les corps de production du
 * 2026-09-17 (`macro_extended_2026_09_17.json`, `macro_curve_2026_09_17.json`).
 */
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import CurveSection from '../src/components/macro/CurveSection';
import ExtendedGroupSection from '../src/components/macro/ExtendedGroupSection';
import { fetchMacroCurve, fetchMacroExtendedGroup, fetchMacroSeriesDetail } from '../src/lib/api';
import { chartPoints, detailKeyOf, seriesDetailView, signedPoints } from '../src/utils/macroSeriesDetail';
import detail from '../scripts/fixtures/macro_series_detail_2026_12_30.json';
import ext from '../scripts/fixtures/macro_extended_2026_09_17.json';
import curve from '../scripts/fixtures/macro_curve_2026_09_17.json';

vi.mock('../src/lib/api', async (importOriginal) => ({
  ...(await importOriginal()),
  fetchMacroCurve: vi.fn(),
  fetchMacroExtendedGroup: vi.fn(),
  fetchMacroSeriesDetail: vi.fn(),
}));

// jsdom n'a pas de ResizeObserver ; recharts en pose un sur son conteneur.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

function Address() {
  return <output data-testid="adresse">{useLocation().search}</output>;
}

function open(ui, address = '/macro/taux') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[address]}>
        {ui}
        <Address />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

const credit = <ExtendedGroupSection id="credit" group="credit" title="Crédit" visible columns={4} />;
const reels = <ExtendedGroupSection id="taux-reels" group="real_rates" title="Taux réels" visible columns={3} />;
const matieres = <ExtendedGroupSection id="matieres" group="commodities" title="Matières premières" visible columns={3} />;
const courbe = <CurveSection id="courbe" title="Courbe des taux" visible />;

beforeEach(() => {
  fetchMacroExtendedGroup.mockImplementation(async (group) => ext[group]);
  fetchMacroCurve.mockResolvedValue(curve.latest);
  fetchMacroSeriesDetail.mockImplementation(async (key) => detail[key]);
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('F183 — la vue, sur la réponse de la vraie route', () => {
  it('10 ans : les deux rangs côte à côte, chacun avec sa base', () => {
    const view = seriesDetailView(detail.TREASURY_10Y);
    expect(view.state).toBe('ready');
    expect(view.seriesId).toBe('DGS10');
    expect(view.lastValue).toBe('5,04 %');
    expect(view.lastDate).toBe('28/12/2026');
    expect(view.percentile.full.rank).toBe('46,7ᵉ centile');
    expect(view.percentile.full.base).toBe('sur tout l’historique, depuis le 02/01/1962 (16\u202f231 valeurs)');
    expect(view.percentile.recent.rank).toBe('98,8ᵉ centile');
    expect(view.percentile.recent.base).toContain('sur dix ans, depuis le 29/12/2016');
    expect(view.sampling).toContain('dernière séance de chaque semaine');
  });

  it('les variations sont en points, datées, jamais en %', () => {
    const view = seriesDetailView(detail.TREASURY_10Y);
    expect(view.changeInPoints).toBe(true);
    expect(view.changes.map((c) => c.text)).toEqual(['+0,10 pt', '-0,20 pt', '+0,90 pt', '+3,55 pt', '+2,53 pt']);
    expect(view.changes[0].since).toBe('depuis le 27/11/2026 (4,94 %)');
    for (const c of view.changes) expect(c.text).not.toContain('%');
    expect(view.extremes.max).toEqual({ value: '15,84 %', date: 'le 30/09/1981' });
    expect(view.extremes.min).toEqual({ value: '0,52 %', date: 'le 04/08/2020' });
  });

  it('une variation nulle à l’arrondi n’a pas de signe', () => {
    expect(signedPoints(0.001)).toBe('0,00 pt');
    expect(signedPoints(-0.001)).toBe('0,00 pt');
    expect(signedPoints(null)).toBe('—');
  });

  it('20 ans : le trou de 1986 à 1993 est nommé et la courbe s’interrompt', () => {
    const view = seriesDetailView(detail.TREASURY_20Y);
    expect(view.gaps).toHaveLength(1);
    expect(view.gaps[0].text).toBe(
      'Du 31/12/1986 au 01/10/1993 (2\u202f466 jours) : aucune valeur publiée, la courbe s’interrompt.'
    );
    const hole = view.points.findIndex((p) => p.value === null);
    expect(hole).toBeGreaterThan(0);
    expect(view.points[hole - 1].date <= '1986-12-31').toBe(true);
    expect(view.points[hole + 1].date >= '1993-10-01').toBe(true);
    expect(view.points.filter((p) => p.value === null)).toHaveLength(1);
    // Sans trou servi, aucun point vide inventé.
    expect(chartPoints(detail.TREASURY_10Y.data.points, []).some((p) => p.value === null)).toBe(false);
  });

  it('10 ans − 2 ans : épisodes datés, récession suivante et délai servis, aucune moyenne', () => {
    const view = seriesDetailView(detail.SPREAD_10Y_2Y);
    expect(view.unit).toBe('percentage_points');
    expect(view.lastValue).toBe('0,22 pt');
    const e = view.episodes;
    expect(e.rule).toContain('44 suites de séances sous zéro, regroupées en 14 épisodes');
    expect(e.items).toHaveLength(10);
    expect(e.items[0]).toMatchObject({ start: '18/08/1978', end: '01/05/1980', next: 'févr. 1980, 18 mois après le début' });
    const r1981 = e.items.find((i) => i.start === '28/12/1981');
    expect(r1981.duringRecession).toBe(true);
    expect(r1981.next).toBe('août 1990, 104 mois après le début');
    const last = e.items[e.items.length - 1];
    expect(last.start).toBe('06/07/2022');
    expect(last.next).toBe('aucun début de récession jusqu’en nov. 2026, dernier mois lu');
    expect(e.note).toBe(detail.SPREAD_10Y_2Y.data.episodes_below_zero.note);
  });

  it('USREC muette : les épisodes restent, la colonne dit qu’elle n’a pas été lue', () => {
    const e = seriesDetailView(detail.USREC_MUET).episodes;
    expect(e.recessionsMissing).toContain('ce n’est pas une absence de récession');
    expect(e.items.every((i) => i.next === 'récessions non lues')).toBe(true);
  });

  it('moyenne mensuelle longue : bloc à part, avant la série quotidienne', () => {
    const m = seriesDetailView(detail.TREASURY_10Y).monthlyLong;
    expect(m.state).toBe('ready');
    expect(m.seriesIds).toEqual(['GS10']);
    expect(m.firstMonth).toBe('avr. 1953');
    expect(m.lastMonth).toBe('déc. 1961');
    expect(m.months).toBe('105');
    expect(m.note).toBe(detail.TREASURY_10Y.data.monthly_long.note);
    const muet = seriesDetailView(detail.MENSUEL_MUET).monthlyLong;
    expect(muet.state).toBe('none');
    expect(muet.reason).toContain('absent de cette réponse, pas vide');
  });

  it('taux réel 10 ans : le calcul approché est nommé « calcul », pas « taux réel »', () => {
    const a = seriesDetailView(detail.TIPS_10Y).approxRealRate;
    expect(a.label).toBe('10 ans moins inflation sur un an, calcul');
    expect(a.seriesIds).toEqual(['GS10', 'CPIAUCSL']);
    expect(a.months).toBe('882');
    expect(a.note.startsWith('CALCUL, pas un taux réel')).toBe(true);
    expect(seriesDetailView(detail.TREASURY_10Y).approxRealRate).toBeNull();
  });

  it('série ICE : sa note de licence et son premier point servi ; un seul rang', () => {
    const view = seriesDetailView(detail.HIGH_YIELD_SPREAD);
    expect(view.note).toBe(detail.HIGH_YIELD_SPREAD.data.note);
    expect(view.note).toContain('licence ICE');
    expect(view.firstDate).toBe('31/12/2023');
    expect(view.percentile.recent).toBeNull();
    expect(view.percentile.recentMissing).toContain('pas de second rang');
    expect(view.changes[3]).toMatchObject({ text: '—', since: 'historique trop court pour cet horizon' });
  });

  it('trimestrielle : dates au trimestre, courbe sur toutes les valeurs', () => {
    const view = seriesDetailView(detail.SLOOS_CI_LARGE);
    expect(view.lastDate).toBe('T4 2026');
    expect(view.changes[2].since).toBe('depuis T4 2025 (6,50 %)');
    expect(view.sampling).toBe('courbe : toutes les valeurs publiées');
  });

  it('sans série : la raison servie, jamais un zéro', () => {
    expect(seriesDetailView(detail.SANS_CLE).reasonLabel).toContain('clé FRED n’est pas configurée');
    expect(seriesDetailView(detail.SERIE_MUETTE)).toMatchObject({ state: 'none', reason: 'source_unavailable' });
    expect(seriesDetailView({ source: 'none', data: null, unavailable_reason: 'autre' }).reasonLabel).toBeNull();
    expect(seriesDetailView(undefined, { isError: true }).state).toBe('failed');
    expect(seriesDetailView(undefined, { isLoading: true }).state).toBe('pending');
  });

  it('seules les clés des groupes servis partent au back', () => {
    expect(detailKeyOf('tips_10y', 'real_rates')).toBe('TIPS_10Y');
    // F184 (back R89-5b) ouvre le stress ; les matières premières restent
    // hors de la route (des prix, servis par la vue d'un contrat).
    expect(detailKeyOf('wti_spot', 'commodities')).toBeNull();
    // Les 37 clés valides de la route sont exactement celles des trois groupes.
    const valid = detail.HORS_PANNEAU.detail.valid_keys;
    const fromGroups = ['rates', 'real_rates', 'credit'].flatMap((g) => Object.keys(ext[g].data[g].indicators));
    expect(valid).toHaveLength(37);
    for (const k of fromGroups) expect(valid).toContain(detailKeyOf(k, 'rates'));
  });
});

describe('F183 — dans Macro › Taux', () => {
  it('crédit : rien n’est lu avant le clic ; le nom ouvre le détail et écrit l’adresse', async () => {
    open(credit);
    const name = await screen.findByRole('button', { name: 'Moody’s Baa' });
    expect(fetchMacroSeriesDetail).not.toHaveBeenCalled();
    fireEvent.click(name);
    expect(await screen.findByText('Moody’s Baa en détail')).toBeTruthy();
    expect(fetchMacroSeriesDetail).toHaveBeenCalledWith('MOODYS_BAA');
    expect(screen.getByTestId('adresse').textContent).toBe('?serie=MOODYS_BAA');
    fireEvent.click(screen.getByRole('button', { name: 'Fermer' }));
    expect(screen.queryByText('Moody’s Baa en détail')).toBeNull();
    expect(screen.getByTestId('adresse').textContent).toBe('');
  });

  it('un lien rouvre la série ; le bloc mensuel muet le dit', async () => {
    fetchMacroSeriesDetail.mockResolvedValue(detail.MENSUEL_MUET);
    open(credit, '/macro/taux?serie=MOODYS_BAA');
    expect(await screen.findByText(/absent de cette réponse, pas vide/)).toBeTruthy();
    expect(screen.getByText('98,7ᵉ centile')).toBeTruthy();
  });

  it('taux réels : les deux rangs et le calcul à part, sans mot de jugement', async () => {
    open(reels, '/macro/taux?serie=TIPS_10Y');
    const section = await screen.findByRole('region', { name: 'Détail de la série Taux réel 10 ans' });
    expect(await within(section).findByText('99,4ᵉ centile')).toBeTruthy();
    expect(within(section).getByText('99,2ᵉ centile')).toBeTruthy();
    expect(within(section).getAllByText(/10 ans moins inflation sur un an, calcul/).length).toBeGreaterThan(0);
    expect(section.textContent).not.toMatch(/signal|achat|vente|cher|risqué|prévision de récession|en moyenne/i);
  });

  it('une clé d’une autre section, ou inventée, ne part pas au back', async () => {
    open(reels, '/macro/taux?serie=MOODYS_BAA');
    await screen.findByRole('button', { name: 'Taux réel 10 ans' });
    expect(fetchMacroSeriesDetail).not.toHaveBeenCalled();
    cleanup();
    // F184 : les matières premières n'ont pas de détail ici, leur nom n'est pas un bouton.
    open(matieres, '/macro/energie-matieres?serie=WTI_SPOT');
    await screen.findByText('Pétrole WTI');
    expect(screen.queryByRole('button', { name: 'Pétrole WTI' })).toBeNull();
    expect(fetchMacroSeriesDetail).not.toHaveBeenCalled();
  });

  it('courbe : les maturités sans tuile s’ouvrent par la ligne de boutons ; épisodes datés sous l’écart', async () => {
    open(courbe);
    const picker = await screen.findByRole('group', { name: 'Séries à ouvrir en détail' });
    fireEvent.click(within(picker).getByRole('button', { name: '10 ans' }));
    expect(await screen.findByText('10 ans en détail')).toBeTruthy();
    expect(fetchMacroSeriesDetail).toHaveBeenCalledWith('TREASURY_10Y');
    expect(await screen.findByText('46,7ᵉ centile')).toBeTruthy();
    expect(screen.getByText('98,8ᵉ centile')).toBeTruthy();
    cleanup();
    open(courbe, '/macro/taux?serie=SPREAD_10Y_2Y');
    const table = await screen.findByRole('table', { name: 'Épisodes sous zéro' });
    expect(within(table).getAllByRole('row')).toHaveLength(11);
    expect(table.textContent).toContain('aucun début de récession jusqu’en nov. 2026, dernier mois lu');
  });
});
