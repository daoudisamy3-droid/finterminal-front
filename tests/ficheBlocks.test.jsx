// F4-a (labo lot 3, vague 2, tâche 1) : la Synthèse d'une fiche porte quatre
// blocs sous le cours — Valorisation, Rentabilité, Dates clés, Statut halal —
// dans un `BlockGroup`. Hooks simulés sur les corps des VRAIES routes déjà
// figés (P/E de production du 2026-11-16, dates clés du 2026-11-22, statut
// halal jamais vérifié d'AIXA) ; les cartes voisines sont des bouchons.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import PE from '../scripts/fixtures/ticker_header_pe_2026_11_16.json';
import DATES from '../scripts/fixtures/calendar_dates_2026_11_22.json';
import HALAL from '../scripts/fixtures/halal_never_verified_2026_09_16.json';
import { extractQuote, extractRatios } from '../src/utils/tickerData.js';
import { readCalendarDates } from '../src/utils/calendarDates.js';
import { useUiStore } from '../src/stores/uiStore';

const { state, track, stub } = vi.hoisted(() => {
  const state = { quote: null, ratios: null, fund: null, halal: null, dates: null, calls: [] };
  const track = (name, value) => {
    state.calls.push(name);
    return value;
  };
  const stub = (label) => ({ default: () => label });
  return { state, track, stub };
});

vi.mock('../src/hooks/useTickerProfile', () => ({
  useTickerProfile: () => ({ data: { currency: 'USD' }, isLoading: false, isError: false }),
}));
vi.mock('../src/hooks/useTickerQuote', () => ({ useTickerQuote: () => track('quote', state.quote) }));
vi.mock('../src/hooks/useTickerRatios', () => ({ useTickerRatios: () => track('ratios', state.ratios) }));
vi.mock('../src/hooks/useTickerFundamentals', () => ({ useTickerFundamentals: () => track('fund', state.fund) }));
vi.mock('../src/hooks/useTickerHalal', () => ({ useTickerHalal: () => track('halal', state.halal) }));
vi.mock('../src/hooks/useTickerCalendarDates', () => ({ useTickerCalendarDates: () => track('dates', state.dates) }));

vi.mock('../src/components/overview/PriceChart', () => stub('bouchon cours'));
vi.mock('../src/components/overview/TearSheetCard', () => stub('bouchon fiche synthèse'));
vi.mock('../src/components/overview/AnalystTargetCard', () => stub('bouchon analystes'));
vi.mock('../src/components/overview/UpcomingEventsCard', () => stub('bouchon événements'));
vi.mock('../src/components/overview/RecentNewsCard', () => stub('bouchon actualités'));
vi.mock('../src/components/overview/PeersCard', () => stub('bouchon pairs'));
vi.mock('../src/components/overview/FilingAlertsBanner', () => stub('bouchon alertes'));
vi.mock('../src/components/overview/SecEntityCard', () => stub('bouchon identité SEC'));
vi.mock('../src/components/halal/IslamicFundsCard', () => stub('bouchon fonds islamiques'));
// F191 : les ratios MSCI et S&P ont leur propre test (`ratiosCharia.test.jsx`).
vi.mock('../src/components/halal/ShariahRatiosCard', () => stub('bouchon ratios charia'));

import OverviewTab from '../src/pages/ticker-tabs/OverviewTab';
import HalalTab from '../src/pages/ticker-tabs/HalalTab';

const okq = (data) => ({ data, isLoading: false, isError: false });
const failed = { data: undefined, isLoading: false, isError: true };

// La Synthèse monte la Vue d'ensemble PUIS l'écran Halal (manifeste).
function renderSynthese(symbol = 'EOG') {
  return render(
    <MemoryRouter initialEntries={[`/actions/${symbol}/synthese`]}>
      <Routes>
        <Route
          path="/actions/:symbol/synthese"
          element={
            <>
              <OverviewTab />
              <HalalTab />
            </>
          }
        />
      </Routes>
    </MemoryRouter>
  );
}

const panel = (title) => screen.getByRole('heading', { level: 2, name: title }).closest('section');

beforeEach(() => {
  act(() => useUiStore.setState({ solo: {} }));
  state.quote = okq(extractQuote(PE.quote.EOG));
  state.ratios = okq(extractRatios(PE.ratios.EOG));
  // Aucun corps `/fundamentals` d'EOG n'est figé : la croissance reste « — »,
  // jamais un chiffre d'exemple.
  state.fund = okq(null);
  state.halal = okq(HALAL);
  state.dates = okq(readCalendarDates(DATES.EOG.body));
  state.calls = [];
});

