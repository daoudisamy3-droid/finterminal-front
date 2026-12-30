/**
 * F185 — une entrée vers les profits des entreprises et les indices
 * d'incertitude dans Macro. Fixture des vraies routes :
 * `gen_macro_profits_incertitude_2026_12_30.py` (`/macro/us/extended` pour les
 * trois groupes, `/macro/us/series/{clé}/detail` pour sept séries, back main
 * après #1515, vrai `FredClient` sur les exports publics de FRED et d'ALFRED).
 * Le corps d'un groupe est le corps réel des trois groupes réduit au sien,
 * comme la page le demande (une section, un groupe, une requête).
 */
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import ExtendedGroupSection from '../src/components/macro/ExtendedGroupSection';
import { LATER_GROUP_IDS, MACRO_SECTIONS, SECTION_INDICATORS } from '../src/components/macro/extendedLabels';
import { MACRO_PANELS } from '../src/pages/MacroPage';
import { fetchMacroExtendedGroup, fetchMacroSeriesDetail } from '../src/lib/api';
import { detailKeyOf, seriesDetailView } from '../src/utils/macroSeriesDetail';
import fx from '../scripts/fixtures/macro_profits_incertitude_2026_12_30.json';
import levels from '../scripts/fixtures/macro_series_detail_levels_2026_12_30.json';

vi.mock('../src/lib/api', async (importOriginal) => ({
  ...(await importOriginal()),
  fetchMacroExtendedGroup: vi.fn(),
  fetchMacroSeriesDetail: vi.fn(),
}));

globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

const bodyOf = (group) => ({ source: fx.EXTENDED.source, cached: fx.EXTENDED.cached, data: { [group]: fx.EXTENDED.data[group] } });

function Address() {
  return <output data-testid="adresse">{useLocation().search}</output>;
}

