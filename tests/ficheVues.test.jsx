// F1-e (tâche 7 du labo) : une vue de la fiche ne monte que SON panneau, donc
// ne lance que SES requêtes. Les hooks sont simulés ICI SEULEMENT (en
// chargement) : ce qui est testé, c'est lesquels un écran appelle selon sa vue,
// pas ce qu'ils rendent. Les panneaux d'Événements sont remplacés par leur nom.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

// `vi.mock` est remonté en tête du fichier : son aide doit l'être aussi.
const { hook } = vi.hoisted(() => {
  const loading = () => ({ isLoading: true, isError: false, data: undefined });
  return { hook: (name) => ({ [name]: vi.fn(loading) }) };
});

vi.mock('../src/hooks/useTickerProfile', () => hook('useTickerProfile'));
// F163 : la devise des comptes se lit aussi dans `/ratios`, déjà chargé par
// l'en-tête de la fiche (même clé de requête : aucun appel de plus).
vi.mock('../src/hooks/useTickerRatios', () => hook('useTickerRatios'));
vi.mock('../src/hooks/useTickerInsiders', () => hook('useTickerInsiders'));
vi.mock('../src/hooks/useTickerHolders', () => hook('useTickerHolders'));
vi.mock('../src/hooks/useTickerOwnershipFilings', () => hook('useTickerOwnershipFilings'));
vi.mock('../src/hooks/useTickerShortInterest', () => hook('useTickerShortInterest'));
vi.mock('../src/hooks/useTickerOffExchange', () => hook('useTickerOffExchange'));
vi.mock('../src/hooks/useTickerFailsToDeliver', () => hook('useTickerFailsToDeliver'));
vi.mock('../src/hooks/useTickerShortVolume', () => hook('useTickerShortVolume'));
vi.mock('../src/hooks/useTickerFundamentals', () => hook('useTickerFundamentals'));
vi.mock('../src/hooks/useTickerFundamentalsLong', () => hook('useTickerFundamentalsLong'));
vi.mock('../src/hooks/useTickerFundamentalsTtm', () => hook('useTickerFundamentalsTtm'));
vi.mock('../src/hooks/useTickerPresentedStatements', () => hook('useTickerPresentedStatements'));
vi.mock('../src/hooks/useTickerRevenueSegments', () => hook('useTickerRevenueSegments'));
vi.mock('../src/hooks/useTickerFundamentalsAsOf', () => hook('useTickerFundamentalsAsOf'));
vi.mock('../src/hooks/useTickerFundamentalsQuarters', () => ({
  ...hook('useTickerFundamentalsQuarters'),
  ...hook('useTickerFundamentalsQuarterly'),
}));
vi.mock('../src/components/news/NewsFeed', () => ({ default: () => <p data-testid="panneau">actualites</p> }));
vi.mock('../src/components/filings/FilingAlertsPane', () => ({ default: () => <p data-testid="panneau">alertes</p> }));
vi.mock('../src/components/filings/SecFilingsPane', () => ({ default: () => <p data-testid="panneau">depots-sec</p> }));

import SmartMoneyTab from '../src/pages/ticker-tabs/SmartMoneyTab';
import NewsTab from '../src/pages/ticker-tabs/NewsTab';
import FundamentalsTab from '../src/pages/ticker-tabs/FundamentalsTab';
import { useTickerInsiders } from '../src/hooks/useTickerInsiders';
import { useTickerHolders } from '../src/hooks/useTickerHolders';
import { useTickerOwnershipFilings } from '../src/hooks/useTickerOwnershipFilings';
import { useTickerShortInterest } from '../src/hooks/useTickerShortInterest';
import { useTickerOffExchange } from '../src/hooks/useTickerOffExchange';
import { useTickerFailsToDeliver } from '../src/hooks/useTickerFailsToDeliver';
import { useTickerShortVolume } from '../src/hooks/useTickerShortVolume';
import { useTickerRatios } from '../src/hooks/useTickerRatios';
import { useTickerFundamentals } from '../src/hooks/useTickerFundamentals';
import { useTickerFundamentalsLong } from '../src/hooks/useTickerFundamentalsLong';
import { useTickerFundamentalsTtm } from '../src/hooks/useTickerFundamentalsTtm';
import { useTickerRevenueSegments } from '../src/hooks/useTickerRevenueSegments';
import { useTickerPresentedStatements } from '../src/hooks/useTickerPresentedStatements';
import { useTickerFundamentalsAsOf } from '../src/hooks/useTickerFundamentalsAsOf';
import {
  useTickerFundamentalsQuarters,
  useTickerFundamentalsQuarterly,
} from '../src/hooks/useTickerFundamentalsQuarters';

