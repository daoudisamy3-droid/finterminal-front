// F1-f-3 (tâche 8 du labo, dernier morceau) : Macro, Actualités, Fonds et
// Outils lisent leur sous-onglet dans l'ADRESSE. Avant, chacun de leurs
// sous-onglets montait la page entière — Macro ses vingt-deux sections et ses
// deux tableaux de bord, Fonds ses six routes. Les blocs sont remplacés par leur
// nom ; ce qui est testé, c'est lesquels une adresse monte, et quelles requêtes
// elle lance.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

// Les tableaux de bord macro sont servis ; `dashboards.failed` les met en panne.
// Les autres hooks restent en chargement : on compte les appels.
const { pane, calls, counted, dashboards, dash, PENDING } = vi.hoisted(() => {
  const calls = {};
  const dashboards = { failed: false };
  return {
    pane: (name) => ({ default: (props) => <p data-testid="panneau">{props.id ?? name}</p> }),
    calls,
    counted: (name, value) => () => {
      calls[name] = (calls[name] ?? 0) + 1;
      return value;
    },
    dashboards,
    dash: (name) => () => {
      calls[name] = (calls[name] ?? 0) + 1;
      return dashboards.failed
        ? { isLoading: false, isError: true, data: undefined }
        : { isLoading: false, isError: false, data: { data: { servi: true } } };
    },
    PENDING: { isLoading: true, isError: false, data: undefined },
  };
});

vi.mock('../src/components/macro/MacroSituationBanner', () => pane('bandeau'));
vi.mock('../src/components/macro/PolicySection', () => pane('politique'));
vi.mock('../src/components/macro/InflationSection', () => pane('inflation'));
vi.mock('../src/components/macro/ActivitySection', () => pane('activite'));
vi.mock('../src/components/macro/CurveSection', () => pane('courbe'));
vi.mock('../src/components/macro/EuCurveSection', () => pane('courbe-euro'));
vi.mock('../src/components/macro/GdpnowSection', () => pane('pib-temps-reel'));
vi.mock('../src/components/macro/EurostatSection', () => pane('eurostat-pays'));
vi.mock('../src/components/macro/ExtendedGroupSection', () => pane('groupe'));
vi.mock('../src/components/macro/LiquiditySection', () => pane('liquidite'));
vi.mock('../src/components/macro/FedHoldingsSection', () => pane('titres-fed'));
vi.mock('../src/components/macro/TreasurySection', () => pane('tresor-us'));
vi.mock('../src/components/macro/OfrSection', () => pane('ofr'));
vi.mock('../src/components/macro/CalendarSection', () => pane('publications'));
vi.mock('../src/components/macro/PetroleumSection', () => pane('petrole'));
vi.mock('../src/components/macro/GasStorageSection', () => pane('gaz'));
vi.mock('../src/components/macro/ChokepointsSection', () => pane('detroits'));
vi.mock('../src/components/macro/GeopoliticalSection', () => pane('geopolitique'));
vi.mock('../src/components/macro/RevisionsSection', () => pane('revisions'));
vi.mock('../src/components/macro/PositioningSection', () => pane('positionnement'));
vi.mock('../src/components/macro/PrimaryDealersSection', () => pane('primary-dealers'));
vi.mock('../src/components/macro/ShortPositionsEuropeSection', () => pane('vendeuses-europe'));
vi.mock('../src/components/macro/BisPolicyRatesSection', () => pane('taux-directeurs'));
vi.mock('../src/components/macro/BisCreditSection', () => pane('credit-pib'));
vi.mock('../src/components/macro/RegimeStressSection', () => pane('regime-stress'));
vi.mock('../src/components/macro/RegimeInflationLiquiditySection', () => pane('regime-inflation'));
vi.mock('../src/components/news/FomcSection', () => pane('fomc'));
vi.mock('../src/components/tools/GoalSimulatorSection', () => pane('objectif'));
vi.mock('../src/components/tools/DcaProjectionSection', () => pane('versements'));
vi.mock('../src/components/tools/ResearchSignalsSection', () => pane('signaux'));

vi.mock('../src/hooks/useMacroEu', () => ({ useMacroEu: dash('eu') }));
vi.mock('../src/hooks/useMacroUs', () => ({ useMacroUs: dash('us') }));
vi.mock('../src/hooks/useMarketNews', () => ({ useMarketNews: counted('news', PENDING) }));
vi.mock('../src/hooks/useFundBook', () => ({
  useFundBook: counted('book', PENDING),
  useFundScorecard: counted('scorecard', PENDING),
  useFundAttribution: counted('attribution', PENDING),
  useFundProposals: counted('proposals', PENDING),
  useFundCommittee: counted('committee', PENDING),
  useFundCommitteeScores: counted('scores', PENDING),
  useFundCommitteeRanking: counted('ranking', PENDING),
}));

import MacroPage, { MACRO_PANELS } from '../src/pages/MacroPage';
import NewsPage from '../src/pages/NewsPage';
import FundPage from '../src/pages/FundPage';
import ToolsPage from '../src/pages/ToolsPage';
import { NAV } from '../src/navigation/manifest.js';
import { FUND_NOT_A_PORTFOLIO } from '../src/components/fund/fundLabels';

const wrap = (ui) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    {ui}
  </QueryClientProvider>
);
const panes = () => screen.queryAllByTestId('panneau').map((e) => e.textContent);
const subsOf = (key) => NAV.find((t) => t.key === key).subs;
const called = () => Object.keys(calls).filter((k) => calls[k] > 0).sort();

beforeEach(() => {
  cleanup();
  for (const k of Object.keys(calls)) delete calls[k];
  dashboards.failed = false;
});

