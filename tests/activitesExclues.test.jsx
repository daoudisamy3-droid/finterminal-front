// F175 : Présélection mondiale, la case « écarter les activités exclues »
// (back lot 3-3c, `exclude_activities` et bloc `activity_exclusion`). Corps de la
// VRAIE route, application entière montée dans le back, vrais services
// (`scripts/fixtures/screener_activites_2026_12_29.json`, produit par
// `gen_screener_activites_2026_12_29.py`). Un seul cas DÉRIVÉ, nommé : la page
// entièrement retirée, construite sur le corps réel de `region=sa`.
import { describe, it, expect, afterEach, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import GlobalScreenerPanel from '../src/components/screener/GlobalScreenerPanel';
import {
  activityExclusionView,
  exclusionPaginationLine,
} from '../src/utils/activityExclusion';
import { activityLabel } from '../src/components/screener/activityExclusionLabels';

const FX = JSON.parse(
  readFileSync(join(__dirname, '..', 'scripts', 'fixtures', 'screener_activites_2026_12_29.json'), 'utf8')
);
const clone = (o) => JSON.parse(JSON.stringify(o));
const flat = (s) => s.replace(/[\s\u00a0\u202f]+/g, ' ');

let query;
let lastParams;
vi.mock('../src/hooks/useGlobalScreener', () => ({
  useGlobalScreener: (params) => {
    lastParams = params;
    return query;
  },
  useGlobalScreenerOptions: () => ({ data: { regions: ['sa', 'fr'], criteria: [], page_size_max: 250 } }),
}));

function renderPanel(body) {
  query = { isLoading: false, isError: false, isFetching: false, data: body };
  const utils = render(
    <MemoryRouter>
      <GlobalScreenerPanel />
    </MemoryRouter>
  );
  const region = utils.container.querySelectorAll('select')[0];
  fireEvent.change(region, { target: { value: 'sa' } });
  return utils;
}
const block = () => screen.getByRole('region', { name: 'Activités exclues écartées' });

afterEach(() => {
  cleanup();
  lastParams = undefined;
});

describe('la fixture vient de la vraie route', () => {
  it('region=sa, MSCI : neuf lignes retirées sur vingt-cinq, Al Rajhi parmi elles', () => {
    const sa = FX.sa_msci;
    expect(sa.http_status).toBe(200);
    expect(sa.body.activity_exclusion.rows_checked).toBe(25);
    expect(sa.body.activity_exclusion.rows_removed).toBe(9);
    expect(sa.body.items).toHaveLength(16);
    expect(sa.body.activity_exclusion.removed.map((r) => r.symbol)).toContain('1120.SR');
    expect(FX.sa_sans_case.body.activity_exclusion).toBeNull();
  });
});

describe('activityExclusionView', () => {
  it('sans case, rien : le bloc servi est null', () => {
    expect(activityExclusionView(FX.sa_sans_case.body)).toBeNull();
    expect(exclusionPaginationLine(FX.sa_sans_case.body)).toBeNull();
  });

  it('les lignes retirées sont nommées, avec l’activité en français', () => {
    const v = activityExclusionView(FX.sa_msci.body);
    expect(v.methodologyLabel).toBe('MSCI Islamic');
    expect(v.sourceLine).toBe('MSCI Islamic Index Series Methodology, December 2025');
    expect(v.removed).toHaveLength(9);
    const rajhi = v.removed.find((r) => r.symbol === '1120.SR');
    expect(rajhi.name).toBe('Al Rajhi Banking and Investment Corporation');
    expect(rajhi.industry).toBe('Banks Regional');
    expect(rajhi.activities).toBe('services financiers conventionnels');
    expect(flat(v.summary)).toBe(
      '25 ligne(s) de la source vérifiée(s) sur cette page : 9 retirée(s), 16 affichée(s).'
    );
    expect(v.shorterThanRequested).toBe(true);
    expect(v.allRemoved).toBe(false);
  });

  it('S&P sur le même périmètre : sa propre méthodologie, ses propres mots', () => {
    const v = activityExclusionView(FX.sa_sp.body);
    expect(v.methodologyLabel).toBe('S&P Shariah');
    expect(v.removed.every((r) => r.activities === 'services financiers')).toBe(true);
  });

  it('France : gardées en partie (défense) et sans industrie, listées à part', () => {
    const v = activityExclusionView(FX.fr_msci.body);
    expect(v.removed.map((r) => r.symbol)).toEqual(['BNP.PA', 'CS.PA', 'GLE.PA', 'ACA.PA']);
    expect(v.keptPart.map((r) => r.symbol)).toEqual(['AIR.PA', 'SAF.PA', 'HO.PA', 'AM.PA']);
    expect(v.keptPart[0].activities).toBe('défense et armement');
    expect(v.keptWithoutIndustry).toHaveLength(6);
  });

  it('la pagination compte les lignes de la SOURCE, pas les lignes affichées', () => {
    expect(flat(exclusionPaginationLine(FX.sa_msci.body))).toBe(
      'Lignes 1 à 25 de la source sur 382 (avant vérification) · 16 affichée(s)'
    );
  });

  it('les quatre réserves servies sont dites en français, une clé inconnue non', () => {
    const body = clone(FX.sa_msci.body);
    body.activity_exclusion.not_served.nouvelle_reserve = 'english sentence';
    const v = activityExclusionView(body);
    expect(v.reservations).toHaveLength(4);
    expect(v.reservations.join(' ')).not.toContain('english');
  });

  it('une activité inconnue garde son code', () => {
    expect(activityLabel('nouvelle_activite')).toBe('nouvelle_activite');
  });
});

describe('l’écran', () => {
  it('la case envoie la méthodologie, le choix S&P la change, décocher la retire', () => {
    const { container } = renderPanel(FX.sa_msci.body);
    expect(lastParams.exclude_activities).toBeUndefined();
    const box = screen.getByRole('checkbox', { name: 'Écarter les activités exclues' });
    fireEvent.click(box);
    expect(lastParams.exclude_activities).toBe('msci');
    fireEvent.change(screen.getByLabelText('Méthodologie des activités exclues'), {
      target: { value: 'sp' },
    });
    expect(lastParams.exclude_activities).toBe('sp');
    fireEvent.click(box);
    expect(lastParams.exclude_activities).toBeUndefined();
    expect(container).toBeTruthy();
  });

  it('Al Rajhi est montrée parmi les retirées, sans teinte et sans mot de conformité', () => {
    renderPanel(FX.sa_msci.body);
    const text = flat(block().textContent);
    expect(text).toContain('Lignes retirées (9)');
    expect(text).toContain('1120.SR');
    expect(text).toContain('Al Rajhi Banking and Investment Corporation');
    expect(text).toContain('activité exclue : services financiers conventionnels');
    expect(text).toContain('plus courte que le nombre de lignes demandé');
    expect(text).not.toMatch(/halal/i);
    // « conforme » n'apparaît qu'en négation (« n’en devient pas conforme »).
    expect((text.match(/conforme/g) || []).length).toBe((text.match(/pas conforme/g) || []).length);
    expect(block().innerHTML).not.toMatch(/semantic-(positive|negative)/);
    expect(flat(document.body.textContent)).toContain(
      'Lignes 1 à 25 de la source sur 382 (avant vérification) · 16 affichée(s)'
    );
  });

  it('France : les gardées en partie et sans industrie ont leur liste', () => {
    renderPanel(FX.fr_msci.body);
    const text = flat(block().textContent);
    expect(text).toContain('parmi d’autres (4)');
    expect(text).toContain('en partie : défense et armement');
    expect(text).toContain('Gardées : industrie non lue (6)');
    expect(text).toContain('aucune industrie sur la fiche');
  });

  it('sans case, aucun bloc', () => {
    renderPanel(FX.sa_sans_case.body);
    expect(screen.queryByRole('region', { name: 'Activités exclues écartées' })).toBeNull();
  });

  it('page entièrement retirée (DÉRIVÉ du corps réel) : dit, et la page suivante reste atteignable', () => {
    const body = clone(FX.sa_msci.body);
    body.items = [];
    body.activity_exclusion.rows_checked = 9;
    renderPanel(body);
    expect(document.body.textContent).toContain(
      'Toutes les lignes de cette page ont été retirées par la case'
    );
    expect(document.body.textContent).not.toContain('Aucune raison n’est servie');
    expect(screen.getByRole('button', { name: 'Suivant' }).disabled).toBe(false);
  });

  it('plus de cent lignes avec la case : le refus du back est rendu tel quel', () => {
    expect(FX.limite_101.http_status).toBe(422);
    renderPanel({ refused: true, refusedDetail: FX.limite_101.body.detail });
    expect(document.body.textContent).toContain('`limit` au plus 100');
  });
});