const DETENTION = {
  useTickerInsiders,
  useTickerHolders,
  useTickerOwnershipFilings,
  useTickerShortInterest,
  useTickerOffExchange,
  useTickerFailsToDeliver,
  useTickerShortVolume,
};
const FINANCIERS = {
  useTickerPresentedStatements,
  useTickerRevenueSegments,
  useTickerFundamentalsAsOf,
  useTickerFundamentals,
  useTickerFundamentalsLong,
  useTickerFundamentalsTtm,
  useTickerFundamentalsQuarters,
  useTickerFundamentalsQuarterly,
};

const mount = (Screen, view) => render(
  <MemoryRouter initialEntries={['/actions/aixa.de/x']}>
    <Routes>
      <Route path="/actions/:symbol/x" element={<Screen view={view} />} />
    </Routes>
  </MemoryRouter>
);
const called = (hooks) => Object.keys(hooks).filter((k) => hooks[k].mock.calls.length > 0);

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('Détention : une vue, un panneau, ses seules requêtes', () => {
  it.each([
    ['inities', ['useTickerInsiders']],
    ['institutions', ['useTickerHolders']],
    // R40-2 : les défauts de livraison, sous les positions courtes.
    // F115 : le volume à découvert en séance, sous les défauts de livraison.
    ['vente-a-decouvert', ['useTickerShortInterest', 'useTickerFailsToDeliver', 'useTickerShortVolume']],
    ['hors-bourse', ['useTickerOffExchange']],
    ['blocs', ['useTickerOwnershipFilings']],
    [undefined, ['useTickerInsiders']],
    ['inconnue', ['useTickerInsiders']],
  ])('vue %s -> %j', (view, expected) => {
    mount(SmartMoneyTab, view);
    expect(called(DETENTION)).toEqual(expected);
  });

  it('le symbole part en majuscules, suffixe gardé', () => {
    mount(SmartMoneyTab, 'inities');
    expect(useTickerInsiders).toHaveBeenCalledWith('AIXA.DE');
  });
});

describe('Événements : la vue vient de l’adresse, plus d’un état local', () => {
  it.each([
    ['actualites', 'actualites'],
    ['alertes', 'alertes'],
    ['depots-sec', 'depots-sec'],
    [undefined, 'actualites'],
  ])('vue %s -> panneau %s, seul', (view, expected) => {
    mount(NewsTab, view);
    expect(screen.getAllByTestId('panneau').map((e) => e.textContent)).toEqual([expected]);
    expect(screen.queryByRole('tablist')).toBeNull();
  });
});

describe('Financiers : États et Historique long ne lisent pas les mêmes routes', () => {
  it.each([
    ['etats', ['useTickerFundamentals', 'useTickerFundamentalsTtm']],
    ['historique-long', ['useTickerFundamentalsLong']],
    ['trimestres', ['useTickerFundamentalsQuarters', 'useTickerFundamentalsQuarterly']],
    ['publies', ['useTickerPresentedStatements']],
    ['segments', ['useTickerRevenueSegments']],
    // F188 : la vue est appelée sans date (aucune requête ne part, le hook
    // s'éteint de lui-même) ; elle ne lit rien d'autre.
    ['a-une-date', ['useTickerFundamentalsAsOf']],
    [undefined, ['useTickerFundamentals', 'useTickerFundamentalsTtm']],
  ])('vue %s -> %j', (view, expected) => {
    mount(FundamentalsTab, view);
    expect(called(FINANCIERS)).toEqual(expected);
  });

  // R2-3 : Yahoo n'est LU que lorsque le témoin 10-Q a des trimestres à mettre
  // à côté ; tant qu'il charge (ou sur une cotation non US), la requête reste
  // éteinte.
  // F163 : les deux vues de comptes lisent leur devise dans le profil ET dans
  // `/ratios`, jamais dans la cotation seule (NVO : USD contre DKK).
  it.each(['etats', 'historique-long'])('vue %s : la devise des comptes lit /ratios', (view) => {
    mount(FundamentalsTab, view);
    expect(useTickerRatios).toHaveBeenCalledWith('AIXA.DE');
  });

  it('trimestres : la colonne Yahoo attend le témoin 10-Q', () => {
    mount(FundamentalsTab, 'trimestres');
    expect(useTickerFundamentalsQuarters).toHaveBeenCalledWith('AIXA.DE');
    expect(useTickerFundamentalsQuarterly).toHaveBeenCalledWith('AIXA.DE', false);
  });
});
