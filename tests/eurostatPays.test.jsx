import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

// EUROPE PAR PAYS (Eurostat, back #1448), sur des réponses de la VRAIE route.
//
// `scripts/fixtures/macro_eurostat_2026_12_28.json` sort de `macro_eurostat`
// (`app/routes/macro.py` de la PR back) sur une base remplie par le vrai job à
// partir des réponses RÉELLES d'Eurostat du 2026-12-28 — générateur à côté.

const FIX = JSON.parse(
  readFileSync(join(__dirname, '..', 'scripts', 'fixtures', 'macro_eurostat_2026_12_28.json'), 'utf-8')
);

const hook = vi.fn();
vi.mock('../src/hooks/useMacroEurostat', () => ({ useMacroEurostat: (...a) => hook(...a) }));
vi.mock('../src/components/macro/Sparkline', () => ({ default: () => <span data-testid="sparkline" /> }));

import EurostatSection from '../src/components/macro/EurostatSection';
import {
  changeView,
  eurostatView,
  historyStats,
  periodText,
  previousPeriod,
  sortRows,
  startParam,
  tileView,
} from '../src/utils/macroEurostat';

// recharts mesure son conteneur ; jsdom n'a pas de ResizeObserver.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

const servi = (data) => ({ data, isLoading: false, isError: false });