describe('Macro : sept sous-onglets, chacun ses sections', () => {
  const expected = {
    situation: ['bandeau', 'politique'],
    taux: ['courbe', 'courbe-euro', 'taux-reels', 'credit', 'taux-directeurs', 'credit-pib'],
    // F185 : profits, puis les deux sections d'incertitude, chacune un groupe
    // étendu de plus — ajoutées, aucune autre déplacée.
    'inflation-activite': ['inflation', 'activite', 'eurostat-pays', 'cycle', 'pib-temps-reel', 'revisions', 'profits'],
    'liquidite-stress': [
      'liquidite',
      'titres-fed',
      'tresor-us',
      'stress',
      'regime-stress',
      'regime-inflation',
      'ofr',
      'incertitude',
      'incertitude-sujets',
    ],
    'energie-matieres': ['matieres', 'petrole', 'gaz', 'detroits', 'geopolitique'],
    positionnement: ['positionnement', 'primary-dealers', 'vendeuses-europe'],
    agenda: ['publications'],
  };
  // Les sous-onglets dont un bloc lit les deux tableaux de bord.
  const readsDashboards = ['situation', 'inflation-activite'];

  it('les clés et les sections de la page sont celles du manifeste', () => {
    const subs = subsOf('macro');
    expect(subs.map((s) => s.screens[0].panel)).toEqual(subs.map((s) => s.key));
    expect(MACRO_PANELS.map((p) => [p.key, p.sections])).toEqual(subs.map((s) => [s.key, s.sections]));
  });

  it('chaque sous-onglet monte ses sections, et rien qu’elles', () => {
    for (const panel of Object.keys(expected)) {
      for (const k of Object.keys(calls)) delete calls[k];
      render(wrap(<MacroPage panel={panel} />));
      expect(panes(), panel).toEqual(expected[panel]);
      expect(called(), panel).toEqual(readsDashboards.includes(panel) ? ['eu', 'us'] : []);
      cleanup();
    }
  });

  it('la barre d’ancres ne nomme que les sections du sous-onglet', () => {
    render(wrap(<MacroPage panel="taux" />));
    const nav = screen.getByRole('navigation', { name: 'Sections de la page macro' });
    expect([...nav.querySelectorAll('a')].map((a) => a.getAttribute('href'))).toEqual(
      ['#courbe', '#courbe-euro', '#taux-reels', '#credit', '#taux-directeurs', '#credit-pib']
    );
  });

  it('une seule section : pas de barre d’ancres', () => {
    render(wrap(<MacroPage panel="agenda" />));
    expect(screen.queryByRole('navigation', { name: 'Sections de la page macro' })).toBeNull();
  });

  it('une panne des tableaux de bord ne retire que les blocs qui en dépendent', () => {
    dashboards.failed = true;
    render(wrap(<MacroPage panel="inflation-activite" />));
    expect(panes()).toEqual(['eurostat-pays', 'cycle', 'pib-temps-reel', 'revisions', 'profits']);
    expect(screen.getAllByText('Impossible de charger les indicateurs macro')).toHaveLength(2);
  });

  it('une adresse inconnue ouvre Situation ; le sous-onglet suit l’adresse', () => {
    const { rerender } = render(wrap(<MacroPage panel="inconnu" />));
    expect(panes()).toEqual(expected.situation);
    rerender(wrap(<MacroPage panel="positionnement" />));
    expect(panes()).toEqual(expected.positionnement);
  });
});

describe('Actualités : le fil et les réunions, deux sous-onglets séparés', () => {
  it('les clés de la page sont celles du manifeste', () => {
    // F2-i : Mes titres et Dépôts s'ajoutent après les deux de F1-f-3.
    expect(subsOf('actualites').map((s) => s.screens[0].panel)).toEqual(['marche', 'fomc', 'mes-titres', 'depots', 'note', 'agenda']);
  });

  it('Marché lit le fil, sans les réunions', () => {
    render(wrap(<NewsPage panel="marche" />));
    expect(panes()).toEqual([]);
    expect(called()).toEqual(['news']);
  });

  it('Réunions du FOMC ne lit pas le fil', () => {
    render(wrap(<NewsPage panel="fomc" />));
    expect(panes()).toEqual(['fomc']);
    expect(called()).toEqual([]);
  });
});

describe('Fonds : trois sous-onglets, chacun ses routes', () => {
  const expected = {
    livre: ['attribution', 'book', 'scorecard'],
    propositions: ['proposals'],
    comite: ['committee', 'ranking', 'scores'],
  };

  it('chaque sous-onglet du manifeste ne lance que ses requêtes', () => {
    const panels = subsOf('fonds').map((s) => s.screens[0].panel);
    expect(panels).toEqual(Object.keys(expected));
    for (const panel of panels) {
      for (const k of Object.keys(calls)) delete calls[k];
      render(wrap(<FundPage panel={panel} />));
      expect(called(), panel).toEqual(expected[panel]);
      cleanup();
    }
  });

  it('le bandeau « livre fictif » précède chaque sous-onglet', () => {
    for (const panel of Object.keys(expected)) {
      render(wrap(<FundPage panel={panel} />));
      expect(screen.getByText(FUND_NOT_A_PORTFOLIO), panel).toBeTruthy();
      cleanup();
    }
  });
});

describe('Outils : un outil par sous-onglet', () => {
  it('chaque sous-onglet du manifeste monte son outil, et lui seul', () => {
    const panels = subsOf('outils').map((s) => s.screens[0].panel);
    expect(panels).toEqual(['objectif', 'versements', 'signaux']);
    for (const panel of panels) {
      render(wrap(<ToolsPage panel={panel} />));
      expect(panes()).toEqual([panel]);
      cleanup();
    }
  });
});
