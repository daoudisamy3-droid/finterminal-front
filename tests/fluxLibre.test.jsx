import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import InfoAmountsBlock from '../src/components/valuation/InfoAmountsBlock';
import { NOT_SERVED_TEXT } from '../src/components/valuation/infoAmountsLabels';
import { extractRatios } from '../src/utils/tickerData';
import fixture from '../scripts/fixtures/flux_libre_2026_12_20.json';
import avant from '../scripts/fixtures/ratios_amounts_2026_11_16.json';

const copie = (x) => JSON.parse(JSON.stringify(x));
const bloc = (corps) =>
  render(<InfoAmountsBlock query={{ data: extractRatios(corps), isLoading: false, isError: false }} />)
    .container;
const ligne = (root, cle) => root.querySelector(`[data-amount="${cle}"]`)?.textContent ?? null;
const DEPOSE = 'freeCashflow';
const YAHOO = 'leveredFreeCashflow';

describe('F156 : deux flux de trésorerie libre, deux lignes nommées', () => {
  it('EOG : 7,91 Md $ déposés et 5,56 Md $ chez Yahoo, chacun avec sa définition', () => {
    const root = bloc(fixture.EOG);
    expect(ligne(root, DEPOSE)).toContain('7,91 Md $');
    expect(ligne(root, DEPOSE)).toContain('douze mois au 30/09/2026');
    expect(ligne(root, DEPOSE)).toContain('moins investissements');
    expect(ligne(root, YAHOO)).toContain('5,56 Md $');
    expect(ligne(root, YAHOO)).toContain('selon Yahoo');
    expect(ligne(root, YAHOO)).toContain('charges financières');
  });

  it('KO : la date est celle servie, le 2 octobre', () => {
    const root = bloc(fixture.KO);
    expect(ligne(root, DEPOSE)).toContain('14,28 Md $');
    expect(ligne(root, DEPOSE)).toContain('douze mois au 02/10/2026');
    expect(ligne(root, YAHOO)).toContain('4,35 Md $');
  });

  it.each(['RIO', 'NVO', 'AIXA.DE'])('%s : l’absence dit sa raison, la ligne de Yahoo reste', (s) => {
    const root = bloc(fixture[s]);
    expect(ligne(root, DEPOSE)).toContain('—');
    expect(ligne(root, DEPOSE)).toContain('normes américaines');
    expect(ligne(root, DEPOSE)).not.toContain(NOT_SERVED_TEXT);
    expect(ligne(root, DEPOSE)).not.toContain('douze mois au');
    expect(ligne(root, YAHOO)).toMatch(/\d/);
  });

  it('JPM : deux absences, deux raisons', () => {
    const root = bloc(fixture.JPM);
    expect(ligne(root, DEPOSE)).toContain('manque déjà au dernier exercice');
    expect(ligne(root, DEPOSE)).not.toContain(NOT_SERVED_TEXT);
    expect(ligne(root, YAHOO)).toContain(NOT_SERVED_TEXT);
  });

  it.each([
    ['source_unavailable', 'SEC n’a pas répondu'],
    ['out_of_coverage', 'SEC'],
    ['entity_without_xbrl_facts', 'SEC'],
    ['raison_neuve', 'raison_neuve'],
    [null, 'Raison non précisée'],
  ])('raison %s : une phrase, ou le code, jamais un silence', (raison, attendu) => {
    const corps = copie(fixture.RIO);
    corps.data.amounts.freeCashflow_unavailable_reason = raison;
    expect(ligne(bloc(corps), DEPOSE)).toContain(attendu);
  });

  it('un flux nul servi est un zéro, un flux négatif garde son signe', () => {
    const corps = copie(fixture.EOG);
    corps.data.amounts.freeCashflow = 0;
    expect(ligne(bloc(corps), DEPOSE)).toContain('0');
    expect(ligne(bloc(corps), DEPOSE)).not.toContain('—');
    corps.data.amounts.freeCashflow = -1250000000;
    expect(ligne(bloc(corps), DEPOSE)).toMatch(/[-−]1,25 Md/);
  });

  it('une base de calcul inconnue ne reçoit pas la définition', () => {
    const corps = copie(fixture.EOG);
    corps.data.amounts.freeCashflow_basis = 'base_neuve';
    expect(ligne(bloc(corps), DEPOSE)).toContain('base_neuve');
    expect(ligne(bloc(corps), DEPOSE)).not.toContain('moins investissements');
  });

  it('serveur d’avant D229 : le seul flux servi est celui de Yahoo, et il en porte le nom', () => {
    const root = bloc(avant.RIO);
    expect(ligne(root, DEPOSE)).toBeNull();
    expect(ligne(root, YAHOO)).toMatch(/\d/);
  });

  it('aucun code brut à l’écran', () => {
    ['EOG', 'KO', 'JPM', 'RIO', 'NVO', 'AIXA.DE'].forEach((s) => {
      expect(bloc(fixture[s]).textContent).not.toMatch(/[a-z]_[a-z]/);
    });
  });
});