describe('Synthèse : quatre blocs sous le cours (F4-a)', () => {
  it('sous le panneau « Cours », un groupe « Blocs de la fiche » à cinq choix', () => {
    const { container } = renderSynthese();
    const group = screen.getByRole('radiogroup', { name: 'Blocs de la fiche' });
    expect(within(group).getAllByRole('radio').map((r) => r.textContent)).toEqual([
      'Tout', 'Valorisation', 'Rentabilité', 'Dates clés', 'Statut halal',
    ]);
    const text = container.textContent;
    expect(text.indexOf('bouchon cours')).toBeLessThan(text.indexOf('Tout'));
    // Analystes, événements, actualités et pairs restent SOUS les blocs.
    expect(text.indexOf('Statut halal')).toBeLessThan(text.indexOf('bouchon analystes'));
    expect(text.indexOf('bouchon analystes')).toBeLessThan(text.indexOf('bouchon pairs'));
  });

  it('« Tout » rend quatre panneaux titrés, en grille', () => {
    renderSynthese();
    const titles = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent);
    expect(titles).toEqual(['Cours', 'Valorisation', 'Rentabilité', 'Dates clés', 'Statut halal']);
    const grid = panel('Valorisation').parentElement.parentElement;
    expect(grid.className).toContain('grid');
  });

  it('EOG : les valeurs et les formats de l’ancienne rangée d’indicateurs', () => {
    renderSynthese();
    const val = panel('Valorisation');
    expect(within(val).getByText('Capitalisation')).toBeTruthy();
    expect(val.textContent).toMatch(/82,09/);
    expect(within(val).getByText('10,2')).toBeTruthy(); // P/E servi 10,220788
    expect(within(val).getByText('2,5')).toBeTruthy(); // P/B servi 2,4868057
    const rent = panel('Rentabilité');
    expect(within(rent).getByText('25,83 %')).toBeTruthy();
    expect(within(rent).getByText('28,06 %')).toBeTruthy();
    expect(within(rent).getByText('—')).toBeTruthy(); // croissance du CA : comptes non servis ici
  });

  it('P/E absent (RIVN) : « — », jamais le P/E prévisionnel à sa place', () => {
    state.ratios = okq(extractRatios(PE.ratios.RIVN));
    renderSynthese('RIVN');
    const val = panel('Valorisation');
    expect(within(val).getByText('P/E TTM').nextSibling.textContent).toBe('—');
    expect(val.textContent).not.toMatch(/6,9/);
  });

  it('la carte halal n’existe qu’en un exemplaire, dans son bloc', () => {
    renderSynthese();
    expect(screen.getAllByTestId('halal-status-card')).toHaveLength(1);
    expect(within(panel('Statut halal')).getByTestId('halal-status-card')).toBeTruthy();
    expect(screen.queryByText('Statut de conformité')).toBeNull();
    // Les fonds islamiques restent montés, sous les blocs.
    expect(screen.getByText('bouchon fonds islamiques')).toBeTruthy();
  });

  it('« Statut halal » seul : la carte halal seule, les autres blocs ne lisent rien', () => {
    renderSynthese();
    state.calls = [];
    fireEvent.click(screen.getByRole('radio', { name: 'Statut halal' }));
    expect(screen.getAllByTestId('halal-status-card')).toHaveLength(1);
    expect(screen.queryByRole('heading', { level: 2, name: 'Valorisation' })).toBeNull();
    expect(screen.queryByRole('heading', { level: 2, name: 'Dates clés' })).toBeNull();
    expect(state.calls.filter((c) => c !== 'halal')).toEqual([]);
  });

  it('AIXA, jamais vérifié : le bloc garde son titre et dit pourquoi il est vide', () => {
    renderSynthese('AIXA');
    const halal = panel('Statut halal');
    expect(within(halal).getByText(/Aucune vérification n’a été saisie pour ce titre/)).toBeTruthy();
    expect(within(halal).getByText('Source : saisie manuelle')).toBeTruthy();
  });

  it('RIO.L : chaque bloc garde son cadre, une date absente dit son motif', () => {
    state.dates = okq(readCalendarDates(DATES['RIO.L'].body));
    state.ratios = failed;
    state.quote = failed;
    state.fund = failed;
    renderSynthese('RIO.L');
    expect(within(panel('Dates clés')).getByText('— (non servi par la source)')).toBeTruthy();
    expect(within(panel('Valorisation')).getByText('Le cours et les ratios n’ont pas pu être chargés.')).toBeTruthy();
    expect(within(panel('Rentabilité')).getByText('Les ratios et les comptes n’ont pas pu être chargés.')).toBeTruthy();
    expect(panel('Statut halal')).toBeTruthy();
  });

  it('une panne d’une seule lecture : les autres chiffres restent, la case manquante est dite', () => {
    state.quote = failed;
    renderSynthese();
    const val = panel('Valorisation');
    expect(within(val).getByText('10,2')).toBeTruthy();
    expect(within(val).getByText('Cours non chargé : la capitalisation reste « — ».')).toBeTruthy();
  });

  it('chargement : un squelette par bloc, le cadre reste', () => {
    state.ratios = { data: undefined, isLoading: true, isError: false };
    renderSynthese();
    expect(panel('Valorisation').textContent).not.toMatch(/Capitalisation/);
    expect(panel('Rentabilité').textContent).not.toMatch(/ROE/);
  });
});
