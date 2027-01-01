import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it, expect } from 'vitest';
import {
  NAV,
  SHELL,
  TICKER_HEADER,
  EXCLUDED_ROUTES,
  PENDING_ROUTES,
  REMOVED_SCREENS,
  resolveLocation,
  defaultPath,
} from '../src/navigation/manifest.js';
import { MACRO_SECTIONS } from '../src/components/macro/extendedLabels.js';

// jsdom : `import.meta.url` n'y est pas une URL de fichier.
const repo = join(__dirname, '..');
const KEY = /^[a-z0-9-]+$/;
const ROUTE = /^(GET|POST|PUT|DELETE) \/api\/v1\//;
const allSubs = NAV.flatMap((t) => [...t.subs, ...(t.tickerSubs ?? [])]);

describe('onglets', () => {
  // Arbitrage #442 (Daoudi, 2026-11-21) : 7 Fonds, 8 Exclusions, 9 pour la page Outils.
  it('neuf onglets, numérotés 1 à 9 dans cet ordre', () => {
    expect(NAV.map((t) => [t.num, t.key, t.label])).toEqual([
      [1, 'actions', 'ACTIONS'],
      [2, 'screener', 'SCREENER'],
      [3, 'portefeuille', 'PORTEFEUILLE'],
      [4, 'marches', 'MARCHÉS'],
      [5, 'macro', 'MACRO'],
      [6, 'actualites', 'ACTUALITÉS'],
      [7, 'fonds', 'FONDS'],
      [8, 'exclusions', 'EXCLUSIONS'],
      [9, 'outils', 'OUTILS'],
    ]);
  });

  it('chaque onglet a son chemin et au moins un sous-onglet', () => {
    for (const t of NAV) {
      expect(t.path).toBe(`/${t.key}`);
      expect(t.subs.length).toBeGreaterThan(0);
    }
  });

  it('la fiche a les huit sous-onglets du lot 1', () => {
    const actions = NAV.find((t) => t.key === 'actions');
    expect(actions.ticker).toBe(true);
    expect(actions.tickerSubs.map((s) => s.key)).toEqual([
      'synthese', 'cours', 'financiers', 'valorisation', 'risque', 'analystes', 'detention', 'evenements',
    ]);
    expect(actions.subs.map((s) => s.key)).toEqual(['recherche']);
  });

  it('les vues de la fiche : lot 1 (F1-e) et lot 2 (F2-a)', () => {
    const actions = NAV.find((t) => t.key === 'actions');
    const viewsOf = (key) => actions.tickerSubs.find((s) => s.key === key).views?.map((v) => v.key);
    expect(viewsOf('valorisation')).toEqual(['multiples', 'intrinseque', 'bandes', 'pairs', 'rendement-actionnaire']);
    expect(viewsOf('risque')).toEqual(['mesures', 'volatilite']);
    expect(viewsOf('analystes')).toEqual(['consensus', 'estimations', 'historique']);
    expect(viewsOf('synthese')).toBeUndefined();
    expect(viewsOf('cours')).toBeUndefined();
  });
});

describe('clés et libellés', () => {
  it('aucune clé avec accent, majuscule ou espace, à chaque niveau', () => {
    const keys = [
      ...NAV.map((t) => t.key),
      ...allSubs.map((s) => s.key),
      ...allSubs.flatMap((s) => (s.views ?? []).map((v) => v.key)),
    ];
    for (const k of keys) expect(k).toMatch(KEY);
  });

  it('clés uniques dans chaque niveau', () => {
    const uniq = (arr) => new Set(arr).size === arr.length;
    expect(uniq(NAV.map((t) => t.key))).toBe(true);
    for (const t of NAV) {
      expect(uniq(t.subs.map((s) => s.key))).toBe(true);
      if (t.tickerSubs) expect(uniq(t.tickerSubs.map((s) => s.key))).toBe(true);
    }
    for (const s of allSubs) if (s.views) expect(uniq(s.views.map((v) => v.key))).toBe(true);
  });

  it('chaque libellé est une chaîne non vide', () => {
    for (const s of allSubs) {
      expect(s.label.trim()).not.toBe('');
      for (const v of s.views ?? []) expect(v.label.trim()).not.toBe('');
    }
  });

  it('chaque route déclarée porte sa méthode et son chemin complet', () => {
    const routes = [...SHELL.backRoutes, ...TICKER_HEADER.backRoutes, ...allSubs.flatMap((s) => s.backRoutes)];
    for (const r of routes) expect(r).toMatch(ROUTE);
  });

  it('exclusions et suppressions ont un motif', () => {
    for (const m of [...Object.values(EXCLUDED_ROUTES), ...Object.values(REMOVED_SCREENS)]) {
      expect(m.trim().length).toBeGreaterThan(10);
    }
  });
});

