/**
 * F184 — une série d'emploi, de liquidité ou de stress en détail, au clic dans
 * Macro. Fixture de la vraie route : `gen_macro_series_detail_levels_2026_12_30.py`
 * (`/macro/us/series/{clé}/detail`, back #1513, vrai `FredClient` sur les
 * exports publics de FRED et d'ALFRED) ; les groupes sont les corps de
 * production du 2026-09-17 (`macro_extended_2026_09_17.json`).
 */
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import ExtendedGroupSection from '../src/components/macro/ExtendedGroupSection';
import LiquiditySection from '../src/components/macro/LiquiditySection';
import { fetchMacroExtendedGroup, fetchMacroSeriesDetail } from '../src/lib/api';
import { detailKeyOf, seriesDetailView, signedChange } from '../src/utils/macroSeriesDetail';
import detail from '../scripts/fixtures/macro_series_detail_levels_2026_12_30.json';
import ext from '../scripts/fixtures/macro_extended_2026_09_17.json';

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

const cycle = <ExtendedGroupSection id="cycle" group="cycle" title="Cycle et récession" visible columns={4} />;
const stress = <ExtendedGroupSection id="stress" group="stress" title="Stress financier" visible columns={4} />;
const liquidite = <LiquiditySection id="liquidite" title="Liquidité Fed" visible />;
const JUGEMENT = /signal|achat|vente|cher|risqué|prévision|en moyenne/i;

