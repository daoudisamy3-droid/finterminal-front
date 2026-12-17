// F139 : la carte REMPLIE, sur les réponses de la vraie route (le smoke n'a pas
// de back et ne dessine que l'état d'erreur).
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';

import IndustryReferenceBlock from '../src/components/valuation/IndustryReferenceBlock';
import { industryReferenceView } from '../src/utils/industryReference';
import FX from '../scripts/fixtures/industry_reference_2026_12_17.json';

const show = (key) => render(<IndustryReferenceBlock query={{ data: industryReferenceView(FX[key]) }} />);

afterEach(cleanup);

describe('repères du secteur et du pays', () => {
  it('EOG : chiffres en format français, nombre de sociétés et source', () => {
    const { container } = show('EOG');
    const text = container.textContent.replace(/\s/g, ' ');
    expect(text).toContain('6,25 %');
    expect(text).toContain('142 sociétés');
    expect(text).toContain('Aswath Damodaran (NYU Stern)');
    expect(screen.getByText('wacc.xls').getAttribute('href')).toContain('wacc.xls');
  });

  it('JPM : une marge sans objet dit pourquoi', () => {
    expect(show('JPM').container.textContent).toContain('sans objet pour ce secteur');
  });

  it('titre hors liste : la raison, aucun chiffre', () => {
    const { container } = show('ZZZZ');
    expect(container.textContent).toContain('n’est pas dans la liste');
    expect(container.textContent).not.toContain('%');
  });

  it('erreur : panne dite', () => {
    const { container } = render(<IndustryReferenceBlock query={{ isError: true }} />);
    expect(container.textContent).toContain('Repères non chargés');
  });
});