describe('couverture des routes (F2-k)', () => {
  const declared = new Set([...SHELL.backRoutes, ...TICKER_HEADER.backRoutes, ...allSubs.flatMap((s) => s.backRoutes ?? [])]);

  it('déclare chacune des routes branchées par le lot 2 du labo (F2-b à F2-j)', () => {
    for (const r of [
      'GET /api/v1/markets/movers',
      'GET /api/v1/portfolio/dca',
      'PUT /api/v1/portfolio/dca/target',
      'GET /api/v1/portfolio/dividends/calendar',
      'GET /api/v1/portfolio/dividends/unrecorded',
      'GET /api/v1/ticker/{symbol}/calendar-dates',
      'GET /api/v1/macro/us/series/{series_key}',
      'GET /api/v1/macro/eu/series/{series_key}',
      'GET /api/v1/macro/us/series/search',
      'GET /api/v1/portfolio/fx/eurusd',
      'GET /api/v1/portfolio/macro-context',
      'POST /api/v1/portfolio/import',
    ]) {
      expect(declared.has(r), r).toBe(true);
    }
  });

  it('une route en attente nomme sa ligne de file, et n’est ni affichée ni exclue', () => {
    // R2-3 (2026-11-23) : le gel du back régénéré porte `/earnings-documents`
    // (back #486, lot 13-2b), qu'aucun écran ne lit encore — en attente de la
    // ligne front F24, pas exclue : la décision d'afficher est prise.
    // R36-2 (2026-11-23) : `/equity-valuation` quitte l'attente, la vue
    // Intrinsèque la lit (fixture produite par la vraie route).
    // R39-2 (2026-11-23) : `/comment-letters` quitte l'attente, Qualité la lit
    // (fixture produite par la vraie route depuis le contact SEC du poste).
    // R52-2 (2026-11-24) : le gel régénéré au back 47ec4c6 porte quatre routes
    // dont l'écran attend un jeu écrit en production pour produire sa fixture
    // (R34-2, R35-2, R40-2, R47-2) : en attente de leur ligne, pas exclues.
    // R34-2 (2026-11-29) : `/presented-statements` quitte l'attente, Financiers
    // la lit (jeu écrit en production le 29/11, fixture de la vraie route).
    // R35-2 (2026-11-30) : `/revenue-segments` passe d'en attente à affichée,
    // le jeu ayant été écrit en production le 30/11 à 05:02 UTC.
    // R45-2 (2026-12-01) : `/earnings-documents` quitte l'attente, le Calendrier
    // en lit les 6-K (le texte des communiqués et le MD&A restent sans écran).
    // R40-2 (2026-12-03) : `/fails-to-deliver` quitte l'attente, Vente à
    // découvert la lit (jeu écrit en production le 02/12). Plus rien n'attend.
    // F112 (2026-12-12) : le gel est régénéré pour les positions vendeuses
    // d'Europe (affichées) ; six routes entrées depuis le 03/12 attendent leur
    // ligne F113 à F115.
    // F113 (2026-12-12) : les trois routes des cours mensuels de la Banque
    // mondiale quittent l'attente, Matières premières les lit.
    // F114 (2026-12-12) : le catalogue des signaux et sa fiche quittent
    // l'attente, Outils › Signaux publiés les lit.
    // F115 (2026-12-12) : la dernière, le volume vendu à découvert en séance.
    // D244 étape 2 (2026-12-25) : régénérer le gel pour les deux routes
    // `/auth/*` a fait apparaître `/fund/attribution`, servie par le back et
    // lue par aucun écran. En attente de la ligne F172, pas exclue.
    // F172 (2026-12-29) : Fonds › Livre fictif la lit, plus rien n'attend.
    // F190 (2026-12-31) : Daoudi a répondu A pour trois routes (ticket #1557),
    // elles reviennent en attente de F191, F192, F193 ; chaque lot retire la sienne.
    // F191 (2026-12-31) : la Synthèse lit les ratios charia, la route quitte l'attente.
    // F192 (2027-01-01) : Marchés › Indices lit la fiche d'un indice, la route quitte l'attente.
    expect(Object.keys(PENDING_ROUTES).sort()).toEqual([
      'GET /api/v1/markets/universe/returns',
    ]);
    for (const [r, m] of Object.entries(PENDING_ROUTES)) {
      // Même règle que `check-route-coverage.mjs` (`QUEUE_LINE`) : une ligne de
      // file du back se nomme R…-… ou F… ; ce test n'admettait que la première
      // forme, alors que le contrôle de la CI admettait les deux.
      expect(m).toMatch(/\b(?:R\d+-\d+[a-z0-9-]*|F\d+[a-z0-9-]*)\b/);
      expect(declared.has(r), r).toBe(false);
      expect(Object.prototype.hasOwnProperty.call(EXCLUDED_ROUTES, r), r).toBe(false);
    }
  });

  it('npm run check:route-coverage passe --strict', () => {
    const pkg = JSON.parse(readFileSync(join(repo, 'package.json'), 'utf8'));
    expect(pkg.scripts['check:route-coverage']).toBe('node scripts/check-route-coverage.mjs --strict');
    expect(pkg.scripts['check:route-calls']).toBe('node scripts/check-route-calls.mjs');
  });

  it('le contrôle en mode strict sort à 0 et compte 0 orpheline', () => {
    const out = execFileSync(process.execPath, [join(repo, 'scripts', 'check-route-coverage.mjs'), '--strict'], {
      encoding: 'utf8',
    });
    // R36-2 : `/equity-valuation` passe d'en attente à affichée (125 → 126).
    // R14-2 : `/islamic-funds` (back #507) entre au gel ET à l'écran dans le
    // même lot, jamais orpheline ni en attente (126 → 127).
    // R39-2 : `/comment-letters` passe d'en attente à affichée (127 → 128,
    // attente 2 → 1, il reste `/earnings-documents`).
    // R52-2 : `/halal-etf-costs` (back #545) entre au gel ET à l'écran dans le
    // même lot (128 → 129) ; quatre routes du même gel passent en attente de
    // leur ligne (1 → 5).
    // R47-2 (2026-11-28) : `/tenk-sections` passe d'en attente à affichée
    // (129 → 130, attente 5 → 4), le jeu étant écrit en production.
    // R34-2 (2026-11-29) : `/presented-statements` passe d'en attente à
    // affichée (130 → 131, attente 4 → 3).
    // F49 (2026-11-30) : `/portfolio/isin/{isin}` (back #743) entre au gel ET à
    // l'écran dans le même lot, lue par le formulaire de saisie (131 → 132).
    // R35-2 (2026-11-30) : `/revenue-segments` passe d'en attente à affichée
    // (132 → 133, attente 3 → 2).
    // R45-2 (2026-12-01) : `/earnings-documents` affichée (133 → 134, 2 → 1).
    // F51 (2026-12-01) : `/dividends/unrecorded` affichée (134 → 135) ; les trois
    // routes fiscales des lots 27 à 29 entrent au gel, sans écran (9 → 12).
    // F52 : `/capital-gains` quitte les exclues, Portefeuille › Fiscalité la lit
    // (135 → 136, exclues 12 → 11).
    // F53 : `/dividends/by-country` suit le même chemin (136 → 137, 11 → 10).
    // F54 : `/tax-sheet` suit le même chemin (137 → 138, 10 → 9).
    // R40-2 (2026-12-03) : `/fails-to-deliver` affichée (138 → 139, 1 → 0).
    // F59 (2026-12-04) : `/macro/us/series/search` (back #845) entre au gel ET à
    // l'écran dans le même lot, Macro › Séries la lit (139 → 140).
    // F112 (2026-12-12) : `/short-positions/aggregated` affichée (140 → 141),
    // six routes en attente (F113 à F115).
    // F113 (2026-12-12) : les trois routes pink-sheet affichées (141 → 144,
    // attente 6 → 3).
    // F114 (2026-12-12) : les deux routes du catalogue des signaux (144 → 146,
    // attente 3 → 1).
    // F115 (2026-12-12) : le volume à découvert en séance (146 → 147,
    // attente 1 → 0).
    // F118 (2026-12-12) : la note du matin (147 → 148).
    // F119 (2026-12-12) : le risque géopolitique (148 → 149).
    // F120 (2026-12-12) : l’agenda unifié (149 → 150).
    // F128 (2026-12-13) : le secteur en détail (150 → 151) ; `/ticker/{s}/all`,
    // retirée du back (R77), quitte les exclues (9 → 8).
    // F129 (2026-12-13) : les réactions autour des événements (151 → 152).
    // F130 (2026-12-13) : douze industries pendant les récessions (152 → 153).
    // F139 (2026-12-17) : les reperes du secteur et du pays (153 -> 154).
    // D244 étape 2 (2026-12-25) : gel régénéré au back 2c09252 — 162 → 165
    // routes. `POST /auth/login` et `/auth/logout` sont lues par la coquille
    // dans le même lot (154 → 156) et `/fund/attribution` passe en attente
    // de F172 (0 → 1). Eurostat par pays (back #1448) : 156 → 157. BRI (back #1450) : les deux routes `/macro/bis/*`, lues sous Macro › Taux : 157 → 159. Trésor américain (#1449) et OFR (#1452) : 159 → 161. Banque mondiale (#1451), Macro › Pays : 161 → 163.
    // F172 (2026-12-29) : `/fund/attribution` affichée sous les lignes du livre
    // (163 → 164, attente 1 → 0).
    // F176 (2026-12-29) : `/portfolio/close-check` (back #1443) entre au gel ET
    // à l'écran dans le même lot, lue par Portefeuille › Synthèse (164 → 165).
    // F179 (2026-12-29) : `/markets/forex/{pair}` (back #1498) entre au gel ET à
    // l'écran dans le même lot, lue par Marchés › Devises au clic (165 → 166).
    // F180 (2026-12-29) : `/markets/commodities/{symbol}` (back #1501) entre au
    // gel ET à l'écran dans le même lot, lue par Matières premières au clic (166 → 167).
    // F182 (2026-12-30) : `/markets/offexchange-short-share` (back #1507) entre au
    // gel ET à l'écran dans le même lot, lue par Marchés › Indices (167 → 168).
    // F183 (2026-12-30) : `/macro/us/series/{series_key}/detail` (back #1510)
    // entre au gel ET à l'écran dans le même lot, lue par Macro › Taux au clic (168 → 169).
    // F186 (2026-12-30) : `/macro/eu/curve/{variant}/{key}/detail` (back #1515)
    // entre au gel ET à l'écran dans le même lot, lue par Macro › Taux au clic (169 → 170).
    // F188 (2026-12-30) : `/ticker/{symbol}/fundamentals/as-of` (back #1525) entre au
    // gel ET à l'écran dans le même lot, lue par Financiers › À une date (170 → 171).
    // F190 (2026-12-31) : gel régénéré au back 9cdd607 (177 → 186 routes), les
    // sept routes écartées depuis le 28/12 y entrent : quatre « Claude seul »
    // exclues (8 → 12), trois dont l'écran est décidé en attente de F191 à F193
    // (0 → 3). Affichées inchangées : aucun écran ajouté.
    // F191 (2026-12-31) : `/ticker/{symbol}/shariah-ratios` quitte l'attente,
    // lue par la Synthèse sous la carte halal (affichées 171 → 172, en attente 3 → 2).
    // F192 (2027-01-01) : `/markets/indices/{symbol}` quitte l'attente, lue par
    // Marchés › Indices au clic sur un indice (affichées 172 → 173, en attente 2 → 1).
    // Badges matières premières (2027-01-01) : `/markets/commodities-performance`
    // et `/macro/cftc/positioning/{contract}/history`, ajoutées au gel et lues
    // par Marchés › Matières premières (affichées 173 → 175).
    // F200 (2027-01-01) : `/macro/states/petroleum-gas/{country}`, ajoutée au gel
    // à la main et lue par Macro › Pays (affichées 175 → 176).
    expect(out).toContain('affichees : 176 / exclues : 12 / en attente : 1 / orphelines : 0');
    expect(out).toContain('non placees : 0');
    expect(out).toContain('OK (strict)');
  }, 60000);
});

