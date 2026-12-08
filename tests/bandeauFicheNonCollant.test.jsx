// Le bandeau de titre de la fiche défile avec le contenu — il ne colle plus en
// haut de l'écran. Il était en `sticky top-12 z-10` dans SES TROIS ÉTATS
// (chargement, panne, données) : mesuré sur ADSK le 08/12/2026, le contenu
// passait DERRIÈRE lui, la carte de droite de Synthèse tranchée en plein
// milieu et l'axe du graphique de Cours recouvert. Sur un viewport de 386 px
// (cadre de 390 px, `lg` faux) il mangeait les deux tiers de la hauteur.
//
// Ce qui est vérifié ici est la propriété CALCULÉE `position`, pas la chaîne de
// classes : une classe retirée d'un seul des trois états laisserait l'écran
// collant pendant le chargement, et un test sur `className` ne verrait pas une
// règle CSS posée ailleurs. Le rendu navigateur est mesuré à part (desktop et
// 390 px) — ce test est le garde-fou qui repart en CI.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';

const { hook } = vi.hoisted(() => {
  const loading = () => ({ isLoading: true, isError: false, data: undefined });
  return { hook: (name) => ({ [name]: vi.fn(loading) }) };
});

vi.mock('../src/hooks/useTickerProfile', () => hook('useTickerProfile'));
vi.mock('../src/hooks/useTickerQuote', () => hook('useTickerQuote'));
vi.mock('../src/hooks/useTickerRatios', () => hook('useTickerRatios'));

import TickerHeader from '../src/components/ticker/TickerHeader';
import { useTickerProfile } from '../src/hooks/useTickerProfile';
import { useTickerQuote } from '../src/hooks/useTickerQuote';
import { useTickerRatios } from '../src/hooks/useTickerRatios';

const chargement = { isLoading: true, isError: false, data: undefined };
const panne = { isLoading: false, isError: true, data: undefined };
const servi = (data) => ({ isLoading: false, isError: false, data });

// Le minimum que l'état « données » demande : le reste se rend en « — ».
const PROFIL = {
  companyName: 'Autodesk, Inc.',
  exchange: 'NASDAQ',
  currency: 'USD',
  sector: 'Technology',
  industry: 'Software - Application',
};
const COTATION = { price: 240.1, change: 2.28, changesPercentage: 0.96 };

const ETATS = [
  ['chargement', () => {
    useTickerProfile.mockReturnValue(chargement);
    useTickerQuote.mockReturnValue(chargement);
    useTickerRatios.mockReturnValue(chargement);
  }],
  ['panne', () => {
    useTickerProfile.mockReturnValue(panne);
    useTickerQuote.mockReturnValue(panne);
    useTickerRatios.mockReturnValue(panne);
  }],
  ['données', () => {
    useTickerProfile.mockReturnValue(servi(PROFIL));
    useTickerQuote.mockReturnValue(servi(COTATION));
    useTickerRatios.mockReturnValue(servi(null));
  }],
];

describe('le bandeau de la fiche défile avec le contenu', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });
  afterEach(cleanup);

  it.each(ETATS)('état « %s » : le bandeau n’est pas collant', (_nom, poser) => {
    poser();
    const { container } = render(<TickerHeader symbol="ADSK" />);
    const bandeau = container.querySelector('header');

    expect(bandeau).not.toBeNull();
    expect(getComputedStyle(bandeau).position).not.toBe('sticky');
    expect(getComputedStyle(bandeau).position).not.toBe('fixed');
    // La classe elle-même, pour que l'échec nomme la cause plutôt que l'effet.
    expect(bandeau.className).not.toMatch(/\bsticky\b/);
    expect(bandeau.className).not.toMatch(/\btop-\d/);
  });

  it('le bandeau reste rendu, avec son nom et son ticker', () => {
    ETATS[2][1]();
    render(<TickerHeader symbol="ADSK" />);
    expect(screen.getByText('Autodesk, Inc.')).toBeTruthy();
    expect(screen.getByText(/ADSK/)).toBeTruthy();
  });
});
