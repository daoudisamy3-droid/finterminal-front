// F81 : le bandeau « Situation macro globale » sert des mesures datées, sans
// qualificatif. Corps des vraies routes (`macro_dashboards_2026_09_17.json`).
import { describe, it, expect, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';

import FX from '../scripts/fixtures/macro_dashboards_2026_09_17.json';
import MacroSituationBanner from '../src/components/macro/MacroSituationBanner';

afterEach(cleanup);

const JUGEMENTS = /Restrictif|Accommodant|Neutre|Régime|Récession|sous cible|proche cible|au-dessus|élevée|Spread (normal|inversé)/;
const text = (key) => screen.getByTestId(`situation-${key}`).textContent;

describe('bandeau Situation macro (F81)', () => {
  it('quatre mesures datées, aucun qualificatif', () => {
    const { container } = render(<MacroSituationBanner euData={FX.eu.data} usData={FX.us.data} />);
    expect(text('ecb')).toBe('Taux directeur BCE2,50 %Au 17/09/2026+0,50 pts sur un an');
    // F166 (Z4-10) : FEDFUNDS est une moyenne mensuelle, le titre le dit désormais.
    expect(text('fed')).toBe('Fed Funds, moyenne du mois3,63 %août 2026-0,70 pts sur un an');
    expect(text('hicp')).toContain('+1,20 pts par rapport à la cible BCE de 2,00 %');
    expect(text('spread')).toBe('Taux US 10 ans − 2 ans+0,27 ptsAu 16/09/2026Écart positif');
    expect(container.textContent).not.toMatch(JUGEMENTS);
  });

  it('une courbe inversée prend la même couleur qu’un écart positif', () => {
    const colorOf = (value) => {
      const us = { ...FX.us.data, spread_10y_2y: { ...FX.us.data.spread_10y_2y, value } };
      const { unmount } = render(<MacroSituationBanner euData={FX.eu.data} usData={us} />);
      const card = screen.getByTestId('situation-spread');
      const style = card.getAttribute('style') + card.children[1].getAttribute('style');
      unmount();
      return style;
    };
    expect(colorOf(-0.4)).toBe(colorOf(0.4));
  });

  it('rien de servi : quatre tirets', () => {
    render(<MacroSituationBanner euData={undefined} usData={undefined} />);
    expect(text('ecb')).toBe('Taux directeur BCE—');
    expect(text('spread')).toBe('Taux US 10 ans − 2 ans—');
  });
});