describe('sections de la page Macro', () => {
  // La page compte vingt-trois sections : chacune trouve UN sous-onglet.
  it('chaque id de MACRO_SECTIONS est placé exactement une fois', () => {
    const macro = NAV.find((t) => t.key === 'macro');
    const placed = macro.subs.flatMap((s) => s.sections);
    expect([...placed].sort()).toEqual(MACRO_SECTIONS.map((s) => s.id).sort());
    expect(placed.length).toBe(MACRO_SECTIONS.length);
  });
});

describe('resolveLocation', () => {
  it('fiche avec vue, symbole mis en capitales', () => {
    expect(resolveLocation('/actions/aixa.de/financiers/qualite')).toEqual({
      tab: 'actions', symbol: 'AIXA.DE', sub: 'financiers', view: 'qualite',
    });
  });

  it('sous-onglet sans vue', () => {
    expect(resolveLocation('/macro/taux')).toEqual({ tab: 'macro', sub: 'taux', view: null, symbol: null });
    expect(resolveLocation('/outils/versements')).toEqual({ tab: 'outils', sub: 'versements', view: null, symbol: null });
  });

  it('accueil de la recherche et fiche nue', () => {
    expect(resolveLocation('/actions/recherche')).toEqual({ tab: 'actions', sub: 'recherche', view: null, symbol: null });
    expect(resolveLocation('/actions/RIO')).toEqual({ tab: 'actions', sub: null, view: null, symbol: 'RIO' });
  });

  it('onglet nu : sous-onglet à null, la coquille redirigera', () => {
    expect(resolveLocation('/fonds')).toEqual({ tab: 'fonds', sub: null, view: null, symbol: null });
  });

  it('requête et ancre ignorées', () => {
    expect(resolveLocation('/marches/seances?at=x#haut')).toEqual({ tab: 'marches', sub: 'seances', view: null, symbol: null });
  });

  it.each([
    '/', '', '/foo', '/actions/RIO/inexistant', '/actions/RIO/cours/vue', '/macro/taux/courbe',
    '/marches/indices/x/y', '/portfolio', '/ticker/RIO/overview',
  ])('adresse inconnue du manifeste : %s', (p) => {
    expect(resolveLocation(p)).toBeNull();
  });
});

describe('defaultPath', () => {
  it('premier sous-onglet de chaque onglet', () => {
    expect(defaultPath('marches')).toBe('/marches/apercu');
    expect(defaultPath('portefeuille')).toBe('/portefeuille/synthese');
    expect(defaultPath('fonds')).toBe('/fonds/livre');
    expect(defaultPath('outils')).toBe('/outils/objectif');
  });

  it('ACTIONS : l’accueil, ou la synthèse de la fiche', () => {
    expect(defaultPath('actions')).toBe('/actions');
    expect(defaultPath('actions', 'RIO')).toBe('/actions/RIO/synthese');
  });

  it('chaque chemin par défaut se résout', () => {
    for (const t of NAV) expect(resolveLocation(defaultPath(t.key, t.ticker ? 'EOG' : undefined))).not.toBeNull();
  });

  it('onglet inconnu : la racine', () => {
    expect(defaultPath('inconnu')).toBe('/');
  });
});
