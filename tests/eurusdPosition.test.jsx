// F167 : la position de l'EUR/USD dans sa plage d'un an se lit depuis le PLUS BAS
// (0 = au plus bas, 100 = au plus haut), pas « du haut ». Corps des VRAIES routes
// (`forex_base_2026_12_05.json`, `markets_session_2026_11_28.json`) : EUR/USD à
// 1,0830 pour une plage 1,0821-1,2044 est à 0,7 % de la plage depuis le plus bas ;
// l'ancien libellé affirmait « 1 % du haut », donc près du plus haut.
import { describe, it, expect, beforeEach } from 'vitest';
import { render, cleanup } from '@testing-library/react';
import F from '../scripts/fixtures/forex_base_2026_12_05.json';
import EurUsdHero from '../src/components/markets/forex/EurUsdHero';

beforeEach(cleanup);

const data = () => F.forex.body.data;
const sansPosition = () => ({
  ...data(),
  'EUR/USD': { ...data()['EUR/USD'], position_in_52w_pct: null },
});

describe('EUR/USD : position dans la plage', () => {
  it('dit la plage depuis le plus bas, jamais « du haut »', () => {
    const { container } = render(<EurUsdHero data={data()} />);
    const texte = container.textContent;
    expect(texte).toContain('1 % de la plage, depuis le plus bas');
    expect(texte).not.toContain('du haut');
  });

  it('la barre et le repère sont tracés à la position servie', () => {
    const { container } = render(<EurUsdHero data={data()} />);
    expect(container.querySelector('[data-testid="plage-remplissage"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="plage-repere"]')).not.toBeNull();
  });

  it('position non servie : « — » et aucune barre dessinée au plus bas', () => {
    const { container } = render(<EurUsdHero data={sansPosition()} />);
    expect(container.querySelector('[data-testid="plage-remplissage"]')).toBeNull();
    expect(container.querySelector('[data-testid="plage-repere"]')).toBeNull();
    expect(container.textContent).not.toContain('depuis le plus bas');
    expect(container.textContent).toContain('—');
  });
});