describe('lecture pure', () => {
  it('chaque zone garde sa période, son code et son libellé servis ; EA20 et EA21 restent deux zones', () => {
    const v = eurostatView(FIX.latest.inflation, 'inflation');
    expect(v.state).toBe('ready');
    const byGeo = Object.fromEntries(v.rows.map((r) => [r.geo, r]));
    expect(Object.keys(byGeo).sort()).toEqual(['DE', 'EA20', 'EA21', 'FR', 'IT']);
    expect(byGeo.EA20.valueText).toBe('+3,6 %');
    expect(byGeo.EA21.valueText).toBe('+3,7 %');
    expect(byGeo.EA20.label).toBe('Euro area – 20 countries (2023-2025)');
    expect(byGeo.FR.periodText).toBe(periodText('2026-11'));
    expect(v.attribution).toBe('Source : Eurostat');
  });

  it('unités : chômage sans signe, PIB signé par trimestre, production en indice', () => {
    const une = eurostatView(FIX.latest.unemployment, 'unemployment');
    expect(une.rows.find((r) => r.geo === 'ES').valueText).toBe('10,3 %');
    const gdp = eurostatView(FIX.latest.gdp, 'gdp');
    const fr = gdp.rows.find((r) => r.geo === 'FR');
    expect(fr.valueText).toBe('-0,2 %');
    expect(fr.periodText).toBe('T3 2026');
    expect(gdp.rows.find((r) => r.geo === 'ES').statusText).toBe('provisoire');
    const ip = eurostatView(FIX.latest.industrial_production, 'industrial_production');
    expect(ip.rows.find((r) => r.geo === 'DE').valueText).toBe('89,4');
    expect(ip.rows.find((r) => r.geo === 'EA21').statusText).toBe('valeur imputée');
  });

  it('les deux absences servies sont dites en clair, jamais un zéro', () => {
    const empty = eurostatView(FIX.empty, 'inflation');
    expect(empty.state).toBe('unavailable');
    expect(empty.unavailableReasonLabel).toMatch(/premier chargement Eurostat n'a pas tourné/);
    const down = eurostatView(FIX.unreachable, 'gdp');
    expect(down.unavailableReasonLabel).toMatch(/injoignable/);
  });

  it('une zone absente du jeu est nommée', () => {
    const v = eurostatView(FIX.unknown_zone, 'unemployment');
    expect(v.unknownGeos).toEqual(['EA20']);
    expect(v.rows.some((r) => r.geo === 'EA20')).toBe(false);
  });

  it('tri par valeur décroissante puis croissante, absences en bas', () => {
    const v = eurostatView(FIX.latest.inflation, 'inflation');
    expect(sortRows(v.rows).map((r) => r.geo)).toEqual(['IT', 'EA21', 'EA20', 'FR', 'DE']);
    expect(sortRows(v.rows, { by: 'value', dir: 'asc' }).map((r) => r.geo)).toEqual(['DE', 'FR', 'EA20', 'EA21', 'IT']);
    const withHole = [...v.rows, { geo: 'XX', value: null }];
    expect(sortRows(withHole).at(-1).geo).toBe('XX');
  });

  it('tuile : EA21, variation en points d’un taux, en % d’un indice, entre périodes consécutives', () => {
    const infl = tileView(eurostatView(FIX.euro.inflation, 'inflation'), 'inflation');
    expect(infl.zone).toBe('EA21');
    expect(infl.valueText).toBe('+3,7 %');
    expect(infl.change.text).toBe('-0,3 pt'); // 4,0 en 2026-10 → 3,7 en 2026-11
    const ip = tileView(eurostatView(FIX.euro.industrial_production, 'industrial_production'), 'industrial_production');
    expect(ip.change.text).toMatch(/ %$/);
    // Un trou : aucune variation inventée.
    expect(changeView([{ period: '2026-08', value: 1 }, { period: '2026-10', value: 2 }], 'inflation').text).toBeNull();
  });

  it('périodes et paramètre de début', () => {
    expect(previousPeriod('2026-Q1')).toBe('2025-Q4');
    expect(previousPeriod('2026-01')).toBe('2025-12');
    expect(startParam(new Date(Date.UTC(2026, 11, 28)), 36)).toBe('2023-12');
    expect(startParam(new Date(), null)).toBeNull();
  });

  it('statistiques de l’historique servi', () => {
    const v = eurostatView(FIX.detail_fr_inflation, 'inflation');
    const s = historyStats(v.history.FR, 'inflation');
    expect(s.count).toBe(v.history.FR.length);
    expect(s.lastValue).toBe('+3,1 %');
  });
});

describe('rendu de la section', () => {
  beforeEach(() => hook.mockReset());

  it('quatre tuiles, le tableau de l’inflation, puis l’historique d’une zone au clic', () => {
    hook.mockImplementation((indicator, { geo } = {}) =>
      geo === 'FR' ? servi(FIX.detail_fr_inflation) : servi(FIX.euro[indicator])
    );
    render(<EurostatSection id="eurostat-pays" title="Europe par pays (Eurostat)" visible />);
    expect(screen.getAllByRole('button', { pressed: false }).length).toBeGreaterThanOrEqual(3);
    const rows = screen.getAllByTestId('eurostat-ligne');
    expect(rows.map((r) => within(r).getByText(/^[A-Z]{2}\d*$/).textContent)).toEqual(['IT', 'EA21', 'EA20', 'FR', 'DE']);
    expect(screen.getAllByText(/Source : Eurostat/).length).toBeGreaterThan(0);
    fireEvent.click(within(rows[3]).getByRole('button'));
    expect(hook).toHaveBeenCalledWith('inflation', expect.objectContaining({ geo: 'FR' }));
    expect(screen.getByRole('group', { name: 'Période affichée' })).toBeInTheDocument();
    expect(screen.getByText('Observations')).toBeInTheDocument();
  });

  it('le PIB choisi : chaque zone à son trimestre, drapeau provisoire lisible', () => {
    hook.mockImplementation((indicator) => servi(FIX.euro[indicator]));
    render(<EurostatSection id="eurostat-pays" title="Europe" visible />);
    fireEvent.click(screen.getByText('PIB en volume (sur un an)'));
    expect(screen.getAllByText('provisoire').length).toBe(1);
    expect(screen.getAllByText('T3 2026').length).toBeGreaterThan(0);
  });

  it('table vide servie (no_rows) : la phrase en clair, aucun chiffre', () => {
    hook.mockReturnValue(servi(FIX.empty));
    render(<EurostatSection id="eurostat-pays" title="Europe" visible />);
    expect(screen.getAllByText(/le premier chargement Eurostat n'a pas tourné/).length).toBeGreaterThan(0);
    expect(screen.queryAllByTestId('eurostat-ligne')).toHaveLength(0);
  });

  it('requête en échec : DataUnavailable, pas de zéro', () => {
    hook.mockReturnValue({ data: undefined, isLoading: false, isError: true });
    render(<EurostatSection id="eurostat-pays" title="Europe" visible />);
    expect(screen.getByText(/La requête n’a pas abouti. Réessayez/)).toBeInTheDocument();
  });

  it('pas encore visible : aucune requête active', () => {
    hook.mockReturnValue({ data: undefined, isLoading: false, isError: false });
    render(<EurostatSection id="eurostat-pays" title="Europe" visible={false} />);
    for (const call of hook.mock.calls) expect(call[1].enabled).toBe(false);
  });
});