beforeEach(() => {
  fetchMacroExtendedGroup.mockImplementation(async (group) => ext[group]);
  fetchMacroSeriesDetail.mockImplementation(async (key) => detail[key]);
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('F184 — la vue, sur la réponse de la vraie route', () => {
  it('emplois : la variation en milliers de personnes, le % à côté, jamais « -0,0 M »', () => {
    const view = seriesDetailView(detail.NONFARM_PAYROLLS);
    expect(view.lastValue).toBe('159,2 M');
    expect(view.lastDate).toBe('nov. 2026');
    expect(view.changeTitle).toBe('Variations, en milliers de personnes');
    expect(view.changes[0]).toMatchObject({ text: '-6 milliers de personnes', pct: '0,00 %' });
    expect(view.changes[2]).toMatchObject({ text: '+760 milliers de personnes', pct: '+0,48 %' });
    expect(view.changes[2].since).toBe('depuis nov. 2025 (158,4 M)');
    expect(view.pctReason).toBeNull();
  });

  it('emplois : série de tendance, aucun rang, la note servie à la place', () => {
    const p = seriesDetailView(detail.NONFARM_PAYROLLS).percentile;
    expect(p.count).toBe(0);
    expect(p.full).toBeNull();
    expect(p.note).toBe(detail.NONFARM_PAYROLLS.data.percentile_note);
    expect(p.note.startsWith('Aucun rang : série de tendance')).toBe(true);
  });

  it('emplois : première publication et révision mesurée, sans rien corriger', () => {
    const r = seriesDetailView(detail.NONFARM_PAYROLLS).revisions;
    expect(r.firstPublished).toBe('04/12/2026');
    expect(r.publishedValues).toBe('1 valeur publiée pour cette date (pas révisée depuis)');
    expect(r.measured).toBe(
      'Sur les valeurs datées de 2025, la révision médiane vaut 4,41 fois la variation médiane d’un mois au suivant ' +
        '(961 milliers de personnes contre 218 milliers de personnes), 11 valeurs révisées sur 11, ' +
        'entre la version du 30/12/2025 et celle du 29/12/2026.'
    );
    expect(r.largest).toBe('Plus forte révision : 1\u202f103 milliers de personnes sur nov. 2025.');
    expect(r.note).toBe(detail.NONFARM_PAYROLLS.data.revisions.note);
  });

  it('profits : révisée deux fois, le nombre de valeurs publiées le dit', () => {
    const r = seriesDetailView(detail.CORPORATE_PROFITS_AFTER_TAX).revisions;
    expect(r.firstPublished).toBe('25/11/2026');
    expect(r.publishedValues).toBe('2 valeurs publiées pour cette date (révisée 1 fois)');
    expect(r.measured).toContain('d’un trimestre au suivant');
  });

  it('ALFRED muette : la date n’est pas lue, la mesure reste servie', () => {
    const r = seriesDetailView(detail.ALFRED_MUET).revisions;
    expect(r.firstPublished).toBeNull();
    expect(r.lastMissing).toContain('ALFRED');
    expect(r.measured).toContain('4,41 fois');
  });

  it('utilisation des capacités : en %, donc variation en points, un seul rang, la raison du « pas de % »', () => {
    const view = seriesDetailView(detail.CAPACITY_UTILIZATION);
    expect(view.changeTitle).toBe('Variations, en points');
    for (const c of view.changes) {
      expect(c.pct).toBeNull();
      expect(c.text).toMatch(/pt$|^—$/);
    }
    expect(view.pctReason).toContain('se lit comme un taux');
    expect(view.percentile.count).toBe(1);
    expect(view.percentile.full.rank).toBe('21,6ᵉ centile');
    expect(view.percentile.recent).toBeNull();
    expect(view.percentile.recentMissing).toBeNull();
    expect(view.revisions.measured).toContain('(0,93 pt contre 0,33 pt)');
  });

  it('ON RRP : a touché zéro, pas de % ; les dates sans valeur comptées', () => {
    const view = seriesDetailView(detail.RRP_ON);
    expect(view.pctReason).toContain('a valu zéro ou moins');
    expect(view.changes.every((c) => c.pct === null)).toBe(true);
    expect(view.changeTitle).toBe('Variations, en Md$');
    expect(view.missingValues).toBe('2\u202f836 dates listées par FRED sans valeur, jamais comblées.');
    expect(view.missingNote).toBe(detail.RRP_ON.data.missing_values.note);
    expect(view.revisions).toBeNull();
  });

  it('Michigan : publiée par trimestre avant 1978, ses trous sont nommés', () => {
    const view = seriesDetailView(detail.CONSUMER_SENTIMENT);
    expect(view.gaps).toHaveLength(91);
    expect(view.points.filter((p) => p.value === null)).toHaveLength(91);
  });

  it('sans valeur manquante, aucune phrase ; variations entières en personnes', () => {
    const view = seriesDetailView(detail.INITIAL_CLAIMS);
    expect(view.missingValues).toBeNull();
    expect(view.changeTitle).toBe('Variations, en personnes');
    expect(signedChange(-12000, 'persons')).toBe('-12\u202f000 personnes');
    expect(signedChange(0.0004, 'index')).toBe('0,00 points d’indice');
    expect(signedChange(12.5, 'inconnue')).toBe('+12,5');
  });

  it('seules les clés servies partent au back : l’indicateur NBER reste dehors', () => {
    expect(detailKeyOf('nonfarm_payrolls', 'cycle')).toBe('NONFARM_PAYROLLS');
    expect(detailKeyOf('nber_recession', 'cycle')).toBeNull();
    expect(detailKeyOf('net_liquidity', 'liquidity')).toBeNull();
    const valid = detail.HORS_PANNEAU.detail.valid_keys;
    expect(valid).toHaveLength(77);
    expect(valid).not.toContain('NBER_RECESSION');
    for (const g of ['liquidity', 'cycle', 'stress']) {
      for (const k of Object.keys(ext[g].data[g].indicators)) {
        const key = detailKeyOf(k, g);
        if (key) expect(valid).toContain(key);
      }
    }
  });
});

describe('F184 — dans Macro', () => {
  it('cycle : rien n’est lu avant le clic ; les emplois s’ouvrent sans rang, avec leurs révisions', async () => {
    open(cycle, '/macro/inflation-activite');
    const name = await screen.findByRole('button', { name: 'Emplois non agricoles' });
    expect(fetchMacroSeriesDetail).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: 'Récession NBER' })).toBeNull();
    fireEvent.click(name);
    const section = await screen.findByRole('region', { name: 'Détail de la série Emplois non agricoles' });
    expect(fetchMacroSeriesDetail).toHaveBeenCalledWith('NONFARM_PAYROLLS');
    expect(screen.getByTestId('adresse').textContent).toBe('?serie=NONFARM_PAYROLLS');
    expect(await within(section).findByText(/Aucun rang : série de tendance/)).toBeTruthy();
    expect(within(section).queryByText(/ᵉ centile$/)).toBeNull();
    expect(within(section).getByText('04/12/2026')).toBeTruthy();
    expect(within(section).getByText('(+0,48 %)')).toBeTruthy();
    expect(section.textContent).not.toMatch(JUGEMENT);
  });

  it('stress : un lien rouvre le VIX, un seul rang', async () => {
    open(stress, '/macro/liquidite-stress?serie=VIX');
    const section = await screen.findByRole('region', { name: 'Détail de la série VIX' });
    expect(await within(section).findByText('34,7ᵉ centile')).toBeTruthy();
    expect(within(section).getAllByText(/ᵉ centile$/)).toHaveLength(1);
    expect(within(section).getByText('Pourquoi pas de variation en % ?')).toBeTruthy();
  });

  it('liquidité : la tuile ON RRP ouvre son détail ; dates sans valeur dites', async () => {
    open(liquidite, '/macro/liquidite-stress');
    fireEvent.click(await screen.findByRole('button', { name: 'ON RRP' }));
    const section = await screen.findByRole('region', { name: 'Détail de la série ON RRP' });
    expect(fetchMacroSeriesDetail).toHaveBeenCalledWith('RRP_ON');
    expect(await within(section).findByText(/2\s836 dates listées par FRED sans valeur/)).toBeTruthy();
    fireEvent.click(within(section).getByRole('button', { name: 'Fermer' }));
    expect(screen.queryByRole('region', { name: 'Détail de la série ON RRP' })).toBeNull();
    expect(screen.getByTestId('adresse').textContent).toBe('');
  });

  it('une clé d’une autre section ne s’ouvre pas dans la liquidité', async () => {
    open(liquidite, '/macro/liquidite-stress?serie=VIX');
    await screen.findByRole('button', { name: 'ON RRP' });
    expect(fetchMacroSeriesDetail).not.toHaveBeenCalled();
  });
});