function open(ui, address) {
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

const profits = <ExtendedGroupSection id="profits" group="profits" title="Profits des entreprises (BEA)" visible columns={3} />;
const incertitude = (
  <ExtendedGroupSection id="incertitude" group="uncertainty" title="Incertitude de politique économique" visible columns={3} />
);
const sujets = (
  <ExtendedGroupSection id="incertitude-sujets" group="uncertainty_topics" title="Incertitude par sujet" visible columns={4} />
);
const JUGEMENT = /signal|achat|vente|cher|risqué|prévision|en moyenne|part du total|élevé/i;

beforeEach(() => {
  fetchMacroExtendedGroup.mockImplementation(async (group) => bodyOf(group));
  fetchMacroSeriesDetail.mockImplementation(async (key) => fx[key]);
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('F185 — les trois groupes ont une place', () => {
  it('une section par groupe, chacune dans un sous-onglet de Macro', () => {
    const byGroup = Object.fromEntries(MACRO_SECTIONS.filter((s) => s.group).map((s) => [s.group, s.id]));
    expect(LATER_GROUP_IDS.map((g) => byGroup[g])).toEqual(['profits', 'incertitude', 'incertitude-sujets']);
    const panelOf = (id) => MACRO_PANELS.find((p) => p.sections.includes(id))?.key;
    expect(panelOf('profits')).toBe('inflation-activite');
    expect(panelOf('incertitude')).toBe('liquidite-stress');
    expect(panelOf('incertitude-sujets')).toBe('liquidite-stress');
  });

  it('les dix-neuf séries servies sont tuilées, et chacune s’ouvre en détail', () => {
    const valid = levels.HORS_PANNEAU.detail.valid_keys;
    const pairs = [
      ['profits', 'profits'],
      ['incertitude', 'uncertainty'],
      ['incertitude-sujets', 'uncertainty_topics'],
    ];
    let n = 0;
    for (const [id, g] of pairs) {
      expect(SECTION_INDICATORS[id]).toEqual(Object.keys(fx.EXTENDED.data[g].indicators));
      for (const k of SECTION_INDICATORS[id]) {
        expect(valid).toContain(detailKeyOf(k, g));
        n += 1;
      }
    }
    expect(n).toBe(19);
  });
});

describe('F185 — la vue de détail, telle quelle, sur ces séries', () => {
  it('profits ajustés : tendance, aucun rang, note servie ; révisés, le nombre de valeurs publiées', () => {
    const view = seriesDetailView(fx.CORPORATE_PROFITS_ADJUSTED);
    expect(view.percentile.count).toBe(0);
    expect(view.percentile.note).toBe(fx.CORPORATE_PROFITS_ADJUSTED.data.percentile_note);
    expect(view.changeTitle).toBe('Variations, en Md$');
    expect(view.revisions.firstPublished).toBe('25/11/2026');
    expect(view.revisions.publishedValues).toBe('2 valeurs publiées pour cette date (révisée 1 fois)');
  });

  it('presse seule (depuis 1900) et mondiale : aucun rang', () => {
    for (const key of ['POLICY_UNCERTAINTY_NEWS', 'GLOBAL_UNCERTAINTY_PPP']) {
      const p = seriesDetailView(fx[key]).percentile;
      expect(p.count).toBe(0);
      expect(p.full).toBeNull();
      expect(p.note).toBe(fx[key].data.percentile_note);
    }
    expect(seriesDetailView(fx.POLICY_UNCERTAINTY_NEWS).firstDate).toBe('janv. 1900');
  });

  it('indice d’ensemble et quotidienne : un seul rang, servi', () => {
    expect(seriesDetailView(fx.POLICY_UNCERTAINTY).percentile).toMatchObject({ count: 1, full: { rank: '91,5ᵉ centile' } });
    const daily = seriesDetailView(fx.POLICY_UNCERTAINTY_DAILY);
    expect(daily.percentile.full.rank).toBe('99,9ᵉ centile');
    expect(daily.sampling).toContain('dernière séance de chaque semaine');
  });

  it('dette souveraine et réglementation financière : des zéros réels, pas de %, la raison dite', () => {
    for (const key of ['EPU_SOVEREIGN_DEBT', 'EPU_FINREG']) {
      const view = seriesDetailView(fx[key]);
      expect(view.pctReason).toContain('a valu zéro ou moins');
      expect(view.changes.every((c) => c.pct === null)).toBe(true);
    }
    expect(seriesDetailView(fx.EPU_SOVEREIGN_DEBT).extremes.min.value).toBe('0,00');
  });
});

describe('F185 — dans Macro', () => {
  it('profits : rien n’est lu avant le clic ; la tuile ouvre sa série, sans rang', async () => {
    open(profits, '/macro/inflation-activite');
    const name = await screen.findByRole('button', { name: 'Profits après impôt, ajustés (IVA, CCAdj)' });
    expect(fetchMacroExtendedGroup).toHaveBeenCalledWith('profits');
    expect(fetchMacroSeriesDetail).not.toHaveBeenCalled();
    fireEvent.click(name);
    const section = await screen.findByRole('region', {
      name: 'Détail de la série Profits après impôt, ajustés (IVA, CCAdj)',
    });
    expect(fetchMacroSeriesDetail).toHaveBeenCalledWith('CORPORATE_PROFITS_ADJUSTED');
    expect(screen.getByTestId('adresse').textContent).toBe('?serie=CORPORATE_PROFITS_ADJUSTED');
    expect(await within(section).findByText(/Aucun rang/)).toBeTruthy();
    expect(within(section).queryByText(/ᵉ centile$/)).toBeNull();
    expect(within(section).getByText('25/11/2026')).toBeTruthy();
    expect(section.textContent).not.toMatch(JUGEMENT);
  });

  it('incertitude : un lien rouvre l’indice d’ensemble, un seul rang ; la note des deux « ensemble » est rendue', async () => {
    open(incertitude, '/macro/liquidite-stress?serie=POLICY_UNCERTAINTY');
    const section = await screen.findByRole('region', { name: 'Détail de la série Incertitude US, indice d’ensemble' });
    expect(await within(section).findByText('91,5ᵉ centile')).toBeTruthy();
    expect(within(section).getAllByText(/ᵉ centile$/)).toHaveLength(1);
    expect(screen.getAllByText(/ensemble CATEGORIEL/).length).toBeGreaterThan(0);
  });

  it('par sujet : la dette souveraine s’ouvre, la raison du « pas de % » en infobulle ; jamais « historique limité »', async () => {
    const { container } = open(sujets, '/macro/liquidite-stress');
    fireEvent.click(await screen.findByRole('button', { name: 'Dette souveraine et change' }));
    const section = await screen.findByRole('region', { name: 'Détail de la série Dette souveraine et change' });
    expect(fetchMacroSeriesDetail).toHaveBeenCalledWith('EPU_SOVEREIGN_DEBT');
    expect(await within(section).findByText('Pourquoi pas de variation en % ?')).toBeTruthy();
    expect(container.textContent).not.toContain('historique limité');
    expect(container.textContent).toContain('note sous la grille');
    expect(screen.getAllByText(/ne s'additionnent PAS/).length).toBeGreaterThan(0);
  });

  it('une clé d’une autre section ne s’ouvre pas ici', async () => {
    open(sujets, '/macro/liquidite-stress?serie=POLICY_UNCERTAINTY');
    await screen.findByRole('button', { name: 'Commerce' });
    expect(fetchMacroSeriesDetail).not.toHaveBeenCalled();
  });
});
