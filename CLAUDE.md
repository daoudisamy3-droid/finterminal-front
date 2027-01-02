# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm install
npm run dev        # Vite dev server on :5173 (host: true)
npm run build      # production build to dist/
npm run preview    # serve dist/ on :5173
npm run smoke      # after build: Chromium opens every route, fails on an uncaught exception or a blank screen
```

**CI (`.github/workflows/ci.yml`) runs on every PR and on `main`**: `npm run build`, then every `check:*` enumerated from `package.json`, then `npm run smoke`. Since F1-c `PAGES` in `scripts/smoke-pages.mjs` is **derived from the manifest** (every tab, sub-tab and view, the ticker on AAPL) plus every screen's old address and one unknown address — 82 pages, four browser tabs at a time, 127 s measured on 2026-11-21; 89 since F2-a's seven ticker views — and the smoke also fails when a redirect does not land where `legacyToNew`/`defaultPath` say, or when the unknown address does not show « Page introuvable ». An old address added to the registry must go into `ANCIENNES` there (`check:lazy-routes` refuses it otherwise). The smoke runs with no reachable back (no key, no CORS origin), so it proves each page renders its error states without crashing — not that data shows. `node scripts/smoke-pages.mjs --base <url> --captures <dir>` points it at a served front (production after a merge) and saves a full-page capture per route.

**Vitest arrived with F1-a (2026-11-20, ported from the lab)** — Vitest 3.2 + jsdom + Testing Library, config in the `test` block of `vite.config.js`, tests under `tests/**/*.test.{js,jsx}`. It runs as **`npm run check:unit`**, so the CI's `check:*` sweep runs it with no workflow change; there is deliberately no bare `npm test`, which the sweep would never see. Vitest stays on 3.2.x (4 and later need Vite ≥ 6). There is still no linter, formatter, or TypeScript. Verification is otherwise done by `npm run build`, the **twenty-seven `npm run check:*` scripts** (**4 374 assertions**, counted 2026-10-10 by running all twenty-seven and reading each **exit code** — not estimated; replayed on real production payloads frozen under `scripts/fixtures/`), and running `npm run dev` to look at the page.

**BOTH SIGNALS ARE NECESSARY, and the exit code is the only reliable one.** Measured 2026-10-05: **all the `check:*` scripts returned 0 on a syntactically INVALID JS file** that only `npm run build` refused. The scripts import pure modules; they do not parse the JSX. Run both, and read `echo $?` for each. Beware also that a pipe (`| tail`) overwrites npm's exit code — use `${PIPESTATUS[0]}` or redirect to a file.

**A script that is not declared in `package.json` never runs.** `check:cones-iv` was written with 272 assertions and left out of the `scripts` block, so every sweep reported "all green" without ever executing it — and it was failing 4 assertions at the time. The sweep enumerates `package.json`, not `scripts/*.mjs`: an undeclared file is invisible to the only signal this repo trusts. **Declare the script in the same commit that creates it**, and check the two counts moved.

**Read the EXIT CODE, never grep for a success phrase.** The scripts announce success in **four different wordings** — « TOUT PASSE — 82 vérifications », « 31/31 vérifications passées », « OK — 48/48 vérifications passent », « 183/183 vérifications passent ». A grep for any one of them reported « 13 scripts failing » while all nineteen were passing. `npm run check:x; echo $?` is the only reliable signal, and a script that fails exits 1. `npm start` is the Railway production entrypoint (`vite preview` on `$PORT`); `vite.config.js` whitelists `*.up.railway.app` for preview.

Requires `.env` with `VITE_API_BASE_URL` (see `.env.example`); defaults to `http://localhost:8000`. (`VITE_WM_URL` is no longer read: the WorldMonitor page left with F1-c.)

## Stack

React 18 + Vite, plain JSX (no TS), React Router v7 (declarative mode, `BrowserRouter` + `useRoutes`, since F1-c), TanStack Query v5, axios, Tailwind, `lightweight-charts` (price charts), `recharts` (macro/fundamentals charts) and `echarts` (the correlation matrix only, lazy, F4-e), `lucide-react` icons.

**Component catalogue (F4-f, 2026-11-24).** `@ladle/react` **5.1.1 exact**, dev only (MIT; nothing of it enters the app bundle). `npm run ladle` serves it, `npm run ladle:build` writes `dist-ladle/` (gitignored), and `check:ladle` runs that build so the CI sweep keeps it green. Config in `.ladle/` (`config.mjs`; `components.jsx` = a network-less `QueryClient` with `enabled: false`, a `MemoryRouter`, and the Ladle « Thème » switch forwarded to `useUiStore.setTheme`, so the charts re-read their colours). Stories sit beside their component as `*.stories.jsx` (`Panel`, `BlockGroup`, `DataTable`, `VirtualList`, `EChart`); they take their data as props, call no hook of `src/hooks/` and no `lib/api`, carry no hex, and label every demonstration value « exemple ». **`TickerTape` has no story** (it reads three network hooks) and there is no `Logo` component to catalogue. `tests/stories.test.js` pins all of this.

## Architecture

This is a **read-only frontend** over a separate FinTerminal backend (`finterminal-back`). It owns no business data — every view is a query against `/api/v1/*`.

### Data flow

```
page/tab component → hooks/useXxx.js → lib/api.js (axios) → backend
                                     ↓ select:
                            utils/tickerData.js normalizer → component
```

Three layers, each with a strict job:

1. **`src/lib/api.js`** — the only place that knows URLs. All ticker data goes through one generic endpoint, `fetchTickerData(symbol, family)` → `/api/v1/ticker/{symbol}/{family}`, where `family` is one of `TICKER_FAMILIES`. Non-ticker data (portfolio, markets, macro) has its own named fetcher.
2. **`src/hooks/useTickerXxx.js`** — one hook per family. Each is a thin `useQuery` wrapper that sets the query key, `enabled: !!symbol`, a `staleTime`, and a `select` normalizer. Hooks contain no rendering and no shape logic.
3. **`src/utils/tickerData.js`** — all the shape logic. Every `extractXxx` / `normalizeXxx` / `computeXxx` lives here.

### The shared key is in the bundle — it is not a secret

`src/lib/api.js` sends `X-FinTerminal-Key` on every request, read from
`VITE_API_KEY` at build time. It must match `FINTERMINAL_API_KEY` on the back
exactly.

**Vite inlines the value into the JavaScript it serves.** Anyone who opens
devtools can read it. It moves the API from "open to whoever knows the URL" to
"open to whoever looks" — it stops opportunistic scanning and indexing, and
nothing more. Never call it authentication, and never put a value here whose
leak would cost anything. Closing the portfolio for real needs auth on the
front, and **that is what D244 step 2 does** — see below.

The back measured the starting point on 2026-08-20: `curl` with no header
served `/api/v1/portfolio/transactions`, the named personal portfolio.

### Accès propriétaire — un jeton obtenu à l'exécution, jamais compilé (D244)

Le back a ouvert la voie en trois temps, et l'ordre est une contrainte de
sûreté que le dépôt back documente mot pour mot : **1.** il ACCEPTE
l'identifiant sans l'exiger et journalise les routes personnelles servies sans
lui ; **2.** le front l'ENVOIE ; **3.** le back l'EXIGE. Ce dépôt porte
l'étape 2.

`src/lib/ownerSession.js` garde le jeton, `src/lib/api.js` l'envoie et
l'oublie, `src/utils/ownerAccess.js` lit l'état servi,
`src/components/shell/OwnerAccessControl.jsx` est le voyant et le panneau de
saisie de `StatusBar`, libellés dans `ownerAccessLabels.js`.
`tests/accesProprietaire.test.jsx` (29 tests) épingle tout cela.

- **Rien n'est compilé dans l'artefact.** Le mot de passe est saisi, envoyé
  dans le CORPS de `POST /api/v1/auth/login`, et jamais gardé ; seul le jeton
  signé que le back rend est conservé, en `sessionStorage` (un
  rafraîchissement ne déconnecte pas, un onglet fermé si). Mesuré sur le
  bundle construit : **1** occurrence de `X-FinTerminal-Owner`, **0** de
  `FINTERMINAL_OWNER_PASSWORD`, `OWNER_KEY` et `SESSION_SECRET`.
- **LE COOKIE DE SESSION NE PEUT PAS SERVIR EN PRODUCTION, et c'est mesuré,
  pas supposé.** Le back pose bien `finterminal_session`, mais (1)
  `up.railway.app` est sur la Public Suffix List — ligne **16045** du
  `public_suffix_list.dat` officiel, 17 290 lignes, relevé le 2026-12-25 —
  donc le front et le back sont deux **sites** distincts et aucun cookie
  `SameSite=Strict`/`Lax` ne traverse ; (2) `app/main.py` pose
  `allow_credentials=False` par décision écrite. D'où le jeton en **en-tête**.
  Le cookie reste bon en local, où les deux tournent sur `localhost`.
- **L'en-tête part sur CHAQUE appel, pas seulement sur les routes
  personnelles.** C'est le back qui décide ce qui est personnel
  (`app/owner_access.py` dérive ses motifs de ses propres routes, **43 sur
  170** mesurées) ; une liste recopiée ici divergerait à la première route
  ajoutée. Coût nul : l'appel est déjà préflighté par `X-FinTerminal-Key`.
- **Seul un 401 efface le jeton.** Un 403 n'est pas un défaut d'identifiant,
  un 429 est une limite de tentatives, un 503 est une panne — effacer sur l'un
  d'eux déconnecterait l'écran pour une raison étrangère. Un test couvre les
  quatre.
- **Le voyant dit ce que le BACK pense, pas ce que le front espère.** Il lit
  `access_control.owner_configured` et `owner_authenticated` sur la MÊME
  requête `/api/v1/health` que `SVC` et `JEUX` — aucune requête de plus — et
  les deux champs sont des **tri-états** : un corps sans eux est une version
  de back antérieure (`ACCÈS ?`), jamais un « non ». Jeton détenu +
  `owner_authenticated: false` = jeton **refusé**, et l'écran le dit.
  `owner_configured: false` donne « ACCÈS OUVERT » : les routes personnelles
  sont servies sans identifiant, et le taire serait le pire des silences.
- **L'étape 3 ne se valide pas sur l'état du dépôt.** Le back ne doit devenir
  strict qu'après que `grep -c "X-FinTerminal-Owner"` sur le bundle
  **réellement servi** rende 1 — c'est exactement ce qui avait failli valider
  à tort l'étape 2 de la clé partagée, où la variable était posée sur Railway
  et la PR front non mergée.

Le gel du back régénéré pour ce lot passe de 162 à 165 routes : les deux
`/auth/*`, lues par la coquille dans le même lot, et `GET /fund/attribution`,
servie par le back et lue par aucun écran — en attente de la ligne **F172**,
pas exclue. Le fichier change de nom avec sa date
(`scripts/fixtures/back_routes_2026_12_25.json`) : un gel daté du 21/11 qui
porte les routes du 25/12 est exactement le genre de nom qui ment.

Two consequences worth knowing before debugging something odd:

- **Every request is now preflighted.** A custom header is not CORS-safelisted,
  so the browser sends `OPTIONS` before each `GET`. The back answers
  `access-control-max-age: 600`, so that is one preflight per distinct URL per
  10 minutes — measured at 60-200 ms against calls that run from 70 ms to 10 s.
- **A CORS error may not be a CORS problem.** The back restricts origins to the
  production front and `localhost:5173`. Serving the front from any other
  origin, or mistyping the key once the back enforces it, surfaces as a CORS
  message in the console rather than as the 401 or 403 it really is.

### The backend response envelope is the central complexity

Endpoints return `{ source, data }` where `source` identifies the upstream provider (`yfinance`, `fmp`, `edgar`, …) and `data`'s **shape differs per provider for the same family**. Concretely: fundamentals arrive either as FMP arrays-of-year-rows or as yfinance dicts-keyed-by-metric-then-date; earnings come as `epsEstimated` or as `'EPS Estimate'`; news is flat or nested under `content`.

So normalizers in `tickerData.js` sniff the shape and branch (`normalizeFundamentalsFMP` vs `normalizeFundamentalsYF`, `isFMPForward` vs `isYFRecommendations`). Two helpers carry this:

- `unwrapTickerData(response)` — pulls `.data`, collapsing a single-element array to its element.
- `pick(obj, ...keys)` — first non-null/non-empty of several candidate field names, which is how provider field aliases get merged (`pick(d, 'price', 'currentPrice', 'regularMarketPrice')`).

**When adding a family or field, extend the normalizer rather than reading raw API fields in components.** Components should only ever see the normalized shape.

Some families are provider-gated on purpose: `extractInsiderTransactions` returns empty unless `source === 'edgar'`, and `SmartMoneyTab` renders `DataUnavailable` in that case rather than degrading. Don't "fix" that by falling back to another shape.

### Query keys and cache tiers

Keys are positional arrays: `['ticker', symbol, family]`, `['markets', 'forex']`, `['macro', 'us']`. `staleTime` encodes how fast the data moves and should match the data, not be copy-pasted: quotes 1 min (+`refetchInterval`), markets 5 min, macro 6 h, holders/fundamentals 24 h. Global defaults live in `src/lib/queryClient.js` (`retry: 1`, no refetch on focus).

### Routing and page shell

**The addresses are DEDUCED from the navigation manifest (F1-c, 2026-11-21).** `src/main.jsx` holds the **screen registry** `SCREENS` — key = the screen's *old* address (`'/portfolio'`, `'/ticker/:symbol/valuation'`), value = a `lazy(() => import(...))` component (F16, 2026-11-20: the entry file went from 2 156,74 Ko in one piece to 204,47 Ko; 229,64 Ko / 74,47 Ko gzip after React Router 7) — and `useRoutes(buildRoutes(SCREENS))`. `src/navigation/routes.jsx` turns the manifest into routes: each address mounts the `screens` of its place (a view mounts its own `view.screen`; a sub-tab without views mounts all of its screens stacked — Synthèse = Vue d'ensemble then Halal; a page with sub-tabs gets `panel`, so `/marches/secteurs` opens Markets on Sectors). **Since F1-f-1 the place element is keyed by the list of mounted screens, not by the address**: going from `/screener/us` to `/screener/monde` keeps the SAME page instance, which reads `panel`/`view` on every render (no `useState(panel)` copy anywhere since F1-f-2), so typed filters survive; `tests/routes.test.jsx` pins it. A bare tab goes to its first sub-tab, a bare sub-tab to its first view, a bare ticker to its Synthèse; any other address goes through `legacyToNew` (query and hash kept: `/portfolio#nouvelle` still opens the form) or renders `NotFound` (« Page introuvable », lazy too). A screen named by the manifest and missing from the registry makes `buildRoutes` throw. `tests/routes.test.jsx` (with fake screens) pins every address of the manifest, every old address and the unknown ones. `Suspense` wraps the routes (`RouteFallback plein`) and, inside `TickerPage`, the `Outlet` alone; `RouteErrorBoundary` catches a chunk that no longer exists after a deploy (declarative mode on purpose: a data router would catch render errors in its own English error element before it). `npm run check:lazy-routes` refuses a static page import, a registry entry that is not lazy, and a manifest or old address missing from the smoke. `/actions/:symbol` is a layout route mounting `TickerPage` (`TickerHeader` and an `<Outlet/>` in its own `Suspense`). Since F1-d the ticker's sub-tabs and views are the SHELL's (`SubTabs`, `ViewTabs`, read from the manifest); **Since F1-e (2026-11-21, lab lot 1 task 7) a view mounts ONE pane**: `placeElement` passes the view key as a `view` prop, and the screen renders only that part with only its hooks — `SmartMoneyTab` (`inities` /insiders, `institutions` /holders, `vente-a-decouvert` /short-interest, `hors-bourse` /off-exchange, `blocs` /ownership-filings; it used to fire four routes on every opening), `NewsTab` (`actualites`, `alertes`, `depots-sec`; its local `useState` toggle is gone, the shell's `ViewTabs` chooses) and `FundamentalsTab` (`etats` = TTM + the three statements, `historique-long` = the long section alone). An absent or unknown key opens the first view. `tests/ficheVues.test.jsx` pins which hooks each view calls. **F2-a (2026-11-21, lab lot 2 task 1) splits the last three single-view tabs the same way**: `ValuationTab` — `multiples` (the four cards, `InfoAmountsBlock`, `SolvencyBlock`: `/ratios`, `/quote`, `/dividends-splits`, `/quality`), `intrinseque` (selectors + `/dcf`), `bandes` (its own `years` + `/valuation-bands`), `pairs` (`/relative-valuation` then the also-viewed block), `rendement-actionnaire` (its own `years` + `/shareholder-returns`; the two depth selectors no longer drive each other); `RiskTab` — `mesures` (`/risk-metrics` + the GARCH card) and `volatilite` (cone, hourly range, implied — no `/risk-metrics` read); `AnalystsTab` — `consensus` (price target, recommendations, trend), `estimations` (forward, growth, revisions), `historique` (analyst actions, earnings surprises), each waiting only for its own queries. The old `/ticker/:s/valuation|risk|analysts` addresses lead to the first view. Pinned by `tests/ficheVuesLot2.test.jsx`; the heavy blocks keep their `LazySection` and the literals the per-block checks grep. `TickerTabs` is deleted; the tab-order assertions of `check:valuation`, `check:risk-quality` and `check:off-exchange` read the manifest instead. Adding a ticker screen means: lazy + registry entry in `main.jsx`, its place (and view) in the manifest, file in `ticker-tabs/`. `/monde` (WorldMonitor) is gone: its address redirects to 1 ACTIONS.

**The nine-tab navigation manifest (F1-b, 2026-11-21) drives the router since F1-c.** `src/navigation/manifest.js` describes the terminal's tree — 1 ACTIONS … 6 ACTUALITÉS from the lab, plus 7 FONDS, 8 EXCLUSIONS, 9 OUTILS (back arbitration `#442`) — and, for every sub-tab, which screens it mounts (`screens`: the registry key plus the local sub-tab id; for a view, `screen`) and which back routes that screen reads. `src/navigation/legacyRedirects.js` maps every old address to its new place. 1 ACTIONS › Recherche mounts today's home (`/`) as the lab did; its position cards move to 3 PORTEFEUILLE › Synthèse later. `npm run check:route-coverage` re-runs the F0 measurement (`measure-route-coverage.mjs`, which now reads `lazy(() => import(…))` pages — since F16 it saw none) against the back freeze `scripts/fixtures/back_routes_2026_12_25.json`, and fails on a declared route its screen does not reach, a page with no place, an address whose redirect does not land on its screen, or a bad exclusion; reached-but-undeclared routes are listed and only fail with `--strict`. **A lot that wires a new back route regenerates the freeze** (command at the top of the check) **and declares the route in the manifest.** Measured per page: two sub-tabs on the same page (Portfolio, Macro) are not told apart by the check.

**The terminal shell (F1-d, 2026-11-21, ported from lab lot 1 task 6) wraps EVERY address**: `buildRoutes(SCREENS, AppShell)` makes `src/components/shell/AppShell.jsx` a pathless layout route around all routes, « Page introuvable » included. Top to bottom: `StatusBar` (brand, `SVC OK / — / …` light over `GET /api/v1/health` refetched every 60 s with `retry: 0`, the failure reason relayed in the tooltip without inventing a network cause; Paris clock), `CommandLine` (prompt mirroring the address; a typed manifest command such as « MACRO TAUX » navigates, otherwise the name search of the former top bar — `useNameSearch` over `/search`, grouped by company, ADR warning, never « the first listing found »), `MainTabs` (the nine tabs, the address's tab lit, ticker included), `SubTabs`, `ViewTabs`; then the `UniverseRail` (open positions and watchlist, same query keys as the Portfolio screens, NOT mounted under 900 px) beside `<main id="contenu">`, which scrolls and holds the screen in its own `Suspense`. Shortcuts (`shortcutFor`, pure): Alt+1…Alt+9 by physical key (`code`, AZERTY-safe, AltGr ignored), even from a field; « / » focuses the command line except inside a field; F1-F12 never taken. **Pages carry no chrome any more**: no `Sidebar`, no `TopBar` (both deleted, with `SymbolSearchBox`), their old `<main>` became a `<div>` keeping its padding. Entry file 229,64 → 370,14 Ko because axios/`api.js`, the `fr` locale and the old top bar, which every first screen already loaded as separate chunks, now sit in it; total JavaScript 2 220 → 2 218 Ko. `measure-route-coverage.mjs` adds the shell's import closure to every page (it reads the second argument of `buildRoutes`), so `SHELL.backRoutes` (search, health, summary, watchlist) must be reached everywhere. Tests: `tests/shell.test.jsx`. **F1-d2 (2026-11-21) adds the Ctrl+K palette and the adjustable rail.** `CommandPalette.jsx` (cmdk + `@radix-ui/react-dialog`, used directly — no shadcn wrapper, nothing under `src/components/ui/`) is `lazy` in `AppShell` and mounted on the FIRST Ctrl+K only: a 55,57 Ko chunk (19,11 Ko gzip) the entry file does not carry (entry 370,16 → 375,49 Ko after F1-e). It lists the manifest's commands filtered word by word by `matchEntries` (`navCommands.js`, the same derivation as the command line, ids unique) and the `/search` listings by `useNameSearch`; cmdk filters nothing (`shouldFilter={false}`, the server already ordered the listings) and Enter opens the HIGHLIGHTED row, never « the first listing found »; the ADR-first warning is shown there too. Shortcuts in `shortcutFor`: Ctrl+K / Cmd+K even from a field (not AltGr+K); « [ » folds/unfolds the rail outside a field, AltGr accepted for that key only (AZERTY « [ » is AltGr+5), and does nothing under 900 px. The rail (`ResizableRail.jsx`, rules in `railWidth.js`, pure) is in PIXELS so a chosen width does not move with the window: default = F1-d's 14 % between 150 and 260 px, range 150-360, keyboard on the `separator` (arrows ±16 px, Home/End, Enter folds), mouse drag, double-click = default; folded it keeps a 36 px column and `UniverseRail` is NOT mounted. Width and fold are stored in `localStorage` `ft.rail`; an absent, unreadable or refused storage gives the default, never an invented width. No resizable-panels library: one width did not justify it.

**`MarketsPage` and `ScreenerPage` read their sub-tab from the ADDRESS and carry no bar of their own (F1-f-1, 2026-11-21).** The shell's `SubTabs` is the only bar, and a click there changes the address; before, a local `useState` switched the panel while the address stayed put, so a copied link or a reload reopened the wrong one. `MarketsPage` maps the ten `panel` keys (F2-b added `apercu`, first, so `/marches` and `/markets` open it; 62 manifest addresses) of the manifest to its panels in `PANELS` (`SubTabNav.jsx` deleted; `check:route-coverage` now reads the keys there); `ScreenerPage` keeps `VIEWS` (`filters`, `insiders`, `global` — the world pre-selection is a view rather than one more filter because the two read **two different referentials**) and **a view only fires its own requests**: `useScreener(params, enabled)` and `useScreenerOptions(enabled)` are off outside `filters`, so `/screener/monde` and `/screener/inities` no longer read `/screener` nor its options. Pinned by `tests/sousOngletsAdresse.test.jsx`.

**Macro, News, Fund and Tools read their sub-tab from the ADDRESS too (F1-f-3, 2026-11-21) — the lab's lot 1 is fully ported.** Each page has its `PANELS` (keys = the manifest's `panel`, read by `check:route-coverage` through `PANEL_SOURCES`); an absent or unknown key opens the first sub-tab. **`MacroPage`** mounts only its sub-tab's sections (`PANELS[].sections` = the manifest's `sections`, pinned by `tests/sousOngletsAdresseF1f3.test.jsx`), rendered in `MACRO_SECTIONS` order from the `SECTIONS` table (each `<LazySection id="…">` literal kept, the per-section checks grep it); `MacroNav` takes `sections` and anchors only those, no bar for a one-section sub-tab. The two dashboards (`/macro/us/dashboard`, `/macro/eu/dashboard`) are no longer read on page mount but by the `Dashboards` wrapper around the four blocks that need them (banner, policy, inflation, activity), so only Situation and Inflation et activité read them — shared query key, one request each — and their outage now removes those blocks only, not the other sections (before: the whole page). **`NewsPage`**: `marche` = the Finnhub feed (`MarketFeed`, the only `useMarketNews` call), `fomc` = `FomcSection`; opening the FOMC sub-tab no longer reads the feed (60 calls/min quota). **`FundPage`**: `livre` (scorecard + book), `propositions` (journal), `comite` (scores, ranking, claims) — each fires only its routes, where every sub-tab used to fire all six; the « livre fictif » banner stays above every sub-tab. **`ToolsPage`**: `objectif`, `versements`, one tool each. `check:fomc` and `check:dca-projection` pinned the stacked order of the old page; they now pin the `PANELS` entries (guards moved, not removed).

**`PortfolioPage` reads its sub-tab from the ADDRESS too, and mounts ONE panel (F1-f-2, 2026-11-21).** `PortfolioTabs` is deleted. `PANELS` maps the manifest's eight `panel` keys — `synthese`, `performance`, `risque`, `transactions`, `dca`, `watchlist`, `fiche-ordre`, `taille` — to a panel; an absent or unknown key opens Synthèse. The old « Portefeuille » local tab (the whole page in one block) is split along the lab's task 8: **Synthèse** = header (rate, source, pricing note), `PerformanceHeader`, `PortfolioValueChart`, the four KPI cards and the P&L detail, `SectorExposureCard`, open positions; **Performance** = `PerformanceCard` then `BenchmarkSection`; **Risque** = `RiskSection` then `StressHistoricalSection`; **Transactions** = the form (`#nouvelle`), `TransactionsTable`, closed positions; **DCA** = since F2-c the target against the deposits, then dividends received (total then the open lines that received some), then upcoming dividends — see « Portefeuille › DCA (F2-c) » below. **Only Synthèse, Transactions and DCA read `/summary`** (`SummaryGate`); before, opening the portfolio fired `/summary`, `/history`, `/benchmark`, `/performance`, `/risk`, `/stress/historical` and `/transactions` at once, and a `/summary` outage also hid the entry form and the register, which do not depend on it — now only the closed positions fall. The form moved, so `legacyToNew(pathname, hash)` sends `/portfolio#nouvelle` to `/portefeuille/transactions` (`ANCHORED`), and the home's « Ajouter une transaction » link points there. The home's position cards are NOT moved into Synthèse in this lot (still under 1 ACTIONS › Recherche). `check:sizing` and `check:order-ticket` now pin the `PANELS` entries instead of the old bar.

## Conventions

**Language.** The UI is French. All labels, empty states, error strings, and row labels are French; numbers and dates are formatted with `fr-FR` / `date-fns` `fr` locale via `src/utils/format.js` and `src/utils/date.js`. Code identifiers and comments stay English-ish, but user-facing strings must be French.

**Missing data never throws.** Formatters return `'—'` for null/undefined/NaN. Normalizers return `null` or `[]`, never partial garbage. Components handle **four** states explicitly, in this order:

1. `isLoading` → `<LoadingSkeleton/>`
2. `data.unavailable` → `<DataUnavailable reason={data.detail}/>` — see the coverage contract below
3. `isError` or no data → `<DataUnavailable reason="…" />`
4. content

`SmartMoneyTab` is the reference implementation (both `InsidersPane` and `HoldersPane`). The `unavailable` check must come **before** `isError`: a coverage limit is not a failure, and reporting it as one tells the user to retry something that will never change.

**Out-of-coverage is a value, not an error.** Back families answer `404` with a flat body `{error: "out_of_coverage", detail, symbol}` when the resource does not exist for that ticker. The ticker exists; the resource does not, and never will.

**The refusal carries its own reason, and they are no longer the same reason.** Back PR #117 opened `fundamentals/long` and `quality` to non-US quotations, read from normalised annual statements instead of the SEC — measured 2026-09-19, both answer `200` on ASML.AS, AIXA.DE, RIO.L, 7203.T and NPN.JO. One `out_of_coverage` code now covers **three distinct justifications**: `governance`, `holders`, `insiders`, `filings` and `filing-alerts` still say « couverture SEC limitée aux émetteurs US » (true — they read SEC documents); the four depth families (`dcf`, `valuation-bands`, `cost-of-capital`, `shareholder-returns`) say they need ten fiscal years and a dated share count; `relative-valuation` says the SEC `frames` API only knows `us-gaap`.

So **never wrap a refusal in a house sentence naming a cause.** The one that used to sit above these blocks — « Cet émetteur est hors de la couverture SEC » — contradicted, two lines below it, the server `detail` saying `/fundamentals/long` answers. `refusalView` in `utils/nonUsCoverage.js` is the single translation site: it states only that this is not an incident, then renders the server's `detail`. A back test asserts « couverture SEC limitée » is absent from those five refusals; do not reintroduce it in the front.

`fetchTickerData` intercepts exactly that case — a 404 **and** `error === "out_of_coverage"` — and returns `{unavailable: true, detail, symbol}` instead of throwing. Every other status, and any 404 without that marker (`"Ticker X introuvable"`), still throws. `fetchTickerPeers` does the same for its own `data_unavailable` marker.

The marker then has to survive the pipeline: **`extract*` normalizers must pass it through** rather than collapsing it to `null` (`extractHolders` and `extractInsiderTransactions` both do), so the component can render the back's own `detail` rather than a generic reason.

Five EDGAR families are wired today: `holders` and `insiders` (`SmartMoneyTab`), `fundamentals/long` (`FundamentalsTab`, additive section with its own four states), `ownership-filings` (`SmartMoneyTab`, full-width pane), and `governance` (its own tab). `filings` and `filings/search` are declared in `TICKER_FAMILIES` but no hook calls them yet — they inherit this handling for free when they get wired; the state branch is what needs adding in their component, not the fetch logic.

**The palette lives in `src/theme/tokens.css`** (F1-a, the lab's « Bloomberg épuré », Radix Colors dark): `tailwind.config.js` reads its `--ft-*` variables, so no class name changed. The semantic hues take a `-rgb` twin so `/40`-style opacity modifiers keep working; `tests/tokens.test.js` pins each twin to its hex. **A token with an opacity modifier needs its `-rgb` twin** (`border-border/50`, `divide-border/40`): a bare `var(--ft-x)` in `tailwind.config.js` makes Tailwind emit no colour, so the line took the browser's default, `#E5E7EB` in both themes, nearly white on the dark one (F157, measured 2026-12-20: 33 places in 25 files, no test red). `border` and `border-hover` have theirs since F157, and `npm run check:opacite-jetons` refuses any `prefix-token/NN` on a token without `<alpha-value>`. Since F3-b2 `markets/colors.js` no longer holds a fixed palette: `useMarketColors()` derives it from the theme, pinned by the same test on both blocks. Since F3-a a light theme exists, by button only — see « Thème clair au choix (F3-a) » — and since F3-b the charts read it — see « Les graphiques suivent le thème (F3-b) » and « La palette des marchés suit le thème (F3-b2) ».

**Two styling systems coexist, deliberately.** Most of the app uses Tailwind semantic tokens defined in `tailwind.config.js` — `bg-bg-card`, `border-border`, `text-text-secondary`, `text-semantic-positive`, `rounded-card`, `text-xxs`. Use the tokens, not raw hex or default Tailwind grays. The `src/components/markets/**` and `src/components/macro/**` subtrees instead use inline `style` objects driven by `markets/colors.js` (`const C = useMarketColors()` in every component, `pnlTextHex(C, …)`, `heatmapColors(C, …)`). Chart components carry their own local `COLORS` constant because charting libs need hex, not classes. Follow whichever system the surrounding subtree uses. **Since F3-b a chart no longer carries hex**: its local `COLORS` is built per render from `useThemeColors()` (`paletteOf(c)`), and `npm run check:theme-colors` refuses any colour literal outside its allowlist.

**Numeric display.** Financial figures use `font-mono font-tabular` (the `font-tabular` utility is defined in `index.css`) so columns align.

**Currency is hardcoded to `$` on families that are US-only by backend gate.** `governance` is the case: the back refuses non-US tickers with `out_of_coverage` before any network call, and SEC proxy filings are denominated in dollars. Threading `profile.currency` through looks like a generalisation but is a potential lie — a profile currency of `EUR` would print « € » next to a figure the SEC published in USD. Thread the profile currency only where the *data itself* carries a currency (`fundamentals`, `quote`), never where the gate already pins it.

**An unknown or absent currency is never a dollar, and the rule lives in `format.js` alone.** `formatCurrency` used to fall back to `$ ` for anything that was not exactly `EUR`/`GBP`/`JPY`, so RIO.L — which quotes in **GBp** — showed « $ 7 327,00 »: wrong symbol *and* wrong by a hundred. **`GBp` is not `GBP`** (7 327 GBp = 73,27 GBP) and nothing is ever converted. Three outcomes: a mapped currency gets its symbol with its historical placement (so every euro screen is byte-identical, and `check:cash` / `check:watchlist-metrics` pin that); a **served but unmapped** code (`GBp`, `CHF`, `USX`) is written verbatim **after** the amount (`check:analysts` pins « 7 622,90 GBp » — a code reads as a unit in suffix, as a label in prefix); an **absent** currency gives a bare amount. The default parameter is `null`, not `'USD'`, and so are the component props — at `'USD'`, a call without a currency *announced* the dollar.

`CURRENCY_SYMBOLS` in `format.js` is the **only** symbol table. It previously existed in four places — the branches of `formatCurrency`, `KNOWN_BY_FORMAT_CURRENCY`/`LARGE_SYMBOLS` in `analysts.js`, and thirteen copy-pasted `currency === 'EUR' ? '€' : …` ternaries — which had already diverged: the ternaries printed `$` for the yen where `formatCurrency` printed `¥`, so one header's price and its market cap could name two currencies. `formatAmount`/`formatLargeAmount` are now thin aliases that name intent and decide nothing.

**Quotation currency and reporting currency are two fields, because they really differ.** `extractProfile` exposes `currency` (quotation) *and* `financialCurrency` (accounts): measured, RIO.L is `GBp`/`USD`, AIXA.DE `EUR`/`EUR`, AAPL `USD`/absent. Prices, dividends and price targets take the quotation currency; **published figures take the accounts currency from `useAccountsCurrency` (`accountsCurrencyOf`, F163), NEVER the quotation as a fallback** — Fundamentals, the *revenue* of `EarningsSurprisesTable` and `NextEarningsCard`, the key dates, the header chip. Order: `profile.financialCurrency` (Yahoo profile), then `/ratios` `currency_check.financial_currency`, then `amounts.currency`, else `null` (bare amount). Measured 2026-12-25 on NVO: the FMP profile serves `currency: "USD"` and no `financialCurrency`, `/ratios` serves `DKK`; the old `financialCurrency ?? currency` printed Danish-krone accounts in dollars, about seven times too big. `/ratios` is already read by the ticker header (same query key), so this costs no request. `check:devise-comptes` refuses any `financialCurrency ??` left in `src/`. Residual income (Valuation › Intrinsèque): B₀ in `currencies.accounts`, forecast EPS in `currencies.estimate`.

**Analyst estimates carry their OWN currencies, and nothing falls back (F163-2, 2026-12-25).** `/analyst-estimates` (Yahoo path) serves `earningsCurrency` and `revenueCurrency` per row, `null` when Yahoo gives none: `forwardEstimatesView` reads those two, never `reportedCurrency`, never the quotation, never the accounts currency (VALE3.SA: accounts BRL, consensus USD). A row without one (FMP, or Yahoo silent) prints a bare amount and the note under the table says so; `fallbackCurrency` no longer exists. `/calendar-dates` serves **no** currency for `revenue_estimates` (NVO: 80,4 Md bare), so `KeyDatesCard` « CA attendu » is a bare amount with a one-line note and takes no `currency` prop. No measured title has the two currencies diverge (Z1-3 stays latent), so `check:devise-estimations` builds that case from the real NVO body and says so. Fixture: `scripts/fixtures/analyst_estimates_devises_2026_12_25.json`.

**A ratio the back WITHHOLDS for mixed currencies says so (F164, 2026-12-26).** `/ratios` (Yahoo path) sets eight keys to `null` and names them in `currency_check.withheld` when the quote and accounts currencies differ (back D13). Measured on the MCP 2026-12-26: NVO (USD/DKK) and RIO.L (GBp/USD) withhold all eight, EOG (USD/USD) none. `src/utils/withheldRatios.js` maps each `extractRatios` field to its served key (`WITHHELD_RATIO_KEYS`) and gives the reason — « non calculé : cours en USD, comptes en DKK » under the « — » of the Valuation cards (P/E TTM, P/E Forward, P/B, P/S, EV/EBITDA, EV/Revenue, Rendement, Payout) and of the Synthèse block, the full sentence in the header's P/E tooltip, which said « non servi par la source » before. The quote side uses `quote_unit` (RIO.L: GBP, not GBp). A `null` outside `withheld` gets no sentence here (the source did not serve it), a served value is never annotated, an unknown reason keeps its code. `check:ratios-retenus` replays the three real bodies (`scripts/fixtures/ratios_devises_retenues_2026_12_26.json`). Z1-1 of the same audit line (world pre-selection EPS and book value per share labelled in pence) is left to F164-2.

**An aggregate served beside a minor-unit quote has no known unit — `aggregateSymbol`, not `currencySymbol`.** Measured on RIO.L: price 7 327 GBp against a market cap of 119 163 355 136, which implies 16,3 M shares read in pence and 1,63 Md read in pounds — and 1,63 Md is the real count. So the two fields of one payload do not share a unit, nothing in the payload says so, and only RIO.L was measured. Market cap therefore renders **without any unit** on `MINOR_UNIT_CURRENCIES` (`GBp`, `GBX`, `ZAc`, `ILA` — the back's list, for the same hidden-factor-100 reason), rather than asserting a hundredfold. It printed `$` before, wrong twice over. Open point: reopen when the back serves the aggregate's own unit.

**Chart caveat — a secondary axis is a different quantity, and its formatter must say so.** `PayVsPerformanceChart` carries the sharpest instance: `total_shareholder_return` is **not a percentage**. It is the SEC-mandated value of 100 $ invested at the start of the period — AAPL runs 131,69 → 233,88, NVDA up to **1 445,67**. Running it through `formatPercent` would print « +1 445,67 % », wrong by an order of magnitude. It uses `formatNumber` and an axis explicitly labelled « TSR (base 100 $) », and the component carries a comment saying so. **Do not "fix" it towards `formatPercent`.** Same reflex on any future dual-axis chart: name the unit on the axis, and pick the formatter from the unit rather than from the neighbouring series.

**Shared primitives** live in `src/components/ui/` and are re-exported from `src/components/ui/index.js` — import from `'../../components/ui'`, and add new primitives to that barrel.

**Display labels are table-driven**, not inline: `markets/labels.js`, `macro/labels.js` and `smart-money/labels.js` map backend keys (`SP500`, `HANG_SENG`, `GOLD`, `routine_selling`, `BREADTH_UP`) to French display names and grouping. Backend keys should never reach the screen raw — an unknown key renders nothing rather than leaking. Verdict vocabularies stay separate on purpose: `ACCUMULATION`/`DISTRIBUTION`/`NEUTRE` is the insider flow, `BREADTH_UP`/`BREADTH_DOWN`/`BREADTH_STABLE` is 13F breadth, and the two must never be mapped onto each other.

### Portfolio page — the screen says what it is showing

`components/portfolio/labels.js` is the table-driven label file for this page, alongside `riskLabels.js` (risk vocabulary) and the `markets`/`macro`/`smart-money` ones. Same rule: an unknown backend key renders **nothing**, never a machine identifier.

**A price is displayed with what it is worth: its time and the venue state.** `price_priced_at` and `market_state` were served per line since back PR #32 and read nowhere. In session the price still moves; out of session it is frozen, and a reader comparing to their broker needs to know which one they are looking at.

**A null `price_priced_at` is information, not a hole.** The back deliberately leaves it null on the previous-close fallback: `regularMarketTime` stamps the *running* session, so serving it would name the wrong day. `price_source` then supplies the label (« clôture précédente »). Never render an absent timestamp as missing data on this field.

**The FX rate is never shown alone.** `fx_source` and `fx_as_of` sit next to it. `/summary` prices at the yfinance spot, `/risk` at the ECB fixing — the two differ by design, and naming the source is what makes the gap readable instead of guessable.

**Back sentences are rendered verbatim.** `pricing.note` and `fx.approximation` explain the same trade-off the repo documents; rewriting them on screen would create two diverging descriptions of one compromise. Prefix them at most.

**The risk section states its measurement currency.** The page is denominated in euros, `/portfolio/risk` measures in dollars — measured at 24,46 % against 23,88 % annualised on the real portfolio, a 0,58 point gap. No monetary amount is displayed there (zero `formatCurrency` in the subtree), so nothing was mislabelled; the volatilities themselves are simply a dollar investor's. The note is **provisional** and says so in a comment: when the back serves both accounting currencies, the figure changes rather than the warning accumulating.

**The dividend is read with its served `dividends_status` (F168-1, 2026-12-28).** The back serves it since `/summary` v7 (`recorded`, `none_detached` = 0.0 measured, `unrecorded_detachment` / `pending_detachment` / `unknown` = `null`); the old rule « the back cannot tell zero from nothing » was stale and the screen wrote « — » for both. `src/utils/dividendStatus.js` is the single reading: `dividendCell` gives a measured zero as « $ 0,00 » with « aucun dividende détaché depuis l’achat » (TMDX in the production freeze of 14/09), a missing one as « — » with its reason, a received one with its yield-on-cost; an unknown status gives no sentence, a zero without status (pre-v7 back) stays a bare « — ». `totalPnlMissingReason` says why the P&L total of a VALUED line is « — » (its dividend is missing); an unvalued line keeps its own F103 reason. The home position card names its two figures (« titre, en devise, hors change et dividendes » / « total en €, change et dividendes compris »): they can have opposite signs. The Performance card's XIRR tile renders its translated refusal instead of « valorisé au — · — jours ». `tests/portefeuilleLecturesF168.test.jsx`.

**Three more readings that were true numbers on a misleading screen (F168-2, 2026-12-28).** (1) `totals.dividends_eur` sums the OPEN lines only (the back's open-positions loop; a closed line serves `dividends_native` in its currency and no euro total includes it — VOXR, sold, 0,10 $ in the production body of 14/09). The label is `RECEIVED_DIVIDENDS_LABEL` « Dividendes perçus (lignes détenues) » in Synthèse and DCA, and `soldDividendsSentence` (`src/utils/soldDividends.js`) names the sold lines that received something, in their currency — never converted here. (2) `/history` serves `complete` per point and `complete_points` at the root, read nowhere: a point with `complete: false` and a value is the sum of the priced lines only, so the curve dropped with no mark. `mergeValueSeries` sets `portfolioPartial` from the SERVED flag (never from a drop), the chart draws a red dot (it wins over the carried-forward dot), a « valeur partielle » legend, a tooltip line, and `partialValueSentence` quotes the two served counts without subtracting them. (3) The back serves Treynor as an annual FRACTION (`ep × 252 / β`, no × 100, while `jensen_alpha_pct` has it): the definition is now `kind: 'fraction'`, label « Treynor (rendement annuel par unité de bêta) » — 0,2521 read « 0,252 » like a Sharpe, it is « +25,21 % ». Fixture `portefeuille_lectures_f168_2_2026_12_28.json` (real `/history` with a 30-day gap in one series, and the real `relative_block` on AAPL/SPY: no production freeze serves a Treynor, all are `insufficient_history`). `tests/portefeuilleLecturesF168b.test.jsx`.

**The last four readings of F168 (F168-3, 2026-12-28).** (7) Tax sheet: « reçu / brut attendu » is written to a tenth like the 81,4 % threshold, EXCEPT when it would round to the threshold's text without being equal to it — 0,8143 (proves) and 0,8137 (proves nothing) both read « 81,4 % »; they now read « 81,43 % » / « 81,37 % » (`ratioText` in `taxSheet.js`; the back serves four decimals and compares strictly). (8) Fund book: a `PENDING_ENTRY` line bought nothing, yet the back serves the PROPOSED `notional_eur` under `cost_eur`; the « Coût » cell is « — » and the amount is named « montant proposé : … » below it. (9) Transactions register: `toEur` returns `null` on a missing fee, amount or rate (a EUR line without rate is worth its amount) instead of `?? 0` / `?? 1`, and `feesFooter` excludes and COUNTS such operations in a sentence under the total — the « dormant trap » comment asked for exactly that; zero of the 26 real lines trips it, so every real total is unchanged and `check:fees` still matches the back to the last digit. (10) `formatPercent` signs the ROUNDED value (like `formatSignedCurrency`): « 0,00 % », never « +0,00 % » nor « -0,00 % »; a non-finite value is « — », not « +∞ % ». The colour of such a cell is still the caller's (`signTone` on the raw value), not decided here. `check:analysts` pinned « +0,00 % » on an AAPL revision of +0,0046 %; it now pins « 0,00 % », reason written beside it. `tests/portefeuilleLecturesF168c.test.jsx` (15 tests, 10 red before).

### Fiche action — performance and header readings (F169, 2026-12-28)

Seven findings of the 25/12 display audit (Z5-3, Z5-4, Z2-5, Z5-7, Z5-8, Z5-9, Z5-10). (1) The `1day` closes are served CORRECTED for dividends and splits (`adjustment_rule.default` = `source_adj_close`, or `rebuilt_from_close_and_dividends` on a minor-unit line): « Performance par période » says so in a sentence and names its columns « Cours corrigé début / fin »; an absent or unknown rule asserts nothing and keeps « Prix début / fin ». (2) `calculatePeriodPerformance` returns `null` when `historyCoversWindow` is false — the first served close is more than 7 days after the window start — instead of starting from the first session: CRWV (served since 28/03/2025, real `period=max` body) shows « — » and « historique servi depuis le 28/03/2025 » on « 3 ans » and « 5 ans ». « 1 jour » is never concerned. (3) Synthèse › Rentabilité: when the back names `Total Revenue` in `absent_lines` (F160), the « — » of the revenue growth says Yahoo no longer serves it. (4) Smart Money breadth: `excess_vs_median` and `materiality_threshold` are differences of two percentages, shown in « pt » (TMDX −6,63 pt against ± 5,00 pt); the raw change and the median drift stay in %. (5) Header: the day's change goes through `formatSignedCurrency` (« -$ 2,18 », never « $ -2,18 »). (6) Header: « Mis à jour … » reads `timestamp` (FMP) OR `priced_at` (the yfinance path, which serves no `timestamp` — the mention had vanished on every yfinance quote); an unreadable date shows nothing. Fixture `ohlcv_historique_court_2026_12_28.json` (generator beside it); `tests/ficheF169.test.jsx` (13 tests, 8 red before).

### Portfolio › Fiche d'ordre sub-tab (F9a) — calculations, never an instruction

Fourth sub-tab of `PortfolioPage`, over `GET /portfolio/order-ticket` (back lots 8b-1 to 8c-1, shape v4). Pure logic in `utils/orderTicket.js`, labels in `components/portfolio/orderTicketLabels.js`, rendering in `OrderTicketSection.jsx`, hook `useOrderTicket.js`, verified by `npm run check:order-ticket` (91 assertions). Fixtures: `order_ticket_2026_11_16.json` comes out of the **real route** on an in-memory SQLite base of **fictitious** orders (`EXA`, `EXB`), spread read by the real `YFinanceService` on KO and SPY — `gen_order_ticket_2026_11_16.py`; `order_ticket_prod_2026_11_16.json` is the production body read by the MCP. Rules:
- **The query fires on submit only**: the key carries the SUBMITTED params, never the typing (a symbol letter would re-read two years of prices back-side). Empty fields send nothing; the venue is never derived from the symbol, the two currencies are DECLARED by the reader.
- **`limit_exceeded` is `true` or `null`, never `false`** — the known cost is a LOWER BOUND of the full cost. `null` renders its served reason, never « sous la limite », and a `false` served by mistake is read as `null`.
- **Three break-even amounts side by side** (99,71 € / 199,41 € / 498,53 € in production): a proportional FX markup eats the limit. None is chosen for the reader. The observed fee keeps its **four** decimals (0,9971 €): rounded it would read « 1,00 € ».
- **A schedule `null` is never zero**: undeclared currencies, « no line in the schedule » (XETR, XTSE) and a zero rate (XNYS, XNAS → « 0,00 € ») are three different sentences. The three FTTs are named, never applied.
- **The 422 on a venue outside the five is a VALUE** (`fetchOrderTicket` returns `{refused, detail}`, the back's sentence verbatim); any other error throws. Session hours are sliced from the served ISO, never converted to the reader's timezone. The spread is an ESTIMATE shown with its simulation band and window; no liquidity word. **Measured, contrary to the brief: SPY is ABOVE the 0,20 % floor** (0,2379 %), so no fixture carries `below_measurement_floor` — its label exists, unexercised.

### Portfolio › Taille selon la volatilité sub-tab (F9b) — an arithmetic, never an allocation advice

Fifth sub-tab of `PortfolioPage`, over `GET /portfolio/sizing` (back lot 9b, shape `v1`; decisions in the back's `docs/phase0/taille-volatilite.md`). Pure logic in `utils/portfolioSizing.js`, labels in `components/portfolio/sizingLabels.js` (sectors go through `sectorLabel` of `labels.js`, the only sector table), rendering in `SizingSection.jsx`, hook `usePortfolioSizing.js`, verified by `npm run check:sizing` (81 assertions). Fixture: `portfolio_sizing_2026_11_16.json` comes out of the **real route** mounted with the real router, the real `out_of_coverage` handler and the real `RiskService`/`YFinanceService`, on an in-memory SQLite base of **sample** positions on public tickers — `gen_portfolio_sizing_2026_11_16.py`. The production body was read by the MCP and is **not** frozen: it lists the real holdings. Rules:
- **The basket's unit is `base_currency`, NEVER the `_eur` suffix of its fields.** `amount_eur`, `price_eur`, `min_amount_eur`… are served **in USD** (closes of the risk block's `as_of`): measured in production 2026-11-16, EOG `price_eur` 158,32 = its dollar price, `base_currency: "USD"`. Reading the suffix would print dollars with a euro sign. No conversion anywhere; an absent `base_currency` gives bare amounts.
- **Caps are read BEFORE weights**: `binding` (with `passes`) heads the screen, because when caps bite they set the weights, and the most volatile line can gain weight. Lines keep the SERVED order, never sorted.
- **A refused line is not a zero line**: `lines_refused` (no σ) renders its reason across the weight columns, never « 0,00 % ». A line with no sector renders « non classé » and its weight, counted in no sector, is stated.
- **No amount → `whole_shares: null` → no basket**, a sentence instead of an empty table. Under the floor every line can get zero shares (measured: 500 $ on the sample book, 0 invested, `max_weight_drift: null`): one sentence says nothing is bought, and every obtained weight stays « — ».
- **The empty portfolio is a VALUE**: the route inherits `/risk`'s 404 `out_of_coverage`, intercepted by `fetchPortfolioSizing` (same narrow rule as `fetchPortfolioRisk`); a 503 still throws. The form refuses `0` before sending (the route answers 422).

### Portfolio › Benchmark sub-tab — two panels over two routes that always answer 200

Backed by the back's `feat/isdw-composition`
(`docs/benchmark-isdw-composition.md` §1 is the front's contract,
`docs/phase0/benchmark-isdw-composition.md` the measurements, both dated
2026-10-04). Pure logic in `utils/benchmarkComposition.js`, label table in
`components/portfolio/benchmarkLabels.js`, rendering in
`components/portfolio/BenchmarkSection.jsx`, verified by
`npm run check:benchmark` (374 assertions).

**The fixture is the back's own output, and its main payload now comes straight
off the production route.** `scripts/fixtures/benchmark_isdw_2026_10_04.json`
carries eleven payloads. The `composition` one was **re-captured verbatim from
`GET /api/v1/portfolio/benchmark/composition` in production** after back #146
shipped — so it is the served bytes, not a reconstruction. The ten others were
built by calling `build_composition` / `build_sector_gaps` on the measured
`funds_data` readings and on the real `totals.sector_exposure` of
`summary_v11_2026_09_14.json`, and the four `composition_*` unavailability
variants were patched with exactly the three fields #146 changed
(`shape_version`, the `holdings_turnover` block, the sixth `caveats` entry) plus
the amended `refused_fields` text. Either way the shape is the back's to the
character, float sums included — none of it was written by hand from the
documentation.

**Re-capturing beats patching when the back changes a block.** The field-by-field
patch of the previous shape would have missed two things the diff against
production surfaced: the back added a **sixth** caveat (so a check pinned at five
broke, correctly) and **amended the `category_average` refusal text** — it used
to blame the column for an emptiness that comes from the fund, ISDW.L simply
having no Yahoo category.

- **The payload is a BARE business object** — no `{source, data}` envelope. That
  is the *ticker* routes' shape; every `/portfolio/*` serves flat, and a back
  test pins it. Nothing to unwrap, and `api.js` intercepts nothing.
- **Both routes always answer 200**, so there is ONE path: read
  `unavailable_reason`, six disjoint values. **`unavailabilityView` switches on
  the failure VALUE** and only `source_unavailable` gets `retryable: true` —
  `not_a_fund` is a configuration defect, and dressing it as an outage would
  retry a frozen answer three times. A seventh, unknown value gets no label and
  no retry: this is the mirror of the PR #65 defect, where
  `snapshotDateSource !== 'github_commit'` announced a failure on a *finer*
  value. Never test "different from the happy path".
- **`top_holdings` is 36,43 % of the fund and the screen says so three times
  over.** The title reads « principales positions » and never « composition »;
  a full-width **coverage bar** sits directly under it, its unserved 63,57 %
  hatched from `currentColor` (same grammar as the dashed unclassified slice of
  the sector pie — a hatch is an absence, not a datum); and the served sentence
  names both parts. The table carries **no total row**: a « 100 % » in a column
  footer is exactly the falsehood `weight_covered` exists to prevent.
- **Fees exist in TWO units and the screen does no arithmetic.**
  `expense_ratio` = `0.006`, `expense_ratio_pct` = `0.6`, `unit` says which one
  the payload carries. The card reads `expense_ratio_pct` through
  `formatPercent({alreadyPercent: true})` → « 0,60 % », and the check pins the
  displayed value as the served field bit for bit. Same class of defect as the
  GBp ×100 quote and the unitless market cap. **`expense_ratio: null` is never
  `0,00 %`** — an unpublished ratio is not a free fund.
- **`holdings_turnover` NOW carries its unit, and the open point is closed.**
  It was served as a bare number with no declared unit, so it rendered
  `0,3295` and a check **forbade** the « % » — displaying a percentage would
  have asserted a scale nobody had measured. Back #146 measured it on **24
  funds**: it is a `fraction`, so `0,32950002` is **32,95 %**, and the check is
  now the exact inverse — it **requires** the « % ». Read through `turnoverView`,
  which mirrors `feesView` field for field because the back serves the two
  blocks on the same model and with the same unit word; two readers for two
  identical blocks would have ended up reading one as the other. The displayed
  percentage is the **served** `turnover_pct`, never derived here.
  **The scale was established by the INTER-fund comparison, not the intra-fund
  one** — and that is the reusable part. For the fees, two readings of the same
  fact exist in two units (`0.006` and `0.6`) and confront each other on one
  symbol. For the turnover they never do: the 15 measured ETFs serve the
  `fund_operations` row and **never** have the `.info` key, the 9 mutual funds
  have the key and return empty on the row, and **no symbol carries both**. What
  settles it is that the same row returns **6,35 on BIL** — impossible as 6,35 %
  for a 1-3 month T-Bill fund, which rolls at least four times a year per
  maturity.
  **Hence: the fraction is NOT bounded by 1, and nothing may cap it.** No
  `Math.min`, no `clamp`, no percentage-width gauge — all three would print
  100 % where the data says 635 %. A check greps for them. `turnover: null` is
  never `0 %`: an unpublished turnover is not a fund that does not trade, same
  rule as the fees. `unit` and `source` describe the **field**, not the value, so
  the back fills them even in the `unavailable_reason` payloads — the front
  therefore never tests the block's presence before its value (no `?? 0`), and a
  check pins that on all four.
  **`shape_version` of `/composition` is therefore `v2`** (a scalar and an object
  do not read the same way); `/sector-gaps`, untouched by that lot, stays `v1`,
  and the two are pinned side by side so nobody couples them.
  The sibling open point is **still open**: the market capitalisation beside a
  minor-unit quote has no served unit — see `aggregateSymbol`. Closing one did
  not close the other.
- **The sector weights sum to `1.000000004`, not 1.** No exact equality is
  written anywhere, the tolerance is **SERVED** (`sum_tolerance`, never typed in
  the front — a check greps for `1e-6`), and the sum displays « 100,00 % »,
  never « 100,0000004 % ». `sums_to_one` is what decides, not a front
  comparison.
- **A measured zero renders as a zero**, and `isMeasuredZero` is read from
  `zero_weight_sectors` rather than from a `pct === 0` test: only the back can
  tell a measured zero from a hole. **Measured: ONE fund sector is at `0.0`
  (`financial_services`, consistent with the fund's AAOIFI filter), not seven**
  — the seven zeros are on the PORTFOLIO side of the sector gap, seven of the
  eleven GICS sectors the portfolio does not hold. Two measurements, two
  columns; the check pins both counts so they cannot be conflated again.
- **`gaps` enumerates the ELEVEN sectors in the served order**, never re-sorted,
  so a reader finds the same row at the same rank. `portfolio_pct` is **never
  null** (a `0.0` there is measured: the denominator is known and no euro sits
  in that sector); `gap_pct: null` means **one of the two terms is missing** and
  the cell says so next to the measured zero in the neighbouring column. The
  two are never the same thing.
- **The gap is in POINTS from a FRACTION** — `formatPoints` reproduces
  `formatValuation(v, 'points')` of the Valuation tab: `0.040078` is « +4,01 pt
  », not « 4,01 % » and not « 0,04 ».
- **The part of the portfolio with no known sector is always on screen**,
  outside the eleven, never a twelfth sector, never prorated and never removed
  from the total. `benchmark_counterpart: null` renders as a SENTENCE, not a
  dash: no fund weight answers that line because « no known sector » is not a
  Yahoo sector. Measured at 0 € today — a measured zero, and displaying it is
  what will make it noticed the day it stops being one.
- **The gap sum does not always close, and `closureView` derives the cause from
  served fields.** Three causes, which can accumulate: an unmapped upstream key,
  a portfolio label outside the taxonomy, an unknown part above the served
  tolerance. **Measured on the real portfolio the sum DOES close**
  (`gap_sum_closes: true`, the unknown part being 0 €), so the "does not close"
  path is exercised on two derived payloads rather than asserted. The screen
  never apologises for it: a sum that closed anyway would have dropped a line in
  silence.
- **The front carries NO sector mapping table.** `YAHOO_TO_GICS` lives in the
  back and arrives per row as `benchmark_sector_key`; a check greps the front
  code for it. `benchmarkLabels.js` only TRANSLATES the eleven Yahoo keys, and
  deliberately not with the GICS words — « Technologie » against « Technologies
  de l'information », « Services financiers » against « Finance ». Measured: six
  of the eleven French labels do coincide (the French has no `realestate` /
  `real estate` hyphenation problem), five stay distinct including the two
  consumer false friends, and the check pins both lists rather than renaming
  anything to force a difference.
- **Eight refused fields are named with their measure, and none is displayed.**
  No net assets (two witnesses off by a factor 7 345, one of them an artefact
  its own `Category Average` column proves), no `equity_holdings` multiple (a
  « P/E » of 0,039). The reasons are rendered **verbatim** behind a collapsed
  note; only the field label is translated. A check asserts every reason quotes
  a number.
- **No verdict, no arrow, no directional colour.** The gap bars carry ONE
  non-semantic hue (`semantic-premium`) and extend either side of a centre axis,
  position carrying the sign. `check:benchmark` greps 21 judgement words by
  **word boundary** over the four files, with comments stripped so the headers
  can name what they forbid while the string literals — what reaches the screen
  — stay covered. `semantic-positive` / `semantic-negative`, `TrendBadge`,
  `TrendingUp`/`Down` and every literal colour are banned from the subtree.
- **Two hooks, not one**, and both `enabled` by the sub-tab being open — opening
  the Portfolio page costs zero of the two calls. `/composition` does not touch
  the database back-side, so it describes the fund even when `/summary` is mute;
  one hook would have taken it down with the valuation. `staleTime` is 6 h
  against the back's 24 h `fund_composition` TTL, which is itself pinned to how
  fast the data CHANGES (monthly rebalancing, a yearly fee ratio).

### Short interest block (`SmartMoneyTab`, full-width row)

Backed by `/short-interest` (back PR #28): FINRA Rule 4560 positions, published twice a month. Sits as a **full-width row between the two-column grid and the ownership tables** — it carries a time series a half column would crush, and it belongs with the dated signals rather than with the documentary tables at the bottom.

**The chart axis carries EVERY expected cycle, not only the declared ones.** The back guarantees `series.length + coverage.gaps.length === coverage.expected_points`, so `extractShortInterest` merges both lists and sorts; missing settlement dates enter with `shortInterest: null`, and recharts' default `connectNulls={false}` breaks the curve on its own. Passing only the declared points would space 39 cycles evenly where ABIT has 46 — a spacing lie on top of a straight line drawn across the holes. **Do not "simplify" this by filtering out the null rows.**

**A cycle framed by two holes has no segment to draw and vanishes entirely.** With `dot={false}` it renders nothing at all. Two of ABIT's cycles are in that case, one of them the **208 K series maximum** — the axis reached 220 K while the curve topped out visually at 130 K, which is how the bug was found. The normalizer marks `isIsolated` (both neighbours absent or gaps) and only those points get a dot; a dense series like AAPL's 47 cycles keeps none, since a dot per cycle would drown the line.

**The Y domain is `['auto', 'auto']`, deliberately not pinned to zero.** A line encodes value by **position**, not by area — the zero-baseline rule belongs to bars, where the area carries the meaning. Pinned to 0, EOG's +40 % (12 M → 17 M) read as a flat line and the series this block exists to show became unreadable. `auto` keeps round ticks and still encloses zero where zero is real.

**`0` is a value, `null` is an absence — the null rule runs both ways.** `??` throughout the normalizer, never `||`, and no truthiness test (`!value`, `value ? … : '—'`) on `short_interest` or `days_to_cover`. ABIT reports a **real 0** on 2025-12-31 (position closed, confirmed by `change_percent: -100`) and two cycles at `days_to_cover: 0.0`. Rendering « — » there would be the mirror image of the lie the null rule forbids: hiding a measured fact behind an absence. A helper named `isMissing` does the sorting in both components.

**`days_to_cover` is the back's recomputed quotient, not FINRA's.** FINRA ships a `clamp(SI/ADV, 1, 999.99)` that floors 40 % of listed rows at 1 — AMC shows **0,79 j** where FINRA says 1,00. The discreet « FINRA affiche 1,00 » sits on the **header only**: 38 of ABIT's 39 cycles are clamped, so a marker per point would be noise rather than information. The per-point nuance lives in the chart tooltip, which exploits the full 16-field series shape — including `change_unavailable_reason`, which covers ABIT's six `no_previous_cycle` cycles the header alone cannot show.

**A series break names both issuers.** `GORO` went from « Gold Resource Corporation » to « Goldgroup Mining Inc. » between two cycles; that pair is what tells the reader why the series either side is not comparable, where « changement d'émetteur » alone would leave them guessing. The normalizer pairs the break point's `issue_name` with the **previous** point's, truncates for display and keeps the full string in `title`.

**`ShortInterestPane` handles FIVE states, not four.** After the usual `isLoading` → `unavailable` → `isError`, a fourth branch catches `latest === null` with an empty series: nobody declared a short position on that ticker, the back answers 200, and `<DataUnavailable/>` would announce an incident where there is a fact. It gets its own message and the FINRA attribution. Content is the fifth.

**No verdict, no directional badge.** Short interest is a **third vocabulary**, distinct from the insider flow and from 13F breadth: neither shares traded nor holders counted, but an open position at a date. A `SHORT_SQUEEZE_RISK` would first need a cross-sectional threshold calibrated the way 13F breadth calibrates against its quarterly median — a separate piece of work, not a by-product.

`settlement_date`, `published_date` and `data_age_days` are always visible: the data is 11 to 25 days old by construction, and `data_age_days` comes from the back rather than being recomputed client-side, so the two never diverge by timezone.

**Not served: `percent_of_float`.** FINRA does not provide it and the only substitute source returns 1 009 % on BRK-B. Deferred to back v2 — the field is absent from the payload rather than present and always null, which would promise a figure we do not serve.

**A tooltip on a gap is impossible, not forgotten.** Recharts drops null-valued points from the tooltip payload, so a hole never opens one. A branch was written for it, measured as unreachable, and removed: code that claims to handle a case it never sees is worse than its absence. The hole reads from the broken curve, and the header gives the count.

### Volumes échangés hors bourse (Smart Money, R41-2)

Rangée pleine largeur juste après les positions courtes, montée au défilement (`LazySection id="smart-money-off-exchange"`), sur `GET /ticker/{s}/off-exchange` (back `#352`, enveloppe `{source, data}`, sans paramètre : 18 semaines, totaux seuls). Logique pure dans `utils/offExchange.js`, libellés dans `components/smart-money/offExchangeLabels.js`, rendu dans `OffExchangeVolumeCard.jsx`, hook `useTickerOffExchange.js` (24 h, le cache du back), `npm run check:off-exchange` (68 vérifications). Fixture : `off_exchange_2026_11_17.json`, sortie de la **vraie route** avec l'application montée dans le processus, le vrai `FinraService` (anonyme) et le vrai `YFinanceService` (EOG, RIO, TMDX, CRWD, un symbole inconnu de FINRA, AIXA.DE) ; FINRA muet SIMULÉ en retirant le service — `gen_off_exchange_2026_11_17.py`. `off_exchange_prod_2026_11_17.json` : extrait du corps d'EOG en production lu au MCP (identique à la vraie route, épinglé). Règles :
- **Le palier se lit AVANT le tableau** : Tier 1 publié 17 j après le vendredi, Tier 2 31 j (RIO, TMDX : dernière semaine au 12/10 quand EOG est au 26/10, publiées le même jour). L'âge est un calendrier, jamais une panne ; un palier sans délai mesuré le dit.
- **Les deux totaux et la part sont SERVIS** : rien n'est additionné, divisé ni trié ; une part absente porte sa raison (cinq phrases, code inconnu tel quel), jamais « 0,00 % ». Avant un fractionnement (CRWD, 02/07) les volumes restent, la part tombe nommée. Une semaine révisée par FINRA est marquée.
- **Trois états à part** : refus hors US (404 `out_of_coverage`, phrase du serveur, avant l'erreur), FINRA muet (`source: "none"`), aucune ligne publiée (`status: "no_rows"`, jamais un volume nul).
- **Ni achat ni vente** : la phrase servie `not_served` est rendue telle quelle ; aucun mot du sens des échanges ni de jugement dans les trois fichiers (le check les cherche, avec l'exception servie « ni achat ni vente » épinglée). Pas de détail par plateforme (`detail=true`) dans ce lot.

### Recherche de dépôts bornée (Événements › Dépôts SEC, R19-2)

La carte « Recherche plein texte » de `SecFilingsPane` prend, en plus de la phrase, un formulaire (la liste des formulaires servie par `/filings`), une rubrique de 8-K (`5.02`, plusieurs séparées par une virgule) et deux dates, sur `GET /ticker/{s}/filings/search` après le back `#512`. Logique pure dans `utils/filingsFiltre.js`, lecture du bloc `filter` dans `searchView` (`utils/filings.js`), hook `useTickerFilingsSearch(symbol, params)`, `npm run check:filings-filtree` (55 vérifications) et `tests/recherchePlafonnee.test.jsx`. Fixture : `filings_search_filtree_2026_11_23.json`, sortie de la **vraie route** (vrai `EDGARService`, plein texte réel) par `gen_filings_search_filtree_2026_11_23.py` ; seule la liste `hits.hits` des cas lourds est coupée à 8 (`_hits_trimmed_to`). Règles :
- **La SEC ignore `items`** : le back lit toute la fenêtre et trie lui-même. Une rubrique exige donc les deux dates, et le formulaire le dit AVANT d'envoyer (`buildSearch`), avec la phrase de la SEC, au lieu de laisser partir un 422.
- **Zéro résultat n'est une absence que si la lecture est complète.** `filter.complete === false` (JPM, `424B2` + 5.02 : 500 dépôts lus sur plus de 10 000, zéro gardé) se lit « aucun dépôt trouvé dans ce qui a été lu », jamais « aucun dépôt ». Une raison d'incomplétude inconnue n'a pas de libellé inventé.
- **Sans rubrique, une page brute de la SEC par 100** : pas de `complete`, donc pas de phrase de lecture ; deux boutons « 100 précédents / suivants » suivent `offset`. L'ordre n'est dit « par pertinence » que pour la phrase seule (l'ancienne recherche, sans bloc `filter`).
- Pas de verdict, pas de couleur directionnelle ; le check grep les mots interdits sur les chaînes affichées.

### Governance tab (`/ticker/:symbol/governance`)

First tab built entirely from scratch. Sits between Smart Money and Analystes — it continues the « who owns, who gets paid » thread. Backed by `/governance` (back PR #26): the latest annual proxy (DEF 14A), served as filed, no restatement and no verdict.

**Every block carries its own depth.** The proxy has three distinct time regimes — voting proposals since ~2017, pay ratio since 2019, the `ecd` XBRL taxonomy since 2024 — so `pay_vs_performance` spans 2 to 5 fiscal years depending on the filing (5 on established issuers, 2 on Reddit), `pay_ratio` spans one, and named compensation does not exist on every issuer. Never display a uniform depth.

**Test blocks for NULLITY, not for empty arrays.** On an issuer with no proxy the back returns `pay_ratio: null` and `pay_vs_performance: null` — literal nulls, not empty objects. `executive_compensation` and `director_compensation` stay objects with `rows: []`. Checking `rows.length` alone throws on the null blocks.

**`unavailable_reason: "no_proxy_filed"` is a 200, not an error.** A freshly incorporated holding or a recent IPO simply has not held a meeting yet — the XOM ticker now points at `ExxonMobil Holdings Corp`, created in July 2026 with no proxy. It gets its own message, not `DataUnavailable`, which would announce missing data when the data has no reason to exist. This is a **fifth** state, checked after the usual four.

**The chart carries two bars because the gap is the point.** `peo_total_comp` (granted) and `peo_actually_paid_comp` (actually paid) are two readings of one figure, so they get two shades of one blue; the TSR line is a different quantity on a different axis, so it contrasts. AAPL 2021: 98,7 M$ granted against 311,8 M$ actually paid — that gap is the whole reason the SEC mandates this table.

**Rows with a name and no amounts are served dimmed, never hidden.** JPM names its six executives with every monetary column empty (`rows_without_amounts: 6`). Hiding them would suggest the company publishes nothing; a note above the table says how many are affected. Same treatment as `legacy` filings in the ownership pane.

**Suspect figures arrive already suppressed by the back, with a reason.** `ceo_compensation: null` + `degraded_reason: "ceo_comp_mismatch"` means the filing gave two contradicting amounts for the same figure (NVDA lodges the employee median in the CEO field; CRWD is off by a factor of ten). The front renders `—` plus the French label from `governance/labels.js` — it never reconstructs the figure. `consistent` is a **tri-state**: `?? null`, never `Boolean(...)`, because `null` means the back could not cross-check, which is not an accusation.

**Le salaire médian retiré dit pourquoi (F133, back `#1109`)** : `median_unavailable_reason` (`ratio_mismatch`, `ABBV` et `RS`) se rend sous le « — » par `MEDIAN_REASON_LABELS`, comme la paie du dirigeant ; raison absente ou inconnue : rien. Fixture de la vraie route `governance_mediane_2026_12_14.json` (`gen_governance_mediane_2026_12_14.py`), `tests/medianeRetiree.test.jsx`. **F137 (back `#1179`)** ajoute `not_read` (un ratio est publié, la médiane n'a pas été lue : `WU`) et `executive_total` (le montant lu était la paie d'un dirigeant : `TIPT`). Fixture `governance_mediane_2026_12_16.json` (`gen_governance_mediane_2026_12_16.py`), `tests/medianeNonLue.test.jsx`.

**Attributions non précisées (F136, back `#1175`)** : `equity_awards` par ligne et `equity_awards_titles` par tableau, quand l'émetteur écrit « Equity Awards » sans dire actions ou options (`ORI`, `BRKR`, administrateurs). Une colonne après les options, seulement quand le tableau en porte, avec l'intitulé publié et une note ; jamais ajoutées aux actions (`withEquityAwards`). Fixture de la vraie route `governance_attributions_2026_12_16.json`, `tests/attributionsNonPrecisees.test.jsx`.

**Montants déclarés à une échelle fausse (F142, back `#1220`)** : `pay_vs_performance.years[].scale_errors` nomme les champs retirés. `withheldView` (`utils/scaleErrors.js`) ne retient que les trois grandeurs du graphique (`peos` compte pour les deux paies) et les regroupe par années ; la phrase va sous le graphique, ou le remplace quand plus aucun point ne reste (`LMAT`). Le renvoi au tableau des dirigeants ne vaut que pour la paie **attribuée** : la versée n'y est pas. Vide ou absent : rien. Fixture de la vraie route `governance_echelle_2026_12_18.json`, `tests/echelleFausse.test.jsx`. **F143 (back `#1222`, D218)** : un rendement publié en pourcentage (`WLDN`, `SLQT`) sort aussi dans `scale_errors`, mêmes codes, aucune logique de plus ; la phrase dit « à une échelle ou dans une unité fausse ». Fixture `governance_unite_2026_12_18.json`.

**Une convocation plus récente que la circulaire lue (F144, back `#1225`)** : `proxy.later_filing` est non nul quand la fiche lit la circulaire annuelle et qu'une convocation extraordinaire l'a suivie (`MOD`). `VotingProposalsList` la nomme sous les résolutions, avec sa date et son lien, et garde son bloc pour elle seule quand aucune résolution n'est lue. `null` ou absent : rien. Fixture de la vraie route `governance_convocation_2026_12_18.json`, `tests/convocationPlusRecente.test.jsx`.

**La paie publiée pour plusieurs patrons ensemble (F145, back `#1229`, D219-2)** : `pay_vs_performance.years[].peos_combined` est le total que la société publie pour ses dirigeants de l'année (`PHUN`). `PeoYearsBlock` le met sous les personnes, sur une ligne « Les deux ensemble, montant publié », jamais comme une personne ni comme une somme faite ici. Il peut ne pas tomber sur la somme des lignes (PHUN 2023, dette back D219-3). `null` ou absent : rien. Fixture de la vraie route `governance_deux_patrons_2026_12_18.json`, `tests/deuxPatronsEnsemble.test.jsx`.

**Montants publiés sous un intitulé propre à la société (F147, back `#1241` et `#1242`)** : `executive_compensation.rows[].unclassified` est une liste `{title, amount}` (`PRK`, « Annual Incentive Compensation »). `CompensationTable` met chaque montant sous la ligne du dirigeant, sous l'intitulé publié, jamais en bonus ni en actions. Le back ne les sert que sur une ligne hors total qu'ils complètent : `CompensationSection` retire donc ces lignes de `rowsOffTotal`, et l'avertissement ne compte plus que les autres (`ALLO` : 2 sur 4). `null` ou absent : rien. Fixture de la vraie route `governance_sans_case_2026_12_19.json`, `tests/montantsSansCase.test.jsx`.

**Les mêmes montants chez les administrateurs (F149, back `#1253`, D210-8)** : `director_compensation.rows[].unclassified` porte la même liste `{title, amount}` (`FEMY`, « Awards » ; `NAII`, « Deferred Cash Awards »). `extractGovernance` la passe, `CompensationTable` la montre déjà sous la ligne, `CompensationSection` ajoute la même note et retire ces lignes de `rowsOffTotal` des administrateurs. `ARCT` : aucun montant à part, sa ligne hors total reste dite. `null` ou absent : rien. Fixture de la vraie route `governance_admin_sans_case_2026_12_19.json` (`gen_governance_admin_sans_case_2026_12_19.py`), `tests/montantsSansCaseAdministrateurs.test.jsx`.

**TODO back** — `name` and `title` are not always separated: JPM returns `"James DimonChairman and CEO"` with `title: null`. It is rendered as-is on purpose; splitting it client-side would invent a separation the parser failed to make. The fix belongs in the back's governance parse, not in a front heuristic.

### Risk tab, Quality tab, portfolio Performance card

Backed by back PR #102 (`/ticker/{s}/risk-metrics`, `/portfolio/performance`) and #103 (`/ticker/{s}/quality`). Pure logic in `utils/riskMetrics.js`, `utils/quality.js`, `utils/portfolioPerformance.js`, label tables in `components/risk/labels.js` and `components/quality/labels.js`, verified by `npm run check:risk-quality` on real production fixtures.

- **The front computes no return.** TWR, XIRR, drawdowns, VaR, beta, trailing returns all arrive computed. `/portfolio/history` includes deposits (+314 % against a TWR of +23 %): never derive a performance from it. The only arithmetic is the DuPont product, shown as a check that the served factors recompose the served ROE.
- **Units differ inside one payload.** `*_pct` are already percentages; `money_weighted.xirr` and every quality ratio are fractions; `excess_return_pt` is in points; beta, correlation and R² are plain numbers. `formatByKind` / `formatQuality` pick the formatter from the unit.
- **A thresholded measure shows why it is null and when it will exist** (`value`, `unavailable_reason`, `observations`, `observations_required`): « disponible à partir de 756 observations — 134 aujourd'hui ». Pending ratios are displayed, never hidden.
- **The benchmark and the rule that chose it are always visible** on the Risk tab, with `currency_mismatch` / `close_time_mismatch` spelled out (RIO on NYSE against ^FTSE). The regression intercept is labelled as an intercept on raw returns, never as a Jensen alpha (the portfolio payload does serve a real Jensen alpha).
- **Quality: read `status` before `value`.** A value is shown only under `computed` or `partial`; otherwise status + translated reason + missing inputs. Piotroski is « score / criteria evaluated », never « / 9 » by default. Banks (`balance_sheet: unclassified`) only get DuPont 3. Thresholds are literature references; no verdict word (a check greps for them). Extreme values (GGBY Z″ −5 000 576,79) are shown in compact notation with the exact value in a tooltip, never clipped. Non-US tickers get the back's `out_of_coverage` sentence.
- `VolatilityCard` (GARCH) moved from Prices to Risk, next to the VaR; it keeps its own hook.
- Mono font has no glyph for U+2212: formulas rendered in `font-mono` use an ASCII hyphen.

#### Realised volatility cones and implied volatility (back #156 / #157)

Two cards at the bottom of the Risk tab, **outside the `body` branch** so each
survives a `/risk-metrics` outage, and in this order: the **cone first**, the
implied volatility **last**. Pure logic in `utils/volatilityCones.js` and
`utils/impliedVolatility.js`, rendering in `components/risk/VolatilityConesCard.jsx`
and `ImpliedVolatilityCard.jsx`, verified by `npm run check:cones-iv`
(**278 assertions** on production payloads frozen under
`scripts/fixtures/{volatility_cones,implied_volatility}_2026_10_10.json`).

**The order is the decision.** The cone measures the same quantity as the GARCH
card above it — a volatility computed on closes **already observed**. Implied
volatility is not a third reading of that: it is a **PRICE**, extracted from
what a contract trades at today. Slotting it between the two past measurements
would invite reading it as one more version of the same thing.

- **The two legs of `comparison` are two BASES, and the back labels each one.**
  Both are served in **percentage** — `value_source_fraction` keeps the source's
  raw fraction — so **the front never converts**: the source serves implied
  volatility as a fraction, and a stray ×100 is this repo's default defect
  (the GBp quote, the ISDW fee ratio). The gap is in **points**, `comparable` is
  **false on all six quotations** on `horizon_mismatch` (implied runs to expiry,
  the model forecasts H+1), and `interpretation` is served **null** — the front
  writes none in its place.
- **AGE IS THIS SOURCE'S REAL DEFECT, and it is the subject rather than a
  footnote.** Every point carries `age_days`, `as_of` and `stale`, none is
  nulled — a trade that happened is a fact. `points_all_fresh` is **false on
  AAPL** (21 expirations, 2 outside the age window, 29,46 % of the chain), and
  SAP runs **10 of 15 stale, 67,78 % of its chain**, with a last trade **645,08
  days** old. A term structure shown without its age asserts today's price from
  last year's data. The staleness threshold is **read from the payload**, never
  copied into the front, and an absent threshold produces **no sentence** rather
  than an invented number.
- **`points_all_fresh` has THREE states, and the third is not the second.**
  `null` (nothing listed, nothing to date) is kept apart from `false`, and a
  missing block renders neither "fresh" nor "stale".
- **The sentinel is not a zero.** `implied_volatility == 0.0` does not exist in
  the source (0 of 4 907); its sentinel is `1.0000000000000003e-05`, served
  **288 times (5,87 %), 288 of 288 in the money**. The back nulls it under
  `source_sentinel_not_a_volatility` and the row renders a dash **with that
  reason**, never a `0`.
- **Two indistinguishable voids upstream, two answers here.** A known quotation
  with no listed options → **200**, everything null,
  `no_listed_options_on_this_quotation`; an unknown symbol → **404**. This is a
  property of the **QUOTATION, not of the security**: `SAP` serves 15
  expirations in New York where `SAP.DE` serves none, and the label says so
  explicitly — it never claims the security has no implied volatility.
  **A refusal on one half never erases the other:** RIO.L and AIXA.DE list no
  options and still serve their GARCH (**23,14 %** and **57,07 %**). TTAN is the
  **mirror** — implied served, model leg absent with its own reason. No quotation
  loses both halves at once.
- **A PERCENTILE IS A COORDINATE, NOT A JUDGEMENT.** `params.is_forecast` is
  **false** and the screen says so. The percentile is the only quantity here
  that gets a graphic mark, and it is a mark of **POSITION**, never a width — a
  position carries a coordinate, a surface carries a quantity. Its bounds are
  **verified in the payload** (`percentileView`), not assumed: out of bounds the
  number renders **without** its mark rather than being pulled back into the
  track.
- **A volatility is NOT bounded and nothing may cap it** — `distribution.max_pct`
  reaches **1 114,08 %** on the fixture set, and one implied volatility exceeds
  1 (**145,90 %** rendered). No `Math.min`, no `clamp`, no percentage-width
  gauge: front #67's guard. A check greps the four files for all three.
- **The partial refusal is the instructive case and it is SHOWN, row by row.**
  TTAN serves **5 of 8** windows; the three refused carry **TWO counts each**
  (W=120 → 337/481 observations **and** 3/5 independent windows; W=180 →
  277/721 and 2/5; W=252 → 205/1009 and 1/5), rendered by the **shared** helper
  of `/portfolio/performance`. The five served windows stay on screen. Hiding
  the whole card, or serving a bare dash, would throw away five sound
  measurements for three absences. **The real threshold is the independent-window
  count**, and it is a floor rather than a comfort margin: TTAN's W=90 clears it
  at **exactly 5 of 5**, so the actual count stays beside the figure.
- **The cone is in the QUOTATION currency with no conversion** (`fx_converted:
  false`, `measured_in: quotation_currency`), so it is **not comparable** to
  `volatility_annualized_pct.eur` of `/portfolio/risk` — and the card says so.
- **Two cadences, measured, and they are opposites.** The option chain moves
  **intraday** and the back puts no session date in its cache key, so
  `staleTime` is **5 min**; the cone is a function of (`as_of`, full history)
  with `as_of` **in** the back's key, so invalidation comes from the KEY and
  60 min is right — asking faster would return the identical object.
- **The cones route has two 404s and they do not say the same thing.**
  `out_of_coverage` (no window reaches its threshold — the `detail` carries the
  shortest window's two counts) is intercepted by `fetchTickerData`; a **bare**
  404 is `TickerNotFoundError`, the same flat body as `/implied-volatility`
  (`{"detail":"Ticker X introuvable"}`). The implied-volatility route has **only**
  that bare one, so it gets its own fetcher and the marker is `symbolUnknown`,
  deliberately **not** `unavailable` — that word is the SEC coverage gate's
  vocabulary. **A 503 still throws** in both: an outage retries, an absence does
  not.
- **No verdict, and no position is held or implied.** This is a risk
  measurement, never a suggested trade. `check:cones-iv` greps 24 stems by
  **left** boundary and 19 whole words by **both** boundaries over the four
  files with comments stripped, **and over the strings actually served**, plus
  every hex, `rgb()`/`hsl()`, CSS colour name, `semantic-*` tint, trend arrow
  and any sort of the content. **The list lives in the check and nowhere else:**
  a module cannot cite the words it forbids. **Measured exception, and it is the
  back's:** `refused.put_call_ratio` contains « verdict » inside its own
  negation on all six payloads, so the check pins that location and count
  instead of dropping the word from the list.
- **Three corrections measured against the brief and the previous agent's work**,
  carried in the checks: the bare-404 fixture had frozen
  `{"detail":"Not Found"}`, which was the **FastAPI router's** 404 on a path not
  yet deployed — a deployment artefact captured before back #157 merged, not a
  contract term, and the screen had turned it into a hardcoded sentence
  (« soit la version déployée ne sert pas encore cette route ») that went false
  on merge, the **fourth** such sentence in this repo; §10.1's premise was
  backwards (the **left-boundary** form does not match « afficherait » — the
  **substring** form does, which is what `check-news.mjs` actually says, and the
  real counter-example is a word that **starts** with the forbidden one, like
  « cherche » or « achats »); and the accent witness compared a **global** count
  against the file total, where the quantity is **per file** — the two hooks
  carry no accent outside a stripped comment, so « 6 » was measuring emptiness.

### Non-US coverage — two paths, two depths, and `source_kind` separates them

Backed by back PR #117. Pure logic in `utils/nonUsCoverage.js`, label table in
`components/coverage/labels.js`, shared components `ProvenanceBanner` and
`CoverageRefusal`, verified by `npm run check:non-us` (153 assertions on
payloads frozen 2026-09-19 for ASML.AS, AIXA.DE, RIO.L, 7203.T, NPN.JO, TSCO.L,
8306.T and the two US controls AAPL and EOG).

- **`source_kind` is the ONLY discriminant, and the front never guesses it.**
  Measured: a SEC payload carries none of `source_kind`, `coverage.depth`,
  `coverage.notes`, `currency_basis`, `shape_version`. `hasNormalisedStatements`
  reads it, and every view in the module returns `null` or `shown: false` on the
  SEC path — which is the testable form of "a US ticker does not change by one
  pixel". `check:non-us` pins that for AAPL *and* EOG.
- **Two depth counters, and they diverge.** `fundamentals_coverage.depth` counts
  annual STATEMENTS; `coverage.years_available` counts SCORE fiscal years. RIO.L
  serves **5 statements for 4 scores** (several Piotroski and Beneish criteria
  need the prior year, so the oldest statement yields no score). The Quality
  year selector caps on the *score* counter — capping on depth announced « 5 »
  above a 4-row table. The header labels its figure « états annuels » for the
  same reason. Never merge the two.
- **Four to five fiscal years is not twenty, and the screen says so.** The back
  serves `coverage.notes` spelling out the consequence — enough for a ratio or a
  growth rate, not for a percentile or a multiple band — and those sentences are
  rendered **verbatim**. `MIN_YEARS_FOR_DISTRIBUTION` (10) is the back's own
  threshold, and it is why five valuation families stay closed.
- **No filing date and no form outside the US**, so a restatement leaves no
  trace. Measured on ASML.AS: 136 series entries, **zero** `filed`, and
  `tag_used` holds a Yahoo row name (« Total Revenue ») rather than an XBRL tag
  — so the tooltip says « Ligne servie », never « Tag XBRL », and the table drops
  « (SEC) » from its title on that path.
- **The currency is SERVED, never inferred from the suffix.** `.L` gives USD on
  RIO.L and GBP on TSCO.L; `.JO` gives USD on NPN.JO. `currency_basis.relation`
  has four values and **nothing is ever converted**: `same` (not displayed —
  identity teaches nothing), `minor_unit` (the factor-100 trap: GBp/GBP,
  ZAc/ZAR — same currency, another unit, factor shown), `fx_needed` (the missing
  pair is NAMED, not applied), `unknown`. **NPN.JO quotes in South African cents
  but reports in USD, so it is `fx_needed`, not `minor_unit`** — the inverse trap
  of TSCO.L, and confusing them would apply a factor of 100 where a rate is
  needed.
- **« 8 score families out of 9 » is a property of the TITLE, not of the path.**
  `altman_z` is 0 on all six non-US quotations — and on **EOG**, a SEC filer. The
  original Altman Z needs inputs neither publishes. That is exactly why a second
  US control exists: with AAPL alone (which serves all nine), the gap would have
  read as a mark of the non-US path. Never present it as a coverage limit.
- **Screener: a zero under a financial bound is not a verdict.** `/screener`
  serves `financial_filters` on every response, and its `note` only when a bound
  is active. Measured: `country=all&mic=all` → 102 268 rows, `+min_roe=15` →
  1 064 (all US), `country=Japan&min_piotroski=7` → **0**, against 38 for
  `country=Japan` alone. That zero read as « no Japanese company clears the
  threshold »; it means the bound's universe is SEC filers only. The notice
  renders **before** the results, and the back's sentence verbatim.
- **31 venue labels were added** (`venues.js`): `/screener/options` serves 71
  MICs and the table named only 40, leaving « XJSE » and « XTAE » raw in an
  otherwise French dropdown. The `?? code` fallback stays — the universe is
  regenerated by hand on the back — and `unmappedMics` counts the gap rather
  than forbidding it.
- **The header currency chip only lights on a real ambiguity** — a minor unit, or
  accounts published in a different currency from the quote. Rendering it
  whenever a currency existed put « · USD » on AAPL, under a price already in
  dollars. It shows on RIO.L, NPN.JO and TSCO.L, and on nothing else.

### Trailing twelve months (Fundamentals tab, top block) — a figure never appears without its window status

Backed by back PR #152 (`/ticker/{s}/fundamentals/ttm`, `docs/ttm-non-us.md`,
measurements `docs/phase0/ttm-non-us.md`). Pure logic in `utils/tickerTtm.js`,
label tables in `components/fundamentals/ttmLabels.js`, rendering in
`components/fundamentals/TtmSection.jsx`, verified by `npm run check:ttm`
(128 assertions).

**The source serves twelve months of figures and never declares the duration
they cover.** The back recomposes the window itself, post by post, from the
published interim periods, and serves the outcome of that attempt beside every
number. **This block is the only thing that makes that outcome visible**, which
is why the box could not be ticked on the back alone.

- **The fixture is the back branch's own output**, not a reconstruction:
  `app.services.yf_ttm.build_ttm` was run against the nine real fixtures frozen
  by `scripts/extract_ttm_fixtures.py` on the back branch, and the result
  copied verbatim, floats included. **The nine payloads exercise all NINE
  window statuses**, so the label table is tested in full rather than on the
  happy path only.
- **`RIO.L` against `AAPL` is the whole test.** AAPL serves 17 values with
  **16 proven** windows; RIO.L serves 13 with **zero** — it reports
  half-yearly and Yahoo serves no quarterly frame. The coverage bar splits the
  19 requested concepts into three segments (solid = proven, **hatched** =
  value served with no proof, empty = not served) and sits **above** the table
  at full width, so no figure is reachable without crossing it. **RIO.L's bar
  has no solid pixel at all.** Segment widths come from `flexGrow` on the
  served counters — no percentage is computed, which is also why no
  multiplication exists in the subtree.
- **`months_covered: null` is never written « 12 mois ».** 91 of the 111
  served cells demonstrate no duration; they read « Durée de la fenêtre non
  démontrée ». The displayed duration is read from the served field, never
  from a constant — a supposed duration is an invented measurement, which is
  what `/dcf` paid for on 2026-10-04.
- **`isProvenWindow` tests the VALUE through the table, never the inequality to
  the happy path.** `proven: true` is a datum on one of the nine entries. A
  tenth status the back might add renders **no label at all** — not the machine
  key, and not the success wording. This is the exact inverse of the PR #65
  defect.
- **`window.aggregation` is on every row, because it is worth three different
  things and that is where a false figure was born.** The back's first draft
  summed four quarters for *all* concepts: right for the 16 monetary flows,
  wrong for share counts — a Yahoo share count **is already a period average**,
  so summing it returned four times the figure (AAPL: 59 114 514 000 diluted
  shares instead of 14 778 629 000) **under the "aggregate diverges" status,
  i.e. blaming the source for its own mistake**. And EPS is neither: a
  per-share line is the quotient of two aggregates. The three labels are
  distinct, a check asserts no `mean`/`not_additive` row ever carries the sum
  label, and **no `not_additive` row can carry a proven duration**.
- **`equals_last_annual: true` says the annual serves the same figure** (17 of
  TSCO.L's cells, whose fiscal year closed on the TTM cut-off date). Without
  it a reader believes they hold fresher data than the annual table further
  down the same tab. Tri-state read with `??`, never `Boolean(...)`: `null`
  means the back could not compare, which is not "different".
- **Nothing is converted, and the two currencies stay where they are.**
  `reporting_currency` is the unit of the amounts, `quote_currency` the
  quotation's. `minor_unit` is a **sub-unit factor** (TSCO.L: GBP accounts, GBp
  quote, factor 100) — same currency, another unit, **not an exchange rate**;
  `fx_needed` (RIO.L: USD accounts, GBp quote) means a rate is **missing** and
  names the pair without applying it. `same` renders no sentence, as in
  `currencyBasisView`. A check greps for any arithmetic on `factor` or `value`
  and pins the displayed amounts against the served ones key by key.
- **No `0` for a `null`, and no bare dash** — every null carries its served
  reason, and the two empty-frame reasons never merge with the absent-post one
  (IBE.MC: 7 under `ttm_cashflow_frame_empty`, 2 under
  `concept_absent_from_ttm_frame`). **Do not reproduce the defect next door**:
  three rows of `ValuationTab.jsx` printed a bare `'—'` with no reason because
  `MetricRow` has no `reason` prop — removed by R3-2 (see « Solidité financière
  — comptes publiés » below).
- **Its 404 is a BARE 404, not `out_of_coverage`**, so `fetchTickerData` is not
  reused: `fetchTickerFundamentalsTtm` translates it to `{absent: true}`. The
  marker is `absent` and deliberately **not** `unavailable` — that word is the
  SEC coverage gate's vocabulary, and borrowing it would print « hors
  couverture » for a reason unrelated to coverage. There is no US gate at all
  here: **no rolling aggregate exists in SEC XBRL companyfacts**, so the TTM is
  a yfinance path in *both* universes. A **503 still throws**, because an
  outage retries where an absence does not.
- **No ratio, no depth, no verdict.** No quotation serves more than one TTM
  column, so there is nothing to compare over time and the screen does not
  suggest otherwise. A trailing multiple would need a price and, more to the
  point, a decision about a numerator whose window is unproven — separate work,
  and it must read `window.status`.
- **A divergent window is not painted red.** The only contrast used is solid
  against hatch, which says proven against not proven and nothing else. A
  hatch reads as an absence, not a datum — same grammar as the Benchmark
  coverage bar and the dashed unclassified sector slice. `check:ttm` greps 21
  judgement words by word boundary, plus `semantic-positive/negative`, trend
  arrows and any hex.
- **Measured against the brief, three things came back different**, and the
  checks carry the corrected figures: IBE.MC's nine refusals are **two** causes
  and not one; TSCO.L has **17** `equals_last_annual` cells, not 16; and
  **no served zero exists anywhere in the nine fixtures** (0 of 111), so the
  check pins that fact instead of asserting a zero-rendering path it never
  observes — code that claims to handle a case it never sees is worse than its
  absence.

### Valuation tab — two new blocks, and the reading order is a decision

Backed by the back's `feat/reverse-dcf-and-wacc` and `feat/relative-valuation`
(`docs/reverse-dcf-wacc.md`, `docs/relative-valuation.md`). Pure logic in
`utils/valuation.js`, label table in `components/valuation/labels.js`, verified
by `npm run check:valuation` (287 assertions on production payloads frozen on
2026-09-18 for AAPL, MO, HD, RIO, JPM, QMCO and AIXA.DE — the fixture is
deliberately dated BEFORE back #123, so its 287 assertions pin how that older
payload shape reads; peer selection is covered separately by `check:peers`).

- **`status` before `value`, with a SIXTH status.** The four `/quality` ones
  plus **`assumption`**, reserved for values that are POSED — the equity risk
  premium, the terminal growth. It is displayed like `computed` but named
  differently: filing an assumption under "calculé" would pass it off as a
  measurement.
- **The reverse DCF comes before the direct DCF**, on screen and in the payload
  (the back guarantees the key order and `dcfView` re-checks it). It asserts no
  value: it says what growth the current price assumes, read against the
  company's own revenue and free-cash-flow CAGRs.
- **No DCF value without its sensitivity.** The served 3×3 grid (±1 pt of
  premium × ±1 pt of terminal growth) sits next to the value, never behind a
  disclosure. HD is the case that forced it: 288,49 $ against a 302,51 $ price,
  for a grid running 224,03 $ to 406,40 $. `direct.valueWithoutGrid` must be
  false everywhere and the check pins it.
- **The central grid cell reuses the SERVED values.** The back rounds cells to
  four decimals and serves scenarios in full precision — 162,905 against
  162,90495131373393 on AAPL, which formats to « 162,91 $ » and « 162,90 $ ».
  One cent between the grid and the card it frames would read as two models.
  `centralAgreesWithServed` stays `false` when the gap exceeds the rounding, so
  a real divergence is still caught.
- **The equity risk premium is never shown bare**: value, date, author, method,
  `age_days` and `stale_after_days`. When the selector overrides it, the served
  constant and its provenance stay on screen, labelled as the default's.
- **Units differ inside one payload**, and `formatValuation(v, unit)` picks the
  formatter from the unit. The trap is **`gaps_in_points`, a FRACTION despite
  its name**: `0.052393` is +5,24 pt, not 5,24 % and not 0,05.
- **Two shapes for one market capitalisation.** `/dcf` nests the share count in
  a status block, `/valuation-bands` and `/shareholder-returns` flatten it.
  `marketValueView` sniffs both; reading only one dropped the share basis from
  the cost-of-capital block.
- **One chart per multiple, not one shared chart.** AAPL's P/B at 66,83 against
  an EV/EBITDA at 34,42 would flatten the second on a shared axis. The
  interquartile band is an area, the median a line, and `n` is served per
  multiple — AAPL has 18 points on P/E and 14 on EV/EBITDA.
- **`years` bounds the displayed history and never the distribution**: the back
  computes quartiles and the current percentile on the full history and cuts on
  the way out. `coverageLine` keeps the two counters apart for the same reason —
  measured on HD, `years=10` serves 10 fiscal years next to 18 with a
  computable shareholder yield.
- **`selection` reads before `peers_used`, which reads before the premium.**
  Three levels, and back PR #123 is what makes confusing them avoidable: the
  RULE, then the peers computable for that multiple, then the gap to their
  median. `/peers` now ranks candidates by capitalisation proximity and bounds
  them to one order of magnitude (`band_factor` 10) instead of serving them
  alphabetically, so the list is no longer size-blind — and the price of the
  bound is an **empty list on 3,5 % of issuers** (AAPL, AMZN, TSLA, LIN, CP).
  Before it, AAPL fell back on micro-capitalisations and served a P/B premium of
  **+3 816 %**: real, and unreadable. Pure logic in `utils/peersSelection.js`,
  label table in `components/peers/labels.js`, verified by `npm run check:peers`
  (150 assertions on payloads frozen on 2026-09-19 for AAPL, KO, EOG, RIO,
  AIXA.DE and TSCO.L).
- **`selection` sits on the ENVELOPE of `/peers`, not inside `data`** — `data`
  stays a LIST, and measuring the payload is how that was established rather
  than assumed. `/relative-valuation` carries the same block, **copied** by the
  back into `data.peers.selection`, so the front reads it through **one** module:
  two readers would end up telling two stories about one selection with nothing
  breaking. The check pins the two readings as identical on all four US issuers.
- **Four reading regimes, and they do not say the same thing.** Derived from two
  served integers (`served` against `candidates_within_band`) plus the criterion:
  `empty_band` (AAPL — 0 of 0, nearest candidate **SNDK at 5,3 %** of its
  capitalisation, 40 of 109 candidates set aside for unknown capitalisation; the
  four premiums are `null` and the card says why *with the figure*, **never a
  bare dash**), `band_exhausted` (KO — **3 of 3**: short because the market is
  concentrated, *not* truncated), `capped` (EOG — 10 of 28: that one really is
  capped), `historical_order` (RIO and every non-US quotation — the subject's
  capitalisation is unknown, the back falls back on the historical order and
  NAMES it). On that last path the relative-size column is **removed**: a column
  of dashes would read as missing data where the rule simply does not rank by
  size, and presenting the list as size-ranked would be an invented ranking.
- **`candidates_within_band` is `0` on AAPL and `null` on RIO**, the sharpest
  `null ≠ 0` case in the module: on AAPL a band was computed and is empty, on RIO
  no band was ever computed. Writing « 0 » on RIO would be wrong twice over. `??`
  throughout, never `||`, and the check greps the reader for `|| 0`.
- **The count set aside for unknown capitalisation is information** — 40 on AAPL,
  53 on EOG, 9 on KO, 11 on TSCO.L. A comparable whose size is unknown is not a
  comparable wrongly dropped, but the reader must know how many the rule put
  aside. `market_cap_status` names the cause per row where the back serves it
  (`share_count_unavailable`, `share_basis_unverified`,
  `secondary_ticker_of_the_same_cik`) and is **absent outside the US**, where the
  block-level criterion carries the explanation instead.
- **The textual capitalisation category stays beside the amount**, same reason as
  the screener: it covers rows the amount never will. Measured: PEP is « Mega
  Cap » where the smaller KDP is « Large Cap » — which is exactly why the
  category no longer decides the order.
- **`market_cap_ratio` is a FRACTION and has one rendering.** 0,0535 is 5,3 %,
  1,4406 is 144,1 % — a percentage above 100 reads without ambiguity, where
  mixing « 5,3 % » in a sentence with « 1,44× » in the neighbouring column would
  be two readings of one number. Unsigned: a size ratio has no direction.
  `subject_market_cap_usd` and `market_cap_usd` are pinned to the dollar **by
  the field name**, never by a profile currency.
- **The back's `selection.notice` is rendered verbatim.** The card used to carry
  its own sentence, which said nothing about size and therefore contradicted the
  rule the back now serves. One description of one rule.
- **Shareholder returns live on this tab, not on Fundamentals**, because five of
  its columns are a ratio to the price. `net_buybacks.basis` is the load-bearing
  nuance: where the issuer tags no share-issuance proceeds the "net" buyback
  equals the gross one and the yield is an upper bound — a banner counts the
  affected fiscal years.
- **No verdict and no recommendation word**, and `check:valuation` greps for
  them **by word boundary** over the label tables and the components. The reason
  is measurable: the served premium method says « rachats » d'actions, and a
  substring search would see « achat » in it. **That grep reads the RAW JSX,
  comments included** — it caught a forbidden word in a *comment* of the new
  spread block that was explaining what the block forbids. Say what you forbid
  without using the word.

#### The ROIC − WACC spread block (back #150)

Sits **immediately after `WaccBlock`**: it is that block's subtraction, and the
reader needs both legs in view before their difference. Pure logic in
`valueCreationSpreadView` (`utils/valuation.js`), labels in the `SPREAD_*`
tables of `components/valuation/labels.js`, verified by
`npm run check:spread` (**162 assertions**). The fixture
`scripts/fixtures/roic_wacc_spread_2026_10_04.json` was **produced by the back's
own functions** (`dcf.build_cost_of_capital`, `dcf.value_creation_spread`) run
for real on 2026-10-04 — seven named contract paths, no hand-written value.

- **`value` is a FRACTION that counts POINTS**, and the back says so in `unit`
  (`percentage_points`). Rendered with `formatValuation(v, 'points')` → « +77,91
  pt ». Through a rate formatter the same number prints « 77,91 % », a rate that
  relates nothing to nothing — the taux-de-rotation defect again. The check pins
  both renderings so the choice cannot silently flip.
- **The front recomputes nothing**: not the spread, not the unit. A check greps
  for `roic - wacc` in the reader and the block.
- **Four refusals, each with its served sentence, and never a bare dash** —
  `roic_unavailable`, `wacc_unavailable`, `fiscal_year_mismatch` (status
  `undefined`, not `missing_inputs`: nothing is missing, the subtraction has no
  meaning) and `not_applicable_to_unclassified_balance_sheet`. **`missingLegs`
  names BOTH legs when both are gone**, because the back's `reason` only names
  one by precedence. This was the defect sitting right next to it in
  `ValuationTab.jsx`, where the `ROIC`, `Dette / EBITDA` and `Couverture
  intérêts` rows rendered `'—'` with no reason at all (`MetricRow` has no
  `reason` prop) — fixed by R3-2, which moved them to their own block. Do not
  copy it.
- **`SPREAD_REASONS` is a table of its own** and reads *before* the general
  `VALUATION_REASONS`: `wacc_unavailable` already exists there with
  discounting-oriented wording for another block. Rewriting the shared entry
  would change that other block's text.
- **Coverage is capped at 28,6 % of the reference panel and is structurally nil
  outside the US** (0 of 5) — `/quality` left the US gate, `/cost-of-capital`
  did not. A non-US screen shows an empty block, and it must say why.
- **Both fiscal years are on screen.** The two endpoints have independent
  caches, so `fiscalYearsDiverge` is **computed**, never assumed false.
- **No verdict.** `position` is a coordinate (`above_zero` / `below_zero` /
  `at_zero`), one non-semantic tint either side of zero, the position carrying
  the sign — the same grammar front #66 used for sector gaps. The check bans 23
  judgement words by word boundary, `semantic-positive` / `semantic-negative` /
  `semantic-warning`, trend arrows and every literal hex **inside the block's
  own slice** (bound the slice to the function — unbounded, it swallowed
  `DcfDirectBlock` and failed on somebody else's code).
- **The sensitivity STRUCTURE is always served, with null cells** when there is
  nothing to put in them. That is the right contract — a caller knows the shape
  the hole has — and it is the opposite of what the check first expected.

#### Solidité financière — comptes publiés (R3-2, back #259)

A full-width block right under the four ratio cards, **outside** their branch
(a `/ratios` outage does not take it down). It replaces three rows of those
cards — « ROIC », « Dette / EBITDA », « Couverture intérêts » — which read FMP
names (`returnOnCapital…`, `netDebtToEBITDA`, `interestCoverage`) that the
served `/ratios` source never carries: measured back-side 2026-11-16, they were
`'—'` on every quotation, with no reason. Pure logic in `utils/solvency.js`
(on top of `qualityView` / `scoreView`, the Quality tab's readers), labels in
`components/valuation/solvencyLabels.js`, rendering in `SolvencyBlock.jsx`,
hook `useTickerQuality(symbol, 1)`, verified by `npm run check:solvency`
(80 assertions). Fixture: `quality_solvency_2026_11_16.json` comes out of the
**real route** with the real `YFinanceService` on eight **non-US** quotations
(no SEC contact on the workstation; the SEC path was cross-checked on the
production body read by the MCP — EOG 2025: 27,17 / 0,419) —
`gen_quality_solvency_2026_11_16.py`. Rules:
- **`status` before `value`**, through `scoreView`: a null carries its served
  reason (new `non_positive_ebitda`, `non_positive_interest_expense` in
  `QUALITY_REASONS`) or its missing inputs, never a bare dash. Bank
  (`not_applicable`) gets one sentence for the block.
- **A negative net debt and a negative coverage are MEASURES**, shown with a
  sentence (net cash; operating loss), never coloured. No threshold colour on
  any of the four, unlike the legacy rows of the cards above.
- **Amounts in the ACCOUNTS currency** (`data.currency`: USD for RIO.L), served
  EBITDA / gross / net debt, no arithmetic. Unreported current debt counts
  zero in gross debt **and is named**, the back's rule.
- Formulas are read from `definitions`, U+2212 turned to ASCII for the mono font.

#### The false hardcoded sentence that was removed (Quality tab)

`QualityBlocks.jsx` read, in the ROIC block's footer, **hardcoded**: « Ni WACC
ni écart ROIC − WACC : la prime de risque serait une hypothèse. » **False since
back #110**: the premium is arbitrated, dated, sourced, aged and served with its
sensitivity, and back #150 serves the spread. The front was telling the reader
that the repo refuses to do something it knows how to do.

Third hardcoded sentence of this repo to go false (front #64, front #65).
**Nothing replaced it** — `/quality` does not serve the spread, so naming where
it comes from would be a fourth sentence to disown later. Only the currency,
which is *served*, remains. A comment in place says why, and `check:spread`
asserts both that the sentence is gone from the served code and that the comment
survived. **A hardcoded sentence never contradicts itself.**

**La case de l'émetteur vide dit pourquoi (F66, back `#870`).** Face aux pairs, `target_reason` se rend sous le « — » de la colonne Émetteur, par une table courte et séparée (`OWN_MULTIPLE_REASONS`) ; `reason` reste la phrase des PAIRS, sous l'écart. Case servie, champ absent ou code inconnu : rien. Fixture `relative_valuation_2026_12_05.json` (`gen_relative_valuation_2026_12_05.py` : vraie route, liste des pairs et secteur recopiés du MCP faute de base sur le poste ; TTAN, MPWR, RIO).

### Filing alerts (`/filing-alerts`)

Banner in Vue d'ensemble, detail as a third view of News & Filings. The call
costs **no extra SEC request** on the back — the `submissions` index is already
cached by the `filings` family — which is what lets it mount at fiche opening.
Pure logic in `utils/filingAlerts.js`, labels in `components/filings/alertLabels.js`.

- **The order comes from the back's `definitions`**, a reading order over event
  *types* fixed in advance and identical for every issuer. The front reproduces
  it and grades nothing: the back deliberately serves no severity score, because
  two issuers at the same number would read as comparable.
- **Types at zero are kept.** A closed perimeter that does not say what it
  closes reads as an absence of events.
- **The depth actually examined is ALWAYS shown**, not only on truncation. On
  JPM, `recent` is a sliding window: 26 149 filings covering 12,0 months against
  a 24-month request, with 70 pages and 140 952 filings never read.
- **The two truncations never merge.** `window.truncated` is the display cap and
  lifts by raising the limit; `coverage.window_fully_covered: false` is the index
  itself and does not lift at all. They render as two entries with two `kind`s.
- **An empty window is content, not missing data**, and it says so with the
  back's `disclaimer` verbatim.
- **The number of types is read from `definitions`** (F60: nine written by hand
  became wrong when the back served 25, D89) ; every served type has a short
  title in `ALERT_SHORT_LABELS`. The banner's four lines keep the served order,
  and the latest filing date's alerts that fall outside them are shown apart
  (`bannerRows`: ARDX's 2.05 of 03/12/2026 sat behind older 5.02). Fixture of
  the real route `filing_alerts_2026_12_04.json`
  (`gen_filing_alerts_2026_12_04.py`), `tests/alertesTypesServis.test.jsx`.

### Identité déclarée à la SEC (Vue d'ensemble, R7-2)

Last block of the Overview tab, over the `sec_entity` block of `/profile` (back #264). Pure logic in `utils/secEntity.js`, labels in `components/overview/secEntityLabels.js`, rendering in `SecEntityCard.jsx`, verified by `npm run check:sec-entity` (68 assertions). **No extra request**: the block sits on the `/profile` ENVELOPE beside `data`, `extractProfile` copies it (`secEntityServed`, `secEntity`, `secEntityUnavailableReason`), and the card takes the same query as the header. Fixtures: `profile_sec_entity_2026_11_16.json` comes out of the **real route** `get_profile` with the real `read_sec_entity`/`build_sec_entity` and `YFinanceService`, the `submissions` index **replayed** from the back's Phase 0 freeze (no SEC contact on the workstation), two outages **simulated** by the replayer and named in `_provenance` — `gen_profile_sec_entity_2026_11_16.py`; `profile_sec_entity_prod_2026_11_16.json` holds the production blocks of TTAN, SPY and TCEHY read by the MCP (TTAN identical to the replayed route, pinned). Rules:
- **Four refusal reasons, four sentences, refusal before error**; `out_of_coverage` says only what the code does (no SEC call for a non-US symbol), never a « couverture SEC limitée » house sentence. An unknown reason shows its code, no invented sentence. A pre-#264 body (key absent) renders nothing.
- **The fiscal year end is read from `fiscal_year_end_iso`, never assumed December** (TTAN closes 31 January); an unparsed form shows the raw `MMDD` and says so. `sic` stays a string (« 0100 »).
- **A `null` field reads « non déclaré à la SEC »**, never a bare dash — measured in production on SPY: no SIC, no filer status. Values are served uncorrected (RS's typo, RIO's EDGAR country code `X0`); listings are pairs, never sorted; filer statuses are translated for the five known ones, served text otherwise.

### Équivalent en euro au cours du jour (Fondamentaux › Historique long, R8-2)

Over the `eur_equivalent` block of `/fundamentals/long` (back #273, arbitration back `#266`): the published amount stays first, its euro equivalent sits **under** it in parentheses — « (≈ 41,35 Md €) » — and a note above the table gives the rate both ways, its source, pair and time. Pure logic in `utils/eurEquivalent.js`, note in `components/fundamentals/EurEquivalentNote.jsx`, verified by `npm run check:eur-equivalent` (53 assertions). **No extra request**: the block sits on the ENVELOPE and `extractFundamentalsLong` carries it as `eurEquivalent`. Fixtures: `fundamentals_long_eur_2026_11_16.json` comes out of the **real route** with the real `YFinanceService`, `FXService` and `EcbClient` on five non-US quotations (no SEC contact on the workstation), two outages simulated by swapping the FX service and two blocks from the real `build_eur_equivalent` — `gen_fundamentals_long_eur_2026_11_16.py`; `fundamentals_long_eur_prod_2026_11_16.json` is an NVO extract of the production body read by the MCP. Rules:
- **A rate, not a converted amount**: `value × rate` only on the units of `applies_to_units` — never a share count — and the rate is read as served, never rebuilt from `quoted`, never crossed through the dollar.
- **The rate is the ACCOUNTS currency's** (`data.currency`): RIO.L quotes in GBp and gets the USD rate.
- **Three refusals, three sentences** (`amount_in_eur`, `amount_currency_unknown`, `fx_unavailable`); an ECB fallback says why the spot did not serve; a pre-#273 body renders nothing. Time is sliced from the served ISO, never converted.
- The note says today's rate is applied to every fiscal year and is **not the rate of the time**. Measured contrary to R8-1: TWD had a Yahoo spot on 2026-11-16. No account in a minor unit was found, so the factor-100 path is coded, not exercised.

### Montants des comptes (Valorisation, R9-2)

A block right under the four ratio cards, over the `amounts` block of `/ratios` (back #274, `docs/phase0/info-normalisees.md`): enterprise value, EBITDA, free cash flow, total debt, cash, float shares and the two dates. **No extra request**: it takes the same `/ratios` query as the cards (`extractRatios` now carries `source`, `amounts` raw and `currencyCheck`). Pure logic in `utils/infoAmounts.js`, labels in `components/valuation/infoAmountsLabels.js`, rendering in `InfoAmountsBlock.jsx`, verified by `npm run check:info-amounts` (49 assertions). Fixtures: `ratios_amounts_2026_11_16.json` comes out of the **real route** `get_ratios` with the real `YFinanceService` (NOVO-B.CO, NVO, RIO, RIO.L, AIXA.DE, 6525.T, an unknown symbol), `currency_unknown` from the real `info_amounts` — `gen_ratios_amounts_2026_11_16.py`; `ratios_amounts_prod_2026_11_16.json` is NVO's production body read by the MCP. Rules:
- **Amounts are in the ACCOUNTS currency** (`amounts.currency`): NVO quotes USD and publishes DKK, RIO.L quotes GBp and publishes USD — RIO.L's amounts equal RIO's, no factor 100. Nothing is converted, summed or recomputed.
- **A withheld EV is not a missing EV**: `null` + key in `withheld` → the short served reason under the row and the full sentence in a banner (Yahoo adds a quote-currency market cap to accounts-currency debt); a `null` outside `withheld` reads « non servi par la source ». An unknown reason keeps its code.
- **Float shares are a raw count**, no float percentage; `float_exceeds_shares_outstanding` is tri-state (RIO: true, note shown; AIXA.DE: null, no float served).
- A body without the block (FMP path, pre-#274) says the source does not serve it, before the error state.

**F40 — aucun multiple EV/EBITDA sur un EBITDA négatif** (`evEbitdaMultiple`, `utils/infoAmounts.js`) : la carte Valorisation rend « — » et « pas de multiple : EBITDA négatif » (TTAN servait −96,3). C'est la BASE servie (`amounts.ebitda`) qui décide, pas le signe du multiple ; sans bloc `amounts`, rien n'est retiré. Fixture `ratios_ev_ebitda_2026_11_28.json` (`gen_ratios_ev_ebitda_2026_11_28.py`), `check:info-amounts`, `tests/multipleEvNegatif.test.jsx`.

**F156 — deux flux libres, deux lignes** (back D229 `#1288`) : `freeCashflow` = exploitation moins investissements, douze mois déposés à la SEC, arrêté à `freeCashflow_window_end` ; `leveredFreeCashflow` = le chiffre de Yahoo, après charges financières (EOG : 7,91 et 5,56 Md $). Jamais l'un pour l'autre, aucun écart calculé. L'absence du premier a SA raison (`freeCashflow_unavailable_reason`, hors de `withheld`), jamais « non servi par la source » ; base ou raison inconnue = son code. Sans `freeCashflow_basis` (avant D229), le chiffre est rendu sous le nom de Yahoo. Fixture de la vraie route `gen_flux_libre_2026_12_20.py`, `tests/fluxLibre.test.jsx`.

### Étagères d'émission en vigueur (Qualité, R13-2)

Last block of the Quality tab (both its `content` and `empty` states), over the `shelf_registration` block of `/quality` (back #291, `docs/phase0/dilution.md` §6). **No extra request**: the block sits on the ENVELOPE beside `data`; `qualityView` carries it as `shelfServed`, `shelf`, `shelfUnavailableReason`. Pure logic in `utils/shelfRegistration.js`, labels in `components/quality/shelfLabels.js`, rendering in `ShelfBlock.jsx`, verified by `npm run check:shelf` (52 assertions). Fixtures: `quality_shelf_2026_11_16.json` comes out of the **real route** `get_quality_scores` with the real `read_shelf_registration` and `YFinanceService`; the `submissions` index is **replayed** from the back's freezes (no SEC contact on the workstation), the scores go through the yfinance path even for US tickers (the route labels them `source: edgar`), two outages are simulated and two cases derived from a real index, all named in `_provenance` — `gen_quality_shelf_2026_11_16.py`. `quality_shelf_prod_2026_11_16.json` is EOG's production block read by the MCP (identical to the replayed route, pinned). Rules:
- **A shelf is a CAPACITY to issue, never an issuance**: the title, the labels and the served `meaning` say so; the words « dilution », « alerte », any judgement word are banned from the three files (a check greps them).
- **An empty list says « aucune étagère » only if `index_complete_for_window === true`**: `false` and any non-boolean read differently (tri-state, never `Boolean`).
- **A `null` effective date or limit carries its served reason** (`no_effect_notice_in_index`), never a bare dash; the limit is shown as served, never recomputed (no date arithmetic), and the screen says it is an upper bound (a withdrawal or replacement before it is not read).
- **Four refusal reasons, four sentences**, refusal before error; an unknown reason, meaning or basis keeps its code and gets no invented sentence; a pre-#291 body renders nothing. A refused block removes no score.
- No labelled « ATM » sign in this block: the at-the-market mentions are their own block, right below (R13-3).

### Auditeur et contrôle interne (Qualité, R12-2)

Bloc juste avant les étagères, dans les deux états `content` et `empty` de l'onglet, sur le bloc `auditor` de `/quality` (back `#500`, `docs/phase0/auditeur.md`). **Aucune requête de plus** : le bloc est sur l'ENVELOPPE, `qualityView` le recopie (`auditorServed`, `auditor`, `auditorUnavailableReason`). Logique pure dans `utils/auditor.js`, libellés dans `components/quality/auditorLabels.js`, rendu dans `AuditorBlock.jsx`, `npm run check:auditor` (62 vérifications) et `tests/auditor.test.jsx`. Fixtures : `quality_auditor_2026_11_23.json`, sortie de la **vraie route** (application montée, vrais `EDGARService` avec le contact SEC du poste et `YFinanceService`) — EOG, DMRC, XOM, CRWD, AIXA.DE, RIO, ZZZZQ — `gen_quality_auditor_2026_11_23.py` ; **RIO y sort `source_unavailable`** : depuis le poste sa lecture du 20-F a dépassé deux fois le plafond de 10 s du back. `quality_auditor_prod_2026_11_23.json` : les blocs de RIO (deux auditeurs) et d'EOG servis par la production, lus au MCP ; EOG est identique à la vraie route, épinglé. Règles :
- **`auditors` est toujours une liste, rendue dans l'ordre servi** (RIO : KPMG LLP Londres 1118 puis KPMG Perth 1020) ; un champ `null` se lit « non servi ». Deux cabinets se comparent par l'identifiant PCAOB, jamais par le nom (le check refuse une comparaison par `.name`).
- **L'attestation est un tri-état** (`=== true` / `=== false`) : `false` est une valeur DÉPOSÉE (DMRC), dite « Non, tel que déposé » ; `null` porte sa raison servie (`not_filed`, `conflicting_values`, `unreadable_value`).
- **Huit raisons de refus, huit phrases**, refus avant erreur ; une raison, une forme ou une base de CIK inconnues gardent leur code ; un corps d'avant `#500` ne rend rien. `reporting_cik` (XOM, DMRC) est dit en une phrase. Un refus n'enlève aucun score.
- Aucun mot de jugement, aucune icône de validation (ni coche ni bouclier), aucune couleur de gain ou de perte : le check les cherche.

### Programme de vente d'actions au fil du marché (Qualité, R13-3)

Bloc juste sous les étagères, dans les deux états `content` et `empty` de l'onglet, sur le bloc `atm_program` de `/quality` (back `#504`, arbitrage back `#502` option C, `docs/phase0/dilution-atm.md`). **Aucune requête de plus** : le bloc est sur l'ENVELOPPE, `qualityView` le recopie (`atmServed`, `atm`, `atmUnavailableReason`). Logique pure dans `utils/atmProgram.js`, libellés dans `components/quality/atmLabels.js`, rendu dans `AtmProgramBlock.jsx`, `npm run check:atm` (69 vérifications) et `tests/atmProgram.test.jsx` (6). Fixtures : `quality_atm_2026_11_23.json`, sortie de la **vraie route** (application montée, vrais `EDGARService` avec le contact SEC du poste — plein texte `efts.sec.gov` compris — et `YFinanceService`) — MSTR 31 + 1, RIOT 2 + 1, ARDX 0 + 1, CRWD 0 + 1, EOG 0 + 0, AIXA.DE, ZZZZQ — `gen_quality_atm_2026_11_23.py` ; `quality_atm_prod_2026_11_23.json` : le bloc CRWD servi par la production (identique à la vraie route, épinglé) et les comptes et bornes de la liste de MSTR, lus au MCP. Règles :
- **Deux lignes, jamais additionnées**, dans l'ordre de l'arbitrage : « Suppléments de vente déposés » (`424B5`) puis « Enregistrements qui mentionnent un programme » (`S-3`/`F-3`) ; une phrase dit pourquoi elles ne s'additionnent pas. Le check refuse toute somme (`.count +`, `reduce(`).
- **Une mention, jamais une émission ni un nombre d'actions** : la phrase de sens servie le dit ; « dilution » et les mots de jugement sont interdits dans les trois fichiers.
- **`count` `null` se lit « recherche incomplète »** avec sa raison servie, jamais 0, et une liste vide sans compte n'est jamais « aucun dépôt » ; les dépôts lus restent listés. Un 0 servi est un zéro mesuré (EOG : l'index n'a aucune des cinq formes dans la fenêtre). `search_complete` est un tri-état.
- **Chaque dépôt garde sa date, sa forme et son lien EDGAR**, dans l'ordre servi ; cinq montrés, le reste à la demande (MSTR en sert 31).
- **Quatre raisons de refus, quatre phrases**, refus avant erreur ; une raison ou un sens inconnus gardent leur code ; un corps d'avant `#504` ne rend rien. Un refus n'enlève aucun score.

### Lettres de commentaires de la SEC (Qualité, R39-2)

Dernier bloc de l'onglet Qualité, dans ses deux états `content` et `empty`, juste sous le programme au fil du marché, sur `GET /ticker/{s}/comment-letters` (back `#350`, Phase 0 back `docs/phase0/lettres-commentaires.md`). **Sa propre requête** (hook `useTickerCommentLetters`, 24 h, la route lit l'index déjà caché par `/filings`) : un refus ou une panne du bloc n'enlève aucun score. Logique pure dans `utils/commentLetters.js`, libellés dans `components/quality/commentLettersLabels.js`, rendu dans `CommentLettersBlock.jsx`, `npm run check:comment-letters` (66 vérifications) et `tests/commentLetters.test.jsx` (4). La route quitte `PENDING_ROUTES`. Fixture : `comment_letters_2026_11_23.json`, sortie de la **vraie route** (application montée, vrai `EDGARService` avec le contact SEC du poste), corps entiers — EOG, MPWR, RIO, ARDX, AIXA.DE, ZZZZQ — `gen_comment_letters_2026_11_23.py` ; `comment_letters_prod_2026_11_23.json` : le corps d'EOG servi par la production, lu au MCP (lignes, comptes et fenêtre identiques à la vraie route, épinglé). Règles :
- **Des lignes, jamais des échanges** : chaque `UPLOAD` (« Lettre de la SEC à la société ») et chaque `CORRESP` (« Courrier de la société à la SEC ») est montré seul, dans l'ordre servi, avec sa date et son lien EDGAR ; huit montrés, le reste à la demande (RIO en sert 38). Les mots « réponse », « échange », « alerte » sont interdits (le check les cherche) : la Phase 0 a refusé le regroupement sur mesure, et un `CORRESP` peut être une demande de mise en vigueur (ARDX).
- **Un bloc vide se lit dans sa fenêtre** : « Rien dans la fenêtre lue depuis le 15/01/2020 » (MPWR), jamais « rien à signaler » ; « rien » n'est dit que sur un total servi à 0. `window.complete` est un tri-état : `false` dit combien de pages anciennes n'ont pas été lues.
- **Comptes, dernière date et âge sont SERVIS** (EOG : 8 / 9 / 17, 30/09/2022, 1515 jours) : rien n'est recompté, trié ni daté côté front ; un compte absent est `—`, jamais 0. Une forme inconnue garde son code.
- **Cinq états** : chargement → refus hors US (404 `out_of_coverage`, `CoverageRefusal` avec la phrase du serveur, avant l'erreur) → erreur (404 nu d'un symbole inconnu, SEC muette) → corps sans liste → contenu.

### Présence dans les fonds islamiques US (Halal, R14-2)

Carte sous « Statut de conformité » dans l'onglet Halal (donc dans Synthèse, qui empile Vue d'ensemble puis Halal), sur `GET /ticker/{s}/islamic-funds` (back `#507`, corrigé par `#510` : la route sortait en 503 une fois sur deux). Logique pure dans `utils/islamicFunds.js`, libellés dans `components/halal/islamicFundsLabels.js`, rendu dans `IslamicFundsCard.jsx`, hook `useTickerIslamicFunds.js` (24 h, le cache du back), `npm run check:islamic-funds` (82 vérifications) et `tests/islamicFunds.test.jsx` (5). Fixtures : `islamic_funds_2026_11_23.json`, sortie de la **vraie route** (application montée, vrai `EDGARService` avec le contact SEC du poste, ISIN tirés d'une base SQLite d'EXEMPLE en mémoire : le poste n'a pas de clé FMP) — EOG, CRWD, RIO, NVO, AIXA.DE, VOXR (deux ISIN : conflit), ZZZZQ (aucun ISIN), base injoignable, SEC muette simulée (503) — `gen_islamic_funds_2026_11_23.py` ; `islamic_funds_prod_2026_11_23.json` : le corps de RIO servi par la production, lu au MCP (lignes identiques à la vraie route, épinglé ; seule `isin_source` diffère). Règles :
- **Un signal, jamais un verdict** : `held: false` se lit « Non détenu au rapport du … », jamais « non conforme » ; le sens servi est traduit, une note renvoie au certificateur. Mots de verdict, icônes de validation et teintes de gain ou de perte interdits dans les trois fichiers (le check les cherche).
- **`held` est un tri-état** (`=== true` / `=== false`) ; `null` porte sa raison servie (six raisons : cinq du service, `portfolio_store_unreachable` de la route), une raison inconnue garde son code. Sans ISIN sûr, la raison est dite une fois en tête et aucune présence n'est affirmée.
- **`percent_of_net_assets` est déjà EN POUR CENT** (EOG chez SPUS : 0,1994 → « 0,20 % » ; RIO chez Amana Developing World : « 3,69 % ») : `formatPercent({alreadyPercent: true})`, aucune multiplication (le check la cherche). Montants en dollars par le nom du champ N-PORT (`value_usd`), jamais par une devise de profil. Les montants ne sont lus que sur une ligne détenue.
- **Les deux compteurs sont servis**, jamais recomptés ; les lignes restent dans l'ordre servi ; le seuil d'âge du back n'est pas recopié (`stale` tri-état, seul `true` affiche une note avec l'âge servi).
- **Le 503 (SEC muette) est une erreur, pas une absence** : l'écran dit qu'une panne ne se lit jamais « non détenu ». Aucune gate US, aucun `out_of_coverage` : la route répond 200 pour tout symbole.

### Discovery — the screener stops describing the portfolio and starts searching

Backed by the back's `feat/screener-discovery` and `feat/sectors-and-discovery`
(`docs/screener-discovery.md`, `docs/sectors-discovery.md`). Pure logic in
`utils/discovery.js` (screener + insider clusters) and `utils/marketDiscovery.js`
(sectors, market valuation, symbol search, SEC frame distributions); label
tables in `components/screener/discoveryLabels.js`; verified by
`npm run check:discovery` (260 assertions on payloads frozen on 2026-09-18).

Seven surfaces: the Screener's **discovery filter panel**, its **insider
cluster-buys view**, **Marchés › Secteurs** (list → sector → industry, plus the
SEC frame distributions), **Marchés › Valorisation**, and the **top-bar name
search**.

- **The screen input unit is not the API unit, and the gap fails silently.**
  `max_debt_to_market_cap` is a quotient — `0.3` means 30 % — so sending `30`
  is a valid request that filters *nothing* and reads as an unfiltered total.
  Capitalisation likewise types in **billions**. `SCREEN_TO_PARAM` +
  `toParamValue` apply the factor at send time, and the check pins all four.
  An empty field sends **no parameter**: `min_market_cap=0` is an *active*
  filter that would drop the 3 081 issuers with no computable market cap.
- **A discovery filter restricts TWICE** — by its criterion and by its
  coverage — and the panel says so, naming every active filter's issuer count
  from `/screener/options` (market cap 3 904, Piotroski 4 898, debt/cap 2 184,
  **ROIC 890**) and which one binds. No denominator: `total` is the count
  *after* filtering and the base universe size is not served, so an absolute
  count is exact where a ratio would be invented.
- **The textual capitalisation category stays, next to the amount.** It covers
  rows the amount never will (no XBRL filing, no share count). They sit side by
  side with one sentence on the difference; 81 % only of "Mid Cap" rows with a
  known amount are really between 2 and 10 Md$.
- **Sort keys are checked against the served `/options` metric keys**, which
  the back builds from its two sort dictionaries. An unknown key is a 422:
  `sort=symbol` and `sort=market_cap` do not exist, `sort=market_cap_usd` does.
- **Six snapshot dates, never merged.** The two old ones (universe, XBRL
  ratios) plus one per discovery ingestion step. Merging them would make a
  quarter-old insider set look as fresh as today's close — measured 31 days
  apart on 2026-09-18.
- **The insider window is the first thing on screen**, because the SEC set runs
  a quarter behind (`2026q1`, 2026-01-02 → 2026-03-31 on 2026-09-18).
  "Recently" means that window, and not saying so would be wrong by five
  months. The back's `notice` is rendered verbatim; no verdict word, no
  directional colour. **`market_cap_status` is declared by that route's model
  but absent from its `select`** — always null, so it is not rendered there,
  and the check pins the reason.
- **More distinct insiders than transactions is a verifiable contradiction
  between two served fields**, the only kind this repo flags — 9 of the 10
  leading rows, LYEL at 14 buyers for 2 transactions. It marks a *collective
  filing*, typically a recently-IPO'd issuer where the "buy" is one leg of a
  placement. Named on the row and counted in a notice; **never turned into a
  filter**. SSP (20 buyers, 45 transactions) is the counter-example that proves
  the flag discriminates.
- **Three sector warnings are rendered, not summarised**: the universe is **US
  listings** (32,45 % for technology is the US market's weight, not the
  world's); the three homonymous "weights" have different denominators, so
  `weights_sum` is shown as an integrity control — `complete` when it must be 1
  and is, `partial_by_design` for the 50 top companies of an 861-company sector
  (76,02 % measured on Industrials, and completing it mentally would overstate
  concentration); and the source is an **unofficial internal API**,
  `source_kind` being a served field.
- **`ytd_return_ratio` and `growth_estimate_ratio` are RATIOS.** Micron serves
  `5.846` = **+584,6 %**. `formatRatioAsPercent` is the single conversion site.
  The analyst target is relayed beside the last price and never turned into a
  "potential", which would be a verdict manufactured here.
- **Market valuation: one chart per series, estimates on their own line.** The
  CAPE tops at 44,19 and the dividend yield near 14 %, so a shared axis would
  flatten the second. An `is_estimate` point leaves `value` and enters
  `estimate` — invisible otherwise. `n_full_series` and `n_served` stay apart:
  the percentile is computed on the **full** history and cut on the way out, so
  narrowing the window (551 → 273 → 132 Ko measured) moves no percentile. A
  percentile is a coordinate; the judgement word is absent and the check greps
  for it.
- **Name search replaces the universe autocomplete**, which returned nothing
  for AIXTRON. Results are **grouped by company with `is_us_listing` per row**,
  because 7 of 20 measured queries put the US ADR first (`RIO` before `RIO.L`,
  `SAN` before `SAN.MC`) — the user picks the venue by *seeing* the options.
  The grouping is a named heuristic (no issuer id in the source); Santander's
  three entities stay separate. **No ISIN is displayed because none is served**
  — the only available source returns another company's ISIN, which passes its
  own checksum. Do not fill that hole from another source without measuring.
- **`/markets/sector-fundamentals` is the most expensive route cold** (up to
  twelve SEC frames, 7,8 s measured), so it sits behind `LazySection` and the
  metric selector does **not** re-call it: the three metrics arrive in one
  payload. `retry: 0`, because a retry would pay the SEC rate budget twice for
  the same question. Its four served limitations are rendered, including that a
  *running* fiscal year is not comparable to a closed one (95,4 % of the
  previous year's issuer count).
- **SIC division labels come from the front table, deliberately.**
  `/screener/options` serves them **double-encoded** in production
  (« Agriculture, sylviculture et pÃªche »); the letter and the count are read
  from the back, the label from `SIC_DIVISIONS`, and the check pins both sides
  of the discrepancy so nobody "simplifies" the table away.
- Measured on first paint: **Screener 2 requests** (`/screener`,
  `/screener/options`), insider view **+1**, **Marchés 2** (unchanged),
  Secteurs **+1** with the SEC frames firing only on scroll, Valorisation
  **+1**, and the search box costs **0** until the second keystroke.

### Screener › Présélection mondiale — the criteria are FILTERS, never columns

Third view of `ScreenerPage`, backed by the back's `feat/global-screener`
(PR #149 — `docs/global-screener.md` is the front's contract,
`docs/phase0/global-screener.md` the measurements, both dated 2026-10-04). Pure
logic in `utils/globalScreener.js`, label table in
`components/screener/globalScreenerLabels.js`, rendering in
`GlobalScreenerPanel.jsx` + `GlobalScreenerTable.jsx`, two hooks in
`useGlobalScreener.js`, verified by `npm run check:screener-global`
(**353 assertions**).

**Why it exists:** our own `universe` can only put a financial bound on **1 183
non-US rows out of 57 091**; this source serves **40 305** rows carrying a net
debt / EBITDA. It is the tool for « decide on markets I have not invested in
yet ».

**The fixture is the back's own HTTP output.**
`scripts/fixtures/screener_global_2026_10_04.json` holds **nineteen** bodies,
each captured by running the branch's route in process over a replayer of its
sixteen **real** frozen upstream responses — same bytes the front will get in
production, status code included. Three provenances are spelled out in the
check's header, including the **one** combination that is assembled (no network
capture produces `aucune_ligne_du_perimetre_ne_porte_le_critere`; its three
numbers each come from a real response).

- **NO CRITERION COLUMN, EVER.** `criterion_values_served` is `false` on every
  response and always will be: the POST body's `fields` key is ignored by the
  source (3 fields asked, 1 present, and that 1 is `symbol`). A « net debt /
  EBITDA » column would be empty or zero — a falsehood. The criteria are FILTER
  controls; what comes back on screen is **`filters_applied`** — « here is what
  I asked », never « here is what it is worth ». The sentence saying so is built
  from `criterion_values_reason`, never hardcoded, so the screen would change by
  itself if the source ever served values. The check proves the absence
  **data-driven**: it takes the 27 criteria and 22 upstream field names served
  by `/options` and asserts none is a column key, a row key, a camelCase row
  key, or a `row.<x>` access in the JSX.
- **Two of the eight sort fields have no column and cannot have one**
  (`net_debt_to_ebitda`, `roe`). The order comes from the source, the value does
  not — and the screen says that rather than leaving a column apparently
  missing.
- **TWO UNITS PER ROW, plus a third currency that is the unit of nothing.**
  `price_unit` can be a **minor unit** (`GBp`, `ZAc`, `ILA`, and **`KWF`**, a
  **thousandth**, discovered by that lot and absent from this repo's table);
  `market_cap_unit` is the **major** unit of the same currency;
  `reporting_currency` is the accounting currency. SHEL.L: **3 596,50 GBp**,
  **204,92 Md GBP**, publishes in **USD** — three codes on one row.
  **`aggregateSymbol` is NOT used here**, and that is the point: it returns an
  empty string beside a minor-unit quote because the rest of the repo has no
  unit for the aggregate. **This route serves it**, so this screen prints it —
  the twin open point stays open everywhere else.
- **`market_cap_unit_rule: devise_de_cotation` is the NORMAL case, not an edge
  one** — every non-minor-unit quote is in it, EUR and JPY included. It means
  the major unit was **not measured** for that currency, the screen says
  « unité non mesurée » beside the amount, and the footer counts both
  populations per page. Measured on LSE: 9 rows in a minor unit with a measured
  major unit, 1 row (TYT.L, a Japanese line on the London venue) reusing the
  quote currency.
- **A `null` is never a `0`, and a dash never comes alone.** Every absence
  carries the back's own `unavailable_reasons{field: reason}` in the cell's
  tooltip, and `dashWithoutReason` flags the day the back stops naming one.
  **This was the defect sitting right next door** — `ValuationTab.jsx` printed
  three bare `'—'` because `MetricRow` has no `reason` prop (removed by R3-2);
  this one does not repeat it, and a check pins that `MetricRow` is absent
  from the subtree.
- **An empty list is not a verdict — the lesson back #132 paid.** The seven
  `zero_reason` codes get **seven distinct French labels** and seven distinct
  levers, and a check asserts no two share either. The sharp one is
  `aucune_ligne_du_perimetre_ne_porte_le_critere`: « the question could not be
  asked », explicitly *not* « nothing matches ».
  **MEASURED, CONTRARY TO THE BRIEF: three of the seven cannot reach the front
  at all.** `validate_scope` answers **422** on a declared-but-mute region,
  venue or industry *before* calling the source, so
  `region_sans_ligne_chez_yahoo`, `place_sans_ligne_chez_yahoo` and
  `industrie_sans_ligne_chez_yahoo` arrive as a **refusal detail**, never as a
  `zero_reason`. All seven are labelled anyway — the code exists in the served
  model, and a missing label the day that guard moves would leave a machine
  identifier on screen.
- **A 422 is a VALUE, not an outage**, and it is the only interception in
  `api.js` for this route (mirror of the `out_of_coverage` one, equally narrow).
  **`detail` has TWO measured shapes**: a **string** when the route refuses (a
  monetary bound, a dead venue, an unknown sort, a missing scope) and a **list**
  of pydantic errors when FastAPI validates (`limit=251`). Reading only the
  first leaves the screen mute on the one a user triggers by typing a number.
- **`criteria_coverage` is ALWAYS on screen, not only at zero.** Measured on
  `JPX`: **3 433 of 3 834** rows carry the net debt / EBITDA, so **401** leave
  the list **without any of their values being wrong**. The served part is a
  full bar, the missing part is **hatched from `currentColor`** (same grammar as
  the Benchmark coverage bar — a hatch is an absence, not a datum).
  **The banks are shown to be among them, not asserted to be:** `8306.T`
  (Mitsubishi UFJ) is the **first** row of the same `JPX` scope with no bound —
  the largest capitalisation on the venue, every served field present — and it
  is **absent** from the leverage-filtered page. A one-click « same scope,
  no bound » lever puts it back. One measured sentence names the case
  (`BANK_COVERAGE_MEASURE`), and it is **the only hardcoded number of the whole
  lot**: each of its seven figures is literally in `docs/phase0/global-screener.md`
  §5.4, and the check pins them.
- **The dropdowns come from `/options`, and the dead values are SHOWN as dead** —
  in a disabled `<optgroup>`, never hidden: a region the library declares and
  which returns zero in silence must be distinguishable from one that does not
  exist. That is what the three `*_declared_but_empty` fields are for (9 regions,
  8 venues, 56 industry labels).
- **No fifty-row region table is copied into the front.** `Intl.DisplayNames`
  with `fallback: 'none'` names them, and an unassigned code prints raw.
  **Measured surprise: `ZZ` is NOT an unknown code** — CLDR reserves it and
  translates it (« région inconnue »), so a fallback test written on `zz`
  validates the opposite of what it thinks; use `qq`. And exactly **one** of the
  nine dead regions is not even an ISO code: `sw`.
  The eleven **sectors** get an eleven-entry French table keyed by the exact
  string the back accepts; the **89 industries are not translated**, because no
  translation is measured and the value sent must be the source's own string.
- **No verdict, no composite score, no arrow, no semantic colour.**
  `check:screener-global` greps 21 judgement words by word boundary over the
  five files with comments stripped, plus every hex, `rgb()`, CSS colour name,
  `semantic-positive/negative`, `TrendBadge` and trend arrows.
  **Measured exception, and it is the back's:** its served `note` contains the
  word « recommande » — inside « Cette route ne classe rien et ne recommande
  rien », i.e. in its **negation**, and that note is rendered verbatim. The
  check therefore allows that word **only** as that negation rather than
  dropping it from the list.
- **Responsive, and the harness limit is stated.** `resize_window` could not go
  under 1 280 px in this environment (`innerWidth` stayed 1 280, `outerWidth`
  0), so the 400 px case was measured by **forcing the content container to
  352 px** (400 − 2 × 24 px of `main` padding) **with the `sm:`/`lg:` media
  queries still active** — i.e. the four-column grid, stricter than the single
  column a real 400 px gives: **0 px of overflow, 0 elements out of frame**.
  The sixteen-column table lives in its own `overflow-x-auto` (2 346 px
  measured inside a 351 px box), so it never pushes the page body. No
  `grid-cols-12 gap-6` anywhere — that one cost 69 px once already.
- **Two hooks, and neither fires on an empty form.** `/screener/global` is
  `enabled` only once a region or a venue is picked (the scope is mandatory
  upstream, and firing without one would turn a blank form into a refusal
  message). `staleTime` 1 h matches the back's `yahoo_global_screener` TTL;
  `/options` costs the back **zero outgoing calls**, so it loads at once with a
  24 h `staleTime`.
- Known consequence of the repo's single format site: a JPY price prints with
  **no decimals** (`2 856,5 JPY` → « ¥ 2 857 »), because `formatCurrency` has
  applied that yen rule everywhere since before this lot. Changing it here would
  create a second yen convention; it is named rather than forked.

### Cours mensuels de la Banque mondiale (Marchés › Matières premières, F113)

Bloc sous les cotations à terme, dans son propre `LazySection` (`matieres-mensuelles`), sur `/macro/commodities/pink-sheet`, `/series` et `/definitions`. Logique pure `utils/pinkSheet.js`, libellés `components/markets/commodities/pinkSheetLabels.js`, `npm run check:pink-sheet`, fixture des vraies routes (`gen_pink_sheet_2026_12_12.py`). Règles : **une série à la fois** (neuf unités, dont un indice et des cents) ; les mois sans valeur sont **absents** de `history`, le front les remet sur l'axe en `null` pour couper la courbe (252 sur `sawnwood_cameroon`) ; les notes ne sont rattachées à aucune série et ne sont lues qu'à l'ouverture ; jamais raccordées aux cotations à terme.

### Macro page — twenty-two sections, and the network drew the layout

Twelve sections came from PR #57, two more (**Pétrole**, **Gaz**) from the EIA work, two more (**Régime de stress**, **Inflation et liquidité — positions historiques**) from F8, one more (**Courbe des taux zone euro**) from F10, one more (**PIB en temps réel (GDPNow)**) from R24-2, one more (**Primary dealers — positions nettes**) from R55-2, one more (**Détroits et canaux — passages de navires**) from R60-2, one more (**Chiffres publiés et révisions (ALFRED)**) from R61-2, one more (**Titres détenus par la Fed (SOMA)**) from R59-2. The invariant is **one section, one request, fired when the section scrolls into view** (`LazySection` → `visible` → the hook's `enabled`). The back measured the seven `/macro/us/extended` groups at 63 FRED calls and 28,7 s of limiter wait against axios' 20 s timeout: a page that asked for everything on mount would render *nothing*. Measured on first paint: **2 requests** (both dashboards), zero energy. Reaching a section costs exactly one. Since F1-f-3 each of the seven sub-tabs mounts only its own sections, and the dashboards are read only under Situation and Inflation et activité (see Routing). `MACRO_SECTIONS` in `macro/extendedLabels.js` is the single source for the anchor bar and `check:macro-extended` pins its length.

**Energy is TWO sections, not one**, and that is the reason: petroleum and gas are two EIA reports on two routes published on two different days. One section would fire two requests the moment it became visible, and would put two incomparable freshness stories under one heading. Pure logic in `utils/energy.js`, labels in `macro/energyLabels.js`, verified by `npm run check:energy` (160 assertions on the real payloads of both routes). Four invariants:

- **A percentage on a negative base is never rendered, and never reconstructed.** Net imports are −3 740 kb/j (the US exports net), so the back serves `change_*_pct: null` + `negative_base`; the front shows the **absolute** change (+19 kb/j) and says why. Recomputing the quotient client-side would undo a decision the back took on a measurement — it is the same shape of falsehood as ROE on negative equity, where two signs cancel.
- **Components are never added to their total.** Measured: `south_central_salt` (222) + `south_central_nonsalt` (817) = `south_central` (1 039) and the five top-level regions = `lower_48` (3 298), *exactly*. Three of the eight served rows are totals of three others; summing all eight gives 7 635 Bcf, 2,32× the real stock. Components render indented under their total, `sumCheck` verifies the identity, and the screen only ever serves the total the EIA publishes. The SPR is likewise served apart from commercial crude — a political decision, not a market flow.
- **A publication time is never fabricated.** Gas writes its own released date, time and next release (Thursday 10:30 ET). Petroleum has only an HTTP `Last-Modified`, relayed **verbatim in UTC** and displayed *separately* from the announced schedule: the header reads 09:36 ET against an announced 10:30 ET, because the files are written before they are published. Never convert it, and never render it with `toLocaleString`, which would show the reader's own timezone.
- **`eia_key_missing` is "awaiting a key", not an outage.** The back's `detail` — naming `EIA_API_KEY` and the free registration URL — is rendered verbatim, and the block iterates over *served* series rather than a key list written in the front. **Once the key was set it did NOT fill in (F29, 2026-11-28)**: a seasonal series carries `five_year_average` / `deviation` / `deviation_pct`, never `value`, and the screen drew seven dashes under a green check whose filled case was hand-written in the wrong shape. `seasonalEntryView` reads the real shape, the served `method` is shown verbatim, and the fixture `energy_seasonal_2026_11_28.json` comes out of the real route. **No signal, no directional colour, no forecast vocabulary**: CFTC positioning is a fourth measurement vocabulary, EIA stocks are not a fifth because they carry no verdict at all. `check:energy` greps `FORBIDDEN_ENERGY_WORDS` in the labels and in both sections.

**The two regime sections (F8) read two routes that always answer 200** — `/macro/us/regime/stress` (back lots 10a-2/10a-3) and `/macro/us/regime/inflation-liquidity` (lot 10c-1c). Pure logic in `utils/macroRegime.js`, labels in `macro/regimeLabels.js`, verified by `npm run check:macro-regime` (101 assertions). Fixtures: `macro_regime_2026_11_16.json` comes out of the **real routes**, the full stress row written by the **real job** `refresh_macro_regime.run` on the real `NFCI` (public `fredgraph.csv`, last three points equal to the MCP's) into an in-memory SQLite base — `gen_macro_regime_2026_11_16.py`; `macro_regime_prod_2026_11_16.json` holds the production bodies read by the MCP. Rules:
- **The stress route re-reads a weekly computation and computes nothing.** In production it serves `no_rows` until `cron-regime` first runs (2026-11-16): a named absence, not an outage. **Two dates side by side, never merged** — the computation (`computed_age_days`) and the last observed week (`last_observation_age_days`). An estimator that gave up keeps its row, `null` probability with the served reason, `fit_error` relayed verbatim, and **no regime shown without a probability**.
- **A probability under 1 % keeps three significant digits** (0,0357 %, not « 0,04 % » nor « 0,00 % », which would read as a measured zero). The chart's Y axis is pinned to [0, 1] **only when the served points are verified inside it**; the served threshold is a dashed reference line, one neutral hue.
- **No threshold and no labelled regime on inflation-liquidity** (back arbitration `#204`). A percentile is never shown without its base (start date, `n`); each axis states its base **before** its rows — inflation shares one window, liquidity does **not** (`shared_base: false`) and the screen says its four percentiles do not compare. The percentile is a **position mark** (`left`), never a width, and has no mark out of [0, 100]. A position older than the last observation (CPI: October has no year-ago point) names both dates. One leg down keeps its row with its reason and a header count; all down or no key → one named sentence.

**The euro yield curve section (F10) reads `/macro/eu/curve`** (back `#174`, ECB `YC` flow + Bundesbank Bund), right after the US curve. Pure logic in `utils/macroEuCurve.js`, labels in `macro/euCurveLabels.js`, verified by `npm run check:macro-eu-curve` (82 assertions). Fixture: `macro_eu_curve_2026_11_16.json` comes out of the **real route** with the **real** `EcbClient`/`BundesbankClient` (live network), its `latest` body equal to the production one read by the MCP the same day — `gen_macro_eu_curve_2026_11_16.py`. Rules:
- **A fitted model, not quoted points** (`method.quoted_points: false`, Svensson): the model is named and the served `not_directly_comparable_to` sentence rendered verbatim, **before** the charts. The US curve above is quoted par yields; the two are not compared on screen.
- **Two rating variants side by side, none by default** (`aaa`, `all_ratings`: ~72 bp apart at 10Y). No selector, no front-computed gap between them (not served). Spreads are the served per-variant ones.
- **Rows are joined by tenor NAME on the served `tenors` list**, never by index; a missing tenor stays `null` with its sentence (no carry from another day); a comparison with no session (`no_observation_before_target`, first session 2004-09-06) is not drawn and is named with its target date; a holiday-shifted session says both dates.
- **The Bund is an issuer, not a curve tenor**: read at the curve's `as_of`, its own fresher `source_last_date` said, two distinct absence sentences. `ecb_unavailable` and the bare `{source: "none", data: null}` of the real route are two named absences, never `malformed`.

**The GDPNow section (R24-2) reads `/macro/us/gdpnow`** (back `#315`, `v1`, always 200), right after « Cycle et récession ». Pure logic in `utils/macroGdpnow.js`, labels in `macro/gdpnowLabels.js`, verified by `npm run check:macro-gdpnow` (93 assertions). Fixture: `macro_gdpnow_2026_11_17.json` comes out of the **real route** with the **real** `AtlantaFedClient` (live workbook); no FRED key on the workstation, so the value comes from the public `fredgraph.csv` and `last_updated` is copied from the production body read by the MCP (named in `_provenance`) — `gen_macro_gdpnow_2026_11_17.py`. Rules:
- **The only forecast the back serves, and it says so first**: `kind: "model_estimate"` renders a badge and a sentence **before** the value, and only when served (another `kind` gets neither).
- **The error of ITS position sits next to the value**, never the global track record alone: 1,31 pt more than 30 days before quarter end, 0,92 from 0 to 30, 0,71 after (served `expected_error`); the global 0,61 pt judges only the last estimate of a quarter. The estimate date is FRED's `last_updated`, never the read time; without it, no position and no error, each with its sentence.
- **Two blocks, two `status`**: a mute workbook keeps the FRED value; a missing FRED value keeps the workbook; both down → one named sentence. Track-record gap is the **served** `error` (BEA − model), 2020 rows marked from the served `excludes`. Release texts are the Atlanta Fed's English, verbatim. No threshold, no regime, no recession word (a check greps them, served texts included).

**The primary dealers section (R55-2) reads `/macro/primary-dealers/positions`** (back `#365`, NY Fed, no key, always 200), right after « Positionnement ». Pure logic in `utils/macroPrimaryDealers.js`, labels in `macro/primaryDealersLabels.js`, rendering in `PrimaryDealersSection.jsx`, hook `useMacroPrimaryDealers.js` (6 h, the back's per-series cache), verified by `npm run check:macro-primary-dealers` (79 assertions). Fixture: `macro_primary_dealers_2026_11_17.json` comes out of the **real route** with the **real** `NyFedClient` (live network); the variants are the same 19 series replayed with one named change each (a TIPS series mute, bills +100 M$, a line with no numeric value, the previous week removed, all mute, no client) — `gen_macro_primary_dealers_2026_11_17.py`. The `latest` body equals the production body read by the MCP the same evening, all 19 lines pinned. Rules:
- **The Treasury total reads « y compris TIPS »**, against the NY Fed's own label (« excluding TIPS »), which is rendered verbatim beside it: measured back-side (R55-0), the total equals its fifteen components TIPS included, 123 weeks out of 123.
- **The tranches are indented under the total ONLY when `decomposes_total === true`** for the served week (tri-state, never `Boolean`). `broken` (gap served, signed) and `not_checkable` (missing series named by their served label) leave them flat, with a sentence. The identity sits **before** the table.
- **Millions of dollars as served**, nothing converted, summed, re-sorted or recomputed (no week change, no gap). A missing previous week is « — », never `0 M$`; a line with no value carries its reason. A percentile is a **position mark** (`left`), only inside [0, 100], with its window (`SBN2024`, from 03/07/2024) said; the window `note` is rendered verbatim.
- No colour of gain or loss, no signal word (the check greps them, served texts included). Two whole-response absences (`nyfed_unreachable`, `client_missing`), two sentences; an unknown code is kept, no sentence invented.

**The Fed holdings section (R59-2) reads `/macro/soma/holdings`** (back `#386`, NY Fed, no key, always 200), right after « Liquidité Fed » — one request. Pure logic in `utils/macroFedHoldings.js`, labels in `macro/fedHoldingsLabels.js`, rendering in `FedHoldingsSection.jsx`, hook `useMacroFedHoldings.js` (6 h), verified by `npm run check:macro-fed-holdings` (85 assertions). Fixture: `macro_fed_holdings_2026_11_18.json` comes out of the **real route** with the **real** `NyFedClient` (live network); the variants are the same summary and Treasury detail replayed through `soma.build_payload` with one named change each (bills +1 Md$, MBS emptied, previous date removed, detail mute, one detail line +1 Md$, summary mute, no client) — `gen_macro_fed_holdings_2026_11_18.py`. The `latest` body equals the production body read by the MCP the same morning (total, seven posts, TIPS compensation, profile pinned). Rules:
- **Amounts are served in DOLLARS and shown in Md$, one scale for the whole section** (6 364,92 Md$ beside 2,35 Md$), the exact served dollar figure in `title`. One `1e9` constant in the logic (the check counts it); nothing else is converted, summed or recomputed (changes, identity gap, bucket shares are served).
- **The seven posts are indented under the total ONLY when `decomposes_total === true`**; `broken` shows the served gap in dollars, `not_checkable` names the empty posts by their served label. The identity sits before the table.
- **TIPS inflation compensation is OUTSIDE the published total** (`in_total: false`): its own line under the table with the served note, never added.
- **The maturity profile is the Treasury only, in nominal**, served scope sentence first; buckets and shares as served, a bar by `flexGrow` on served amounts (not drawn if one is negative), the detail-vs-summary reconciliation shown with the served post labels. Five refusal reasons, five sentences; an unknown code is kept.
- The window was **chosen after measurement** (`chosen_after_measurement`) and the served note says so beside the footer. No gain/loss colour, no policy word (« resserrement », « assouplissement » are banned with the rest, served texts included).

**The term premium block (R58-2) sits at the bottom of « Courbe des taux »**, over the `term_premium_10y` line of the `rates` group (back `#373`, note corrected by D21) — **the section's existing `rates` query, no extra request**, and **not a tile**: `IndicatorTile` turns any `note` into « historique limité », which would hide the one sentence this series needs. Pure logic in `utils/macroTermPremium.js`, labels in `macro/termPremiumLabels.js`, rendering in `TermPremiumBlock.jsx`, verified by `npm run check:macro-term-premium` (59 assertions). Fixture: `macro_term_premium_2026_11_18.json` comes out of the **real route** `macro_extended(groups=rates)` with the **real** `FredClient`, only its HTTP `_get` replaced by the public `fredgraph.csv` (no FRED key on the workstation); the muted-series and no-key cases go through the same route — `gen_macro_term_premium_2026_11_18.py`. `macro_term_premium_prod_2026_11_18.json` is the production line read by the MCP, pinned identical. Rules:
- **The served `note` comes BEFORE the value and the history**, verbatim (Kim-Wright model estimate, not observable; the 79,11 % / 100 % gap is about the model's ADJUSTED 10-year `THREEFY10`, not the premium). The « Estimation de modèle » badge shows only when that note is served; a body without it says so and invents none.
- **Three absences, three sentences**: group `unavailable` (served reason, unknown code kept), key absent (server before `#373`), key `null` (FRED muted on this series alone — the group is `partial`, the policy rates stay). Changes are in points as served; no gap to the observed 10-year, no threshold, no bound (a negative premium prints negative).

**The straits section (R60-2) reads `/macro/portwatch/chokepoints`** (back `#378`, IMF PortWatch, no key, always 200), right after « Gaz » — twentieth section, one request. Pure logic in `utils/macroChokepoints.js`, labels in `macro/chokepointsLabels.js`, rendering in `ChokepointsSection.jsx`, hook `useMacroChokepoints.js` (6 h, the back's cache), verified by `npm run check:macro-chokepoints` (80 assertions). Fixture: `macro_chokepoints_2026_11_18.json` comes out of the **real route** with the **real** `PortWatchClient` (live network); the variants are the same rows replayed through `build_chokepoints` with one named change each (a day removed from Hormuz, Bering's year-ago week set to 0, PortWatch mute, empty read, no client) — `gen_macro_chokepoints_2026_11_18.py`. The `latest` body equals the production body read by the MCP the same morning (six straits pinned). Rules:
- **Ship COUNTS decompose, TONNAGES do not**: `total = cargo + tanker` (served `decomposition`, 100 % of rows back-side), so the three counts sit side by side; the tonnage is a PortWatch ESTIMATE, labelled « estimé », never summed, and its served `tonnage_note` renders **before** the table. The source's `citation` and the IMF terms link stay visible.
- **`null` is not `0`**: a 7-day sum with a missing day is « — »; a published 0 stays « 0 » (Kerch, 0 cargo). A missing change names its cause from the two SERVED sums (`last_missing`, `year_ago_missing`, `zero_base`), never recomputed.
- Served order (by id), never re-sorted; PortWatch's English names rendered verbatim; data date and served age said (weekly batches). Port route (`/ports/{id}`) not wired: no port list is served to pick one. No gain/loss colour, no judgement word (the check greps them, served texts included).

**The revisions section (R61-2) reads `/macro/us/revisions/{key}`** (back `#382`, ALFRED vintages through FRED, always 200, 422 on a key outside the six), right after GDPNow — twenty-first section, **one series at a time**: six buttons (`REVISION_SERIES`, payrolls by default) passed to `SectionShell` as its new `toolbar` prop, so the picker stays on screen in all five states. Pure logic in `utils/macroRevisions.js`, labels in `macro/revisionsLabels.js`, rendering in `RevisionsSection.jsx`, hook `useMacroRevisions.js` (6 h, the back's cache; the key carries the series), verified by `npm run check:macro-revisions` (83 assertions). Fixture: `macro_revisions_2026_11_18.json` comes out of the **real route** with the **real** `FredClient`, only its HTTP transport replaying the back's **real** R61-0 freeze (no FRED key on the workstation), today pinned to the freeze date; the four absences (no key, FRED 500, truncated, empty) and the 422 by the same route — `gen_macro_revisions_2026_11_18.py`. The payrolls body equals the production body read by the MCP the same morning (stats, window, vintage and four observations pinned). Rules:
- **The served `note` comes BEFORE any number**, verbatim: a revision is the gap between two figures the agency itself published — not the « true » figure, not a forecast. Its « ni une prévision de révision » is the one measured exception to the forbidden-word grep, pinned in place.
- **The revision's unit follows `unit`, not the series name**: payrolls are thousands on both sides; a percentage (GDP annualised, unemployment, a CPI/sales/production monthly change) is revised in **points** (« +0,700 pt »), three decimals because IP's −0,007054 pt would read « −0,01 ». An unknown unit gives bare numbers. GDP is quarterly (« T2 2026 »), read from the served key.
- Nothing recomputed (no `latest - first`), served order newest first, never re-sorted (the chart only reads it backwards for the time axis); one neutral bar hue, no colour by sign. A revision of 0 renders « 0,000 pt », a measured fact; `sign_flips: null` (unemployment, always positive) gets its sentence, never « 0 ». 2020 is shown in its own column, as served.

**`TickerHeader` has two width regimes**, and the gutters are why. `grid-cols-12 gap-6` unconditionally overflowed the page by **81 px at 400 px**, on every tab: eleven gutters at 30 px reserve **330 px** before any column gets a pixel, against a 255 px content box, so the twelve `minmax(0, 1fr)` tracks collapsed to **0 px** each. `minmax(0, 1fr)` guards against columns that are too *wide*; it cannot compress a fixed gutter. Twelve columns therefore apply from `lg` up (identical geometry to before), two columns below, and the height is `min-h` below `lg` since stacked zones do not fit in 120 px. **Re-measure `scrollWidth <= innerWidth` at 400/640/1024/1280 when touching this grid.**

**lightweight-charts** requires splitting chart creation and data injection into two separate `useEffect`s — creating and populating in one effect breaks on first load (fixed in `0eda8ac`). Preserve that split in `PricesChart.jsx` / `PriceChart.jsx`.

### Actualités générales du marché (`/news`) — a feed that is NOT an edition of the day

Backed by back PR #148 (`GET /api/v1/markets/news`, Finnhub `/news?category=general`;
decision in `docs/market-news.md`, measurements in `docs/phase0/market-news.md`,
both dated 2026-10-04). The terminal had **no general market feed** — every news
view started from a symbol. Pure logic in `utils/marketNews.js`, label table in
`components/news/marketNewsLabels.js`, page in `pages/NewsPage.jsx`, verified by
`npm run check:news` (183 assertions).

**The fixture is the back route's own output.**
`scripts/fixtures/market_news_2026_10_04.json` carries five payloads, each
produced by running `/api/v1/markets/news` on the `feat/market-news` branch
against the real Finnhub API: the 100-article feed (real key, real network),
plus the four refusals. `unavailable` is a **genuine** DNS failure (the real
client pointed at a nonexistent host → `getaddrinfo failed`); `rate_limited` is
the real client's `RateLimitError`, on a quota actually hit during the session.
Only `empty`'s *trigger* is forced — Finnhub never returned `[]` — but its
payload still comes out of the real route.

- **The feed mixes nearly four days of articles, and the page says so.**
  Measured: 100 articles spanning **92,6 hours**, of which **3** are less than
  24 hours old, with a **23,1-hour** hole in the middle. So: **no "today"
  filter** (it would serve 3 articles out of 100), a **window banner** naming
  the two real bounds and the span read from `window`, and **every card carries
  its absolute date as well as its relative age** — « il y a 3 heures » alone
  reads as a live wire, « 01/10/2026 14:02 » tells the truth about a
  three-day-old article. The page is never titled "actualités du jour": on that
  reading the title would have been false on 97 of 100 cards.
- **`formatSpanHours` switches to DAYS above 48 h.** « 92,6 heures » needs a
  mental division to land on "almost four days", which is precisely the fact the
  page exists to make obvious.
- **No figure is written into the front.** Every number on screen comes from the
  payload at runtime. The project rule is that a served figure must have its
  measurement committed; the cheapest way to hold it on a front is to write none.
- **A refusal is NEVER an empty list, and the four reasons stay apart.** The back
  never serves `data: []` — it serves a lot, or `data: null` with one of four
  named `unavailable_reason`s. `readMarketNews` returns one of three states
  (`ok` / `refused` / `malformed`) and **never infers emptiness from
  `articles.length`**. The four labels are distinct and a check pins that none
  collapses to a generic « Données indisponibles » — flattening them here would
  undo the back's work at the last step. `finnhub_rate_limited` says in so many
  words that it is *not* an absence of news.
- **A fifth, unknown reason is handled.** It stays a refusal, files under
  `unknown_reason`, and the served code is displayed verbatim in mono — the back
  can gain a reason before this file translates it. Same reflex as the benchmark
  sub-tab: never test "different from the happy path".
- **A malformed payload is not an empty feed.** No refusal *and* no readable
  block means we do not know what happened, and saying so beats rendering
  « aucune actualité ». An `articles: []` that the back never serves would still
  read as a well-formed success at zero articles — a check pins both branches.
- **The three mandatory fields are re-checked front-side** (`url`, `headline`,
  `published_at`). A front that trusts the back on this renders a card with a
  dead link the day the contract moves.
- **The link is a real `<a href target="_blank" rel="noopener noreferrer">`**, not
  `onClick` + `window.open` — middle-clickable, copyable, screen-reader
  readable. A check counts the `rel`s against the `target`s so one forgotten
  link fails.
- **No verdict.** A news item is a news item, not a signal. No judgement word
  (22 greped by **word boundary** over the four files — in substring form « cher »
  matches « affi-cher-ait »), no `semantic-positive`/`negative`, no literal
  colour, no trend icon, no `TrendBadge`, no sort, no grouping, no generated
  summary. The `summary` shown is the source's, verbatim.
- **No `refetchInterval`.** A news page invites one, but on a 60-calls-per-minute
  ceiling a tab left open would burn the quota for a feed that publishes roughly
  hourly. `staleTime` is 15 min, matching the back's `CACHE_TTL["market_news"]`
  of 900 s — asking faster would re-read the same object. `retry: false`: the
  three retryable refusals arrive as **200**, so React Query never sees them as
  errors in the first place.
- **Narrow-width:** the card goes `flex-col sm:flex-row`, the thumbnail is
  `w-full sm:w-28`, and there is **no `grid-cols-12`** — 330 px of gutters for
  255 px of content already cost this repo a 69 px overflow. Checks grep for the
  grid, for unconditioned large gaps, and for pixel widths over 400.

### Risk contribution, historical stress, MIRR — three blocks whose subject is what a single number hides

Backed by back `/portfolio/risk` **v7** (`risk_contribution`),
`/portfolio/stress/historical` **v1**, and `/portfolio/performance` **v2**
(`money_weighted.mirr`). Pure logic in `utils/riskContribution.js`,
`utils/portfolioStress.js` and `mirrView` in `utils/portfolioPerformance.js`;
label tables in `portfolio/riskContributionLabels.js`,
`portfolio/stressLabels.js` and `MONEY_WEIGHTED_REASONS` of
`risk/labels.js`; verified by `npm run check:risk-contribution` (**219
assertions**), `check:stress-historical` (**251**) and `check:mirr` (**202**).

**The three fixtures' main entries are the production responses byte for
byte**, verified 2026-10-10 against the live routes — identical field by field,
the only difference being `computed_at` on `/performance`. The sixteen other
entries are blocks derived from them, one per named contract path.

- **TWO AXES, each worth 100 % of the SAME risk, never added to each other.**
  `by_ticker` cuts the risk by LINE, `by_quote_ticker` by quotation SYMBOL.
  Only ONE is rendered at a time, behind a selector, and there is **no total
  row**: two columns side by side would be addable at a glance, which is
  exactly the falsehood the block exists to prevent. `AIXA` and `AIXA.DE` are
  the same underlying — two lines of **11,65 %** and **11,64 %** of WEIGHT
  carrying **15,03 %** and **15,01 %** of the risk. A reader sorting by weight
  never sees it, so the lines of one symbol are rendered **contiguous** and a
  banner names the group.
- **THE MEASUREMENT CURRENCY MOVES THE FIGURE, AND ITS RANK.** The displayed
  block is `portfolio_eur` (account currency), as all of `RiskSection` since
  v5. Measured on the two served blocks: the shared group is **30,05 %** in
  euro and **31,79 %** in dollar — and it is the **FIRST** contribution in
  dollar but only the **THIRD** in euro (behind TMDX 31,03 % and TTAN
  30,58 %). So the screen never writes "the first contribution": it would be
  true in one block and false in the other, on one payload. `comparison`
  serves the other block's share beside it so the gap reads instead of being
  guessed. Same split on the smallest eigenvalue — **negative** (−5,38e-20) in
  the base block, **positive** (+1,73e-19) in the account one — which is the
  best possible reason to clamp neither sign.
- **The share bar is drawn only under THREE served conditions**:
  `recomposition.within_tolerance`, no line carrying a `degraded_reason`, and
  no negative share. `flexGrow` always fills its container, so a missing line
  would stretch the survivors to 100 % of an amputated total; and a negative
  `flexGrow` is **ignored by the browser**, hence silent. An Euler
  decomposition is **not** bounded by zero. Outside those conditions the screen
  draws nothing and the table carries the named absences — front #67's guard
  applied to a quantity **verified** bounded rather than assumed so.
- **`conditioning` carries the RANK, not an inverse** (5 of 6 lines, the matrix
  is singular). Measured back-side: `np.linalg.inv` raises on one machine and
  not another facing the same degeneracy. The screen says what the rank
  measures, and `lines` is the count of lines **entered into the matrix**, not
  of portfolio lines.
- **⚠ The back's served `note` carries HARDCODED figures that have gone
  false.** It reads « deux lignes pesant 11,95 % et 11,93 % portent ensemble
  32,89 % », where the same payload serves **11,65 % / 11,64 %** and **31,79 %
  (base) / 30,05 % (account)**. No currency gives 32,89 %. It is a frozen
  earlier reading — the fourth hardcoded sentence of this project to go false,
  and **the first one on the BACK side**. The front renders it verbatim anyway
  (repo rule), and `check:risk-contribution` pins the contradiction so the
  assertions break the day the back refreshes it.
- **Historical stress is a HYPOTHETICAL EXPOSURE, and « performance » is
  banned.** Today's weights applied to a past episode's returns, on a history
  where this portfolio did not exist. Counterfactual by construction. A back
  test forbids the word server-side; `check:stress-historical` measures that in
  the **served** front code (comments stripped, literals kept) the word appears
  **ZERO** times — not "zero except": the real-history route path arrives
  through the payload, never typed in the front.
- **Coverage is impossible to bypass**: 2008 **4 lines / 6, 53,95 %** of the
  weight; 2020 and 2022 **5 / 6, 76,11 %**; `is_complete_portfolio: false`
  everywhere. The full-width bar sits **before** the table, the uncovered part
  **hatched from `currentColor`**, widths from `flexGrow` on the **served**
  weights (front #70's rule) — never a front-computed percentage. **The 4
  covered lines of 2008 carry only 3 DISTINCT UNDERLYINGS**: counting lines, a
  reader believes they hold four bets where they hold three. A second bar puts
  one segment per covered line with the shared symbol's lines **contiguous**,
  so its share of the covered part reads geometrically — a deliberate refusal
  to write « 43,17 % of the covered part », a number that is **not served** and
  that the front does not divide to obtain.
- **Weights are never renormalised** (`weights_renormalized: false`), and the
  display does not renormalise either: they sum to `weight_covered`, never to
  1. **The two labelled impacts always travel together** — on the whole
  portfolio (mechanically UNDERSTATED, and the payload says so in its own
  sentence) and the same brought back to the covered part. Serving one without
  the other would mislead in one direction or the other.
- **⚠ A line return's SIGN changes with the measurement currency.** Measured on
  2022: RIO is **−7,44 % native** but **+8,28 % in euro**. So the two
  commodity lines are **not** in opposite directions in the currency the holder
  bears — both rise (EOG +67,48 %, TMDX +138,81 % in euro against +43,16 % and
  +104,13 % native). The account view is therefore displayed FIRST, the native
  one beside it only when the line does not already quote in the account
  currency, and the screen writes no sentence about "opposite directions".
- **Three reasons are PARAMETERISED BY A DATE**
  (`no_price_history_before_…`, `no_session_on_or_before_…`,
  `no_fx_fixing_on_…`), so they cannot be table keys; `stressReasonLabel`
  recognises the three FORMS first, then the four fixed ones, then returns
  `null`. They do not say the same thing — depth, calendar, FX — and conflating
  them would send someone hunting the fault in the wrong place.
- **A cross-source invariant is now pinned**: `coverageView` reads its counters
  from `coverage` and its bar segments from `lines.filter(covered)`. If the two
  diverged, the bar would show one fewer segment than the counter beside it —
  two served figures contradicting each other on screen with neither being
  wrong. Checked on the three real episodes. The derived `episode_no_session`
  entry **is** internally inconsistent (announces 5 covered for 4 covered
  lines); that is named as a known limitation rather than masked, and that
  entry is only asked for what it exercises — the dated calendar label.
- **The MIRR is not a fifth tile, and that is the decision.** It does not read
  alone: it is worth what its declared reinvestment assumption is worth. A tile
  in the row would have given it the same presentation standing as the TWR and
  the XIRR, i.e. offered it as a fourth comparable score — the reading the back
  refuses in its own note. It gets its own block, with the assumption in the
  same frame as the number: both posed rates with their source and
  `overridden` flag, then €STR's author, series, day count, window mean and
  **age**.
- **THE THREE MEASURES DO NOT RECONCILE AND ARE NOT RANKED.** TWR weights
  TIME, XIRR weights MONEY, MIRR weights money **under an EXPLICIT
  assumption**. Measured: MIRR **13,05 %**, XIRR **32,26 %**, served gap
  **−19,22 pt**. The front subtracts nothing (a grep forbids
  `mirr - xirr`), and `mirrBelowXirr` picks only between two statements of
  DIRECTION — never between two judgements. « sous-performance » and
  « décevant » are in the forbidden list.
- **A POSED RATE HAS NO SIGN — defect found and fixed in this lot.**
  `formatByKind(x, 'fraction')` prefixes a `+`, which is right for a RETURN.
  Applied to the assumption it printed « +2,09 % » while the *same* value,
  served as the €STR window mean and rendered `pct_unsigned`, printed
  « 2,09 % » — **two spellings of one number on one screen**, which read as two
  measurements. Same defect class as the one-cent gap between the sensitivity
  grid and the card framing it. Both posed rates are now unsigned.
- **`ratesAgree` is a TRI-STATE and the screen depends on it**: one sentence
  naming ONE rate when they coincide (they both equal €STR today), TWO lines
  the day they diverge, and `null` — never `false` — when a rate is absent,
  which would print two rows of dashes.
- **No threshold is written in the front.** The short-horizon notice reads
  `mirr_horizon_warning_below_days` (**365**, served) against
  `mirr_window_days` (**220**, served). Every figure on the three screens comes
  from the payload at runtime, and the three checks grep for each of them as a
  literal.
- **⚠ MEASURED, CONTRARY TO THE BRIEF: the space before « % » in this repo is
  an ORDINARY space (U+0020), not a non-breaking one.** `formatPercent` in
  `format.js` writes `` `${sign}${formatNumber(v, decimals)} %` `` and has done
  since long before this lot, so **every** percentage in the app is in that
  case. Posing a non-breaking space here would have created a SECOND
  typographic convention in a repo with a single formatting site, and made this
  block diverge from its neighbours on the same card. The fact is pinned, not
  corrected: if the convention must change, it changes in `format.js` and
  `check:mirr` fails to say so.
- **`fx_unknown` is IDENTICAL in the two reason tables, and only
  `no_valuation` diverges.** `MONEY_WEIGHTED_REASONS` must stay independent of
  `PERFORMANCE_UNAVAILABLE_REASONS` — `no_valuation` means "the value curve is
  empty" at payload level and "the terminal value of a cash-flow calculation is
  unknown" here — but what is wanted is the two tables' **independence**, not
  the difference of all their texts. Both facts are pinned so nobody
  "factorises" the duplicate away.
- **« acheter » is allowed in exactly one measured place** and nowhere else:
  `no_sign_change` describes « un portefeuille qui n'a fait qu'acheter et n'est
  pas encore valorisé ». Same exception shape as `check:screener-global`'s
  « recommande », which is permitted only inside its own negation — and the
  exception itself is checked, so a plain « acheter » anywhere else still
  fails. **« insuffisant » is deliberately NOT in the lists**: it qualifies
  DATA DEPTH (`insufficient_history`), never the portfolio.
- **The three checks carry a control OF the control.** An `é` inside an
  `[eé]` class matches nothing under Git Bash (multibyte) and three scripts of
  this repo once counted 0 in silence. Each judgement-word grep therefore
  carries a positive accented witness, a negative one, and an assertion that
  the list does contain accented words — so a vacuous `[]` cannot be read as a
  pass.
- **Zero network call added for the risk block**: the decomposition lives in
  the same payload as the volatility it cuts, and the card is mounted directly
  under the banner serving that total. Stress gets its own hook (`staleTime`
  1 h): it is the **most expensive route on the page cold** — a `period="max"`
  series per line plus the 24 811-session reference — so it is only called when
  its section is mounted, and an outage cannot take the page down.

### Blocs 13D/G — la comparaison au dépôt précédent (R16-2)

`block_changes` (back #298) est servi **à côté** de `blocks` et se joint par `accession_number` (`utils/blockChanges.js`). Deux colonnes, « Δ actions » et « Δ points », **toujours ensemble** : CVI passe de 70,8 % à 64,1 % à 71 201 875 actions des deux côtés (0 action, −6,7 points). Une absence dit sa phrase (`blockChangesLabels.js`), jamais un zéro ; liste coupée à 20 → « un dépôt précédent plus ancien peut exister ». Clé absente (serveur d'avant #298) = « Comparaison non servie ». Aucun mot de jugement, aucune couleur de gain. `check:block-changes`, fixture sortie du vrai `build_payload` (`gen_ownership_changes_2026_11_16.py`).

### Marchés › Volatilité (R23-2) — des chiffres montrés, jamais jugés

Septième sous-onglet de `MarketsPage`, sur `GET /api/v1/markets/volatility` (back `#624`, `v2`, enveloppe `{source, data}`, toujours 200). Logique pure dans `utils/marketsVolatility.js`, rendu dans `components/markets/volatility/VolatilityTab.jsx`, hook `useMarketsVolatility.js`, `npm run check:markets-volatility` (51 vérifications). Fixture : `markets_volatility_2026_11_27.json`, produite par la **vraie route** et le vrai `CboeClient`, fichiers Cboe lus en direct (`gen_markets_volatility_2026_11_27.py`) ; rendu épinglé par `tests/volatiliteClotures.test.jsx`. Règles :
- **Trois blocs, chacun son `status`, lu avant les valeurs** : une panne de l'un ne retire pas les deux autres. `source: "none"` ou `data: null` = l'écran dit que Cboe ne répond pas, il ne montre pas de zéros.
- **Aucune pente qualifiée, aucun signal** (ni contango, ni backwardation) : un test cherche les mots de jugement dans ce qui atteint l'écran.
- **`settlement_pending` a trois états** : `true` (la séance précédente est servie, l'écran le dit), `false`, `null` (délai inconnu — jamais lu comme « non »).
- **Les sept indices sont des CLÔTURES quotidiennes datées** (D53, F27 : les cotations différées de Cboe refusent en 403) : aucune heure, séance et séance précédente écrites par ligne ; `as_of` n'est jamais la date d'une donnée. Jamais « cotation différée » (un check le cherche).
- **La courbe et les indices n'ont pas forcément la même date** (27/11 contre 25/11 dans le gel) : quand le SKEW s'arrête avant la courbe, les deux dates sont dites. Le fichier SKEW porte l'indice ET son année. L'axe de la courbe est en jours réels jusqu'à l'échéance.

### Marchés › Mouvements du jour (R56-2) — le filtre avant le classement

Huitième sous-onglet de `MarketsPage` (la barre prend `overflow-x-auto` et des boutons `shrink-0`), sur `GET /api/v1/markets/movers?screen=…&limit=25` (back `#114`, revérifié à R56, enveloppe `{source, data}`, toujours 200 sur les quatre écrans). Logique pure dans `utils/marketsMovers.js`, rendu dans `components/markets/movers/MoversTab.jsx`, hook `useMarketsMovers.js` (une requête par écran choisi, 15 min = le cache `yahoo_movers` du back), `npm run check:markets-movers` (65 vérifications). Fixture : `markets_movers_2026_11_17.json`, sortie de la **vraie route** avec le vrai `YahooDiscoveryService` (réseau réel, quatre écrans) ; écran vide et Yahoo muet SIMULÉS, service absent et écran hors liste (422) par la vraie route — `gen_markets_movers_2026_11_17.py`. `most_actives` recoupé au MCP de production le même soir (345, NVDA · SLS · GRAB). Règles :
- **Le filtre servi (`filters`) passe AVANT le tableau**, en phrases, dans l'ordre servi ; une clé inconnue s'affiche telle quelle. **Un plancher absent se dit** : mesuré, `most_actives` n'a pas de plancher de cours (GRAB 3,18 $, NIO 2,81 $), `most_shorted_stocks` pas de plancher de capitalisation (DKI en tête à 69 518 $). Ce dernier écran ne sert aucune part vendue à découvert par ligne : l'écran le dit et renvoie aux positions déclarées de la fiche (Smart Money).
- Ordre de Yahoo, jamais retrié ; « N affichées sur `matches_total` qui passent le filtre », un total absent dit non servi. Capitalisation en dollars par le nom du champ (`market_cap_usd`), cours dans la devise servie par ligne ; rien de calculé.
- Écran vide (`quotes: []`, état `empty`) ≠ Yahoo muet ou service absent (`data: null`, état `none`, raison traduite, code inconnu gardé). Disclaimer servi rendu tel quel.
- Aucune couleur de gain ou de perte, aucun mot de jugement (le check les cherche, sauf « top », contenu dans la classe `align-top`).
- **F2-b (2026-11-21, lot 2 du labo, tâche 2) — l'écran vit dans l'ADRESSE** : `/marches/mouvements?classement=day_losers` (`SCREEN_PARAM`, `screenFromParam`). Paramètre absent ou inconnu → `day_gainers`, sans phrase, et jamais un écran hors des quatre envoyé au back (422). Un clic écrit l'adresse en `replace`. Le symbole ouvre la fiche (`SymbolLink`, `/actions/<SYM>/synthese`).
- **Marchés › Aperçu (F2-b), premier sous-onglet** — `/marches` et l'ancienne `/markets` y mènent : les indices (`IndicesTab`, même requête que le sous-onglet Indices), puis `MoversStrip` sous `LazySection id="apercu-mouvements"`, hausses et baisses, **cinq lignes chacune**. La bande lit la **MÊME clé** que l'onglet (25 lignes) et garde les cinq premières dans l'ordre servi (`stripView` : couper, jamais trier ; le compte dit « 5 lignes affichées sur 37 qui passent le filtre ») : ouvrir l'onglet ensuite ne relit rien. **Le filtre servi tient sur une ligne au-dessus de chaque liste** — sans lui « plus fortes hausses » se lit « du marché entier ». Deux requêtes, une par colonne : une panne de l'une ne retire pas l'autre. `check:markets-movers` passe de 65 à 97 vérifications ; `tests/mouvementsAdresse.test.jsx` épingle l'écran lu dans l'adresse et la bande.

### Marchés › Séances (F13) — un calendrier constaté, jamais une observation

Neuvième sous-onglet de `MarketsPage`, sur `GET /api/v1/markets/sessions` (back `#399`, enveloppe `{source: "computed", data}`, toujours 200 sans `at`, calcul local sans réseau). Logique pure dans `utils/marketsSessions.js`, libellés dans `components/markets/sessions/sessionsLabels.js`, rendu dans `SessionsTab.jsx`, hook `useMarketsSessions.js` (relu chaque minute : la route ne coûte aucun appel sortant et l'état change à la minute), `npm run check:markets-sessions` (67 vérifications, F22). Fixture : `markets_sessions_2026_11_21.json`, sortie de la **vraie route** (neuf places depuis back `#430`, `#432`, `#433`, `#440`) avec la vraie `exchange_calendars` du back à sept instants `at` fixés (Thanksgiving, pause de Tokyo, pause de Hong Kong, séance courte, places ouvertes, week-end, au-delà du calendrier) — `gen_markets_sessions_2026_11_21.py` ; Thanksgiving identique, pour les cinq places de F13, au corps de production lu au MCP le 2026-11-20, valeurs épinglées. Règles :
- **Chaque heure est TRANCHÉE dans l'ISO servi**, à l'heure de la place (`local`) puis en UTC (`utc`), avec le décalage que l'ISO porte : aucun `new Date`, `toLocale*` ni `Intl.DateTimeFormat` (le check les cherche). L'heure locale est celle de la réponse, jamais avancée par le front.
- **Trois états et quatre causes**, libellés par table ; la pause de Tokyo est un état à part et sa sortie se dit « Reprise » (même jour). Code inconnu : affiché tel quel, aucune phrase inventée. Au-delà du calendrier (`outside_calendar_bounds`) : aucun état, aucun prochain changement, la phrase et la dernière séance connue.
- **Neuf places ont un état** (Francfort, Sydney, Hong Kong et Paris s'ajoutent aux cinq de F13) ; **`not_served` ne garde que Séoul**, qui n'a QUE sa cause, `reason_text` rendu tel quel : jamais une heure ni un état. `unscheduled_closures` et `scope` servis rendus tels quels, avant le tableau.
- **Deux mentions servies, rendues mot pour mot sous l'heure qu'elles concernent** (colonne « Séance ») : `opening_note` (Sydney : ouverture tirée au sort entre 09:59:45 et 10:00:00, l'heure servie 10:00:00 est la fin de la fenêtre) et `closing_note` (Paris : clôture des 24 et 31 décembre non recoupée, 14:05 vient du calendrier). `null` ailleurs, une chaîne vide ou non textuelle vaut `null`. Le front ne corrige aucune heure et ne code aucune de ces heures en dur (le check le cherche). La pause de Hong Kong (12:00 → 13:00) est le même état `break` que celle de Tokyo.
- Aucune couleur d'état ni de gain, aucun mot de jugement.

### Marchés › Secteurs — carte des performances (F14) — une teinte, jamais un classement

Bloc en tête du sous-onglet Secteurs, au-dessus de `SectorsPane`, sur `GET /api/v1/markets/sector-performance` (back `#401`, enveloppe `{source, data}`, toujours 200). **Une requête pour les quatre périodes** (séance, semaine, mois, un an) : changer de période ne relit rien. Logique pure dans `utils/marketsSectorPerformance.js`, libellés dans `components/markets/sectorPerformance/sectorPerformanceLabels.js`, rendu dans `SectorPerformanceMap.jsx`, hook `useMarketsSectorPerformance.js` (15 min), paire divergente `DIVERGING` / `divergingFill` dans `markets/colors.js`, `npm run check:markets-sector-performance` (50 vérifications). Fixture : `markets_sector_performance_2026_11_20.json`, sortie de la **vraie route** avec les vrais `YFinanceService` et `YahooDiscoveryService` (réseau réel) ; secteurs muets, fonds muet, dernières séances différentes, série courte et aucune série DÉRIVÉS d'une modification chacun — `gen_markets_sector_performance_2026_11_20.py`. `markets_sector_performance_prod_2026_11_20.json` : le corps de production lu au MCP, ses 44 valeurs et dates épinglées égales au cas réel. Règles :
- **La teinte est le seul calcul du front** : |valeur| rapportée au plus grand |écart| de la période parmi les cases servies, bleu au-dessus de zéro, rouge en dessous, gris neutre au milieu (paire divergente du skill dataviz, jamais le vert/rouge de `heatmapColors`). L'échelle est écrite sous la légende, et l'écran dit que deux périodes ne se comparent pas à la teinte. Chaque case porte son chiffre signé : la couleur n'est jamais seule.
- **Ordre servi** (alphabétique des fonds), jamais retrié par la valeur ; aucun mot de classement (le check les cherche, textes servis compris).
- **Chaque case dit sa séance de référence** (`ref_date`) ; la date commune `D` est en tête, et une case ne redit la sienne que si elle diffère (`d_differs_between_etfs`). Un horizon sans valeur dit sa raison servie, avec borne et jours manquants (`window_starts_after_bound`), jamais un zéro ; un zéro mesuré reste gris et chiffré.
- **Le poids Yahoo n'est pas le poids GICS** : `weight_label` et l'avertissement servis sont rendus tels quels. **Mesuré le 2026-11-20 : en production, sept secteurs Yahoo sur onze ne répondent pas** (lus en même temps, Yahoo en refuse une partie en 401 ; lus un par un, les onze répondent), donc aucun poids n'est servi : l'écran le dit en une phrase, les performances restent.

### Fiche synthèse (Vue d'ensemble, R31-2)

Bloc pleine largeur juste sous les KPI, sur `GET /ticker/{s}/tear-sheet` (back `#331`, `shape_version` 1, enveloppe `{source: "composition", data}`) : 26 chiffres en six rubriques, que le back RELIT dans huit routes sans recalcul. Logique pure dans `utils/tearSheet.js`, libellés dans `components/overview/tearSheetLabels.js`, rendu dans `TearSheetCard.jsx`, hook `useTickerTearSheet.js` (5 min, `retry: 0` : 7,5 s au pire à froid côté back), `npm run check:tear-sheet` (84 vérifications). **Depuis back `#593` (`shape_version` 2, F24)** un refus nommé arrive comme raison du concept (`out_of_coverage`), hors de `tools_unavailable` : phrase générique, sauf la volatilité qui dit l'historique trop court (`CONCEPT_REASONS`), motif servi à la suite ; fixture `tear_sheet_2026_11_27.json` (`gen_tear_sheet_2026_11_27.py`). Fixture : `tear_sheet_2026_11_17.json`, sortie de la **vraie route** avec l'application entière montée dans le processus et le vrai `YFinanceService` (AIXA.DE, NVO, RIO.L, TTAN, EOG, un symbole inconnu) — `gen_tear_sheet_2026_11_17.py` ; le poste n'a ni FMP ni SEC, donc `/quality` d'un émetteur US y est muet (EOG), cas réel et non simulé. Règles :
- **Le formateur suit `unit`, jamais le nom du champ** : `insiders_pct` est une fraction (0,01598 → 1,60 %), `institutions_pct` un pourcentage (62,259 → 62,26 %, et 106,60 % sur TTAN, jamais borné), `roic` une fraction, `dividend_yield` et `max_drawdown` des pourcentages. Sans `unit`, un nombre nu.
- **`volatility` est libellée GARCH(1,1) à un jour, annualisée** — jamais « volatilité 1 an » (un check le cherche) ; une autre `nature` servie s'affiche telle quelle.
- **Deux devises** : cours, plus haut/bas et objectif dans la devise de cotation de la fiche (`identity.currency`) ; la capitalisation par `aggregateSymbol` (sans unité sur GBp) ; les chiffres de qualité disent leur exercice et la devise des COMPTES (RIO.L : GBp contre USD).
- **F67 (back `#869`, `shape_version` 3)** : un EV/EBITDA retenu sur un EBITDA nul ou négatif a sa phrase propre (`CONCEPT_REASONS.ev_ebitda`), sinon la fiche reprenait celle de la dette ; dette nette / EBITDA garde la sienne. Fixture `tear_sheet_2026_12_05.json` (`gen_tear_sheet_2026_12_05.py`, TTAN, vraie route).
- **F68 (back `#872`, `shape_version` 4)** : un P/E vide d'une société en perte (`non_positive_earnings`) a sa phrase (`CONCEPT_REASONS.pe_trailing`), sinon le code s'affichait ; une autre raison garde la sienne. Fixture `tear_sheet_pe_2026_12_05.json` (`gen_tear_sheet_pe_2026_12_05.py`, TTAN, vraie route).
- **F71 (back `#876`, `shape_version` 5)** : `insiders_pct` est lu dans `ticker_holders`, en pourcentage (EOG 0,285 → « 0,29 % »), libellé « Détenu par les initiés » ; `nature: insiders_incl_large_holders` écrit sous le chiffre que les gros actionnaires y entrent (OXY 26,81 %), une nature inconnue s'écrit telle que servie, une valeur absente a sa phrase (`CONCEPT_REASONS.insiders_pct`) et aucune note. Fixture `tear_sheet_inities_2026_12_05.json` (`gen_tear_sheet_inities_2026_12_05.py`, EOG et OXY, vraie route).
- **F70** : une `volatility` vide en `degenerate_fit` (AIXA.DE) a sa phrase (`CONCEPT_REASONS.volatility`), sans symbole grec ; avant, le code s'affichait. Fixture `tear_sheet_volatilite_2026_12_05.json` (`gen_tear_sheet_volatilite_2026_12_05.py`, vraie route).
- **Un `null` montre sa raison servie** (table de la fiche, puis celle de l'onglet Qualité, puis le code tel quel) ; `tool_unavailable` ajoute la phrase servie de l'outil muet (TTAN : 482 séances pour 1 000). Les outils muets sont nommés en tête avec leur statut ; ils ne retirent que leurs chiffres. Le zéro de TTAN (rendement 0,0) reste « 0,00 % ».
- Piotroski « score / critères évalués » (RIO.L 3 / 7), bêta avec son indice et sa fréquence, heure du cours tranchée dans l'ISO. Provenance (outil · source · chemin) au survol. Aucune note globale, aucune couleur de jugement.

### Indicateurs techniques servis (Prix & Graphique, R32-2)

`PricesChart` et `TechnicalStats` LISENT `GET /ticker/{s}/technicals?series=true&sessions=504` (back `#334`, `shape_version` 1) au lieu de calculer SMA, Bollinger, RSI, MACD et ATR sur la fenêtre affichée — mesuré au back (Phase 0 R32-0, 6 titres sur 6) : sur 1M la SMA 50/200 et le MACD manquaient et le RSI d'une même séance bougeait de −4 à +7 points selon le bouton. Une seule requête pour les deux composants (même clé). Logique pure dans `utils/technicals.js`, libellés dans `components/prices/technicalsLabels.js`, hook `useTickerTechnicals.js`, `npm run check:technicals` (58 vérifications). Fixture : `technicals_2026_11_17.json`, sortie de la **vraie route** avec le vrai `YFinanceService` (RIO, TTAN, AIXA.DE, RIO.L, WLTH, un symbole inconnu) — `gen_technicals_2026_11_17.py` ; RIO et TTAN recoupés à la production lue au MCP. Règles :
- **Les séries sont COUPÉES à la fenêtre, jamais recalculées**, et jointes par NOM de colonne. Un `null` n'est pas un point : la SMA 200 de TTAN commence à sa 200ᵉ séance. Sur 5A et MAX, au-delà des 504 séances servies, une phrase dit où les courbes commencent.
- **Base rendement total** (`close_basis: source_adj_close`) : la moyenne mobile est plus basse que sur les bougies (cours de prix) et l'écran le dit. D'où la suppression des lignes « vs MA » (cours de prix contre moyennes de `/quote`, en vert/rouge) : un écart entre deux bases n'est plus écrit.
- **Bollinger : deux bandes servies, pas de médiane** (la SMA 20 n'est pas servie) ; histogramme MACD d'une seule teinte.
- Un `null` porte sa raison servie (`insufficient_history` avec `min_sessions` et le compte servi, `high_low_missing`, code inconnu tel quel) ; la séance en cours exclue (`excluded_partial`) et la dernière séance complète (`as_of`) sont dites. Une panne de la route laisse les bougies et le dit en une phrase. `utils/technicalIndicators.js` ne sert plus qu'à `PerformanceTable`.

### Cotation (Prix & Graphique, R33-2)

Bloc pleine largeur sous le graphique, sur l'enveloppe `listing` de `/profile` (back `#337`) : place, fuseau IANA et première séance de l'historique, lus dans `.info` quelle que soit la source de `data`. **Aucune requête de plus** : `extractProfile` recopie `listingServed`, `listing`, `listingUnavailableReason`, et la carte prend la requête du profil que l'onglet lisait déjà. Logique pure dans `utils/listing.js`, libellés dans `components/prices/listingLabels.js`, rendu dans `ListingCard.jsx`, `npm run check:listing` (65 vérifications). Fixtures : `profile_listing_2026_11_17.json`, sortie de la **vraie route** `get_profile` avec le vrai `YFinanceService` (EOG, BHP.AX, AIXA.DE, 6525.T, SPY, un symbole inconnu) ; la voie FMP de la production rejouée sur le corps FMP d'EOG lu au MCP (`EOGF`, `EOGM`) ; une panne Yahoo simulée et quatre `.info` d'EOG dérivés d'une clé, nommés dans `_provenance` — `gen_profile_listing_2026_11_17.py`. `profile_listing_prod_2026_11_17.json` : le corps d'EOG en production (bloc identique à la vraie route, épinglé ; AIXA.DE aussi identique au MCP le même jour). Règles :
- **La première séance est une date du calendrier de la place** (`first_trade_date_basis`), écrite sans conversion de fuseau (construite et formatée en UTC) : BHP.AX reste au 29 janvier 1988, jamais au 28. Une forme inattendue s'écrit telle que servie.
- **Ce n'est pas `ipoDate`** (FMP), qui n'est jamais lu dans le bloc (un check le cherche) ; la note de bas de bloc le dit.
- **Trois refus du bloc, trois phrases** (`not_served_by_source`, `source_unavailable` seul réessayable, `not_found_by_source`), refus avant erreur ; **trois raisons de date `null`** (`no_exchange_timezone` : le fuseau n'est jamais déduit du symbole ; `unknown_timezone` ; `not_served_by_source`). Une raison ou une base inconnue garde son code. Un serveur d'avant `#337` ne rend rien.

### Consultés aussi par les lecteurs de Yahoo (Valorisation, R37-2)

Bloc à part, monté au défilement juste après « Comparaison aux pairs », sur `GET /ticker/{s}/also-viewed` (back `#345`, API interne de Yahoo non documentée, cache d'une heure). Logique pure dans `utils/alsoViewed.js`, libellés dans `components/valuation/alsoViewedLabels.js`, rendu dans `AlsoViewedBlock.jsx`, hook `useTickerAlsoViewed.js` (1 h), fetcher `fetchTickerAlsoViewed`, `npm run check:also-viewed` (65 vérifications). Fixtures : `also_viewed_2026_11_17.json` sort de la **vraie route** avec le vrai `YahooDiscoveryService` (réseau réel), la table `universe` en SQLite mémoire recopiée des corps de production ; une ligne retirée, une liste vide et une panne nommées dans `_provenance` — `gen_also_viewed_2026_11_17.py`. `also_viewed_prod_2026_11_17.json` : cinq corps de production lus au MCP, identiques à la vraie route (heure de lecture exceptée, épinglé). Règles :
- **Ce n'est pas une liste de pairs** (mesuré au back : XOM → JNJ, WMT, PG ; NVO → LLY, UNH, ASML, SMCI, HIMS) : le sous-titre le dit, le mot « pairs » n'apparaît que dans cette négation, aucun mot de concurrence ou de ressemblance (un check les cherche, textes servis compris), et aucune ligne n'entre dans un calcul du bloc des pairs.
- **Le rang est l'ordre servi**, jamais retrié ; le score n'est pas servi et l'écran dit pourquoi.
- **Hors de notre base (`in_universe: false`)** : une cellule « hors de notre base de titres », aucun champ deviné, même si un secteur était servi par erreur. Secteur traduit par `SECTOR_LABELS` ; industrie et pays tels que servis.
- **Trois états à part** : 404 `data_unavailable` = Yahoo ne connaît pas le symbole (une réponse, avant l'erreur) ; liste vide d'un titre connu = `no_recommendation` ; 503 = erreur qui se retente. Heure de lecture tranchée dans l'ISO, en UTC.

### Actualités de la fiche, et le repli par le nom hors US (News & Filings, R46-2)

Vue « Actualités » de l'onglet News & Filings, sur `GET /ticker/{s}/news` (back `#358`, enveloppe `{source, data}` plus `name_search` et `name_search_unavailable_reason` À CÔTÉ de `data`). Logique pure dans `utils/tickerNews.js`, libellés dans `components/news/tickerNewsLabels.js`, rendu dans `NewsFeed.jsx` et `NewsCard.jsx`, hook `useTickerNewsFull.js` (corps brut, 10 min), `npm run check:ticker-news` (71 vérifications). Fixtures : `ticker_news_2026_11_17.json` sort de la **vraie route** avec le vrai `YFinanceService` (recherche Yahoo, réseau réel ; ni Finnhub ni FMP sur le poste, donc EOG y sort en `not_attempted`, cas réel), trois pannes simulées en remplaçant une méthode du service — `gen_ticker_news_2026_11_17.py` ; `ticker_news_prod_2026_11_17.json` : EOG (Finnhub) et AIXA.DE (recherche Yahoo) lus au MCP en production. Règles :
- **Défaut corrigé, mesuré en production** : l'ancien `extractNewsFull` ne lisait que la forme imbriquée de yfinance (`content.clickThroughUrl`) ; les trois chemins servent la forme PLATE (`url`, `site`, `publishedDate`, `text`), le lien sortait nul et TOUS les articles étaient écartés — EOG : 2 servis, 0 affiché, sur tous les titres. Il est retiré ; la forme imbriquée reste lue pour un corps ancien.
- **Le bandeau de la recherche par le nom passe AVANT les articles** : nom envoyé (« aixtron », nom long), lus · rattachés · écartés, et « affichés » quand la limite coupe (RIO.L : 25 rattachés, 20 affichés). Chaque article dit comment il a été rattaché (« étiqueté à la cotation », « nom dans le titre », les deux) — **jamais de quoi il parle** : 13 des 20 articles d'AIXA.DE ne sont qu'étiquetés et le premier est une revue de marché européenne. « porte sur » et « concerne » sont interdits (le check les cherche).
- **`empty_read` se dit « Lecture vide de Yahoo »**, jamais « aucune actualité » (interdit aussi) : la même requête a rendu 0 puis 50 au back. Bouton « Relire » (le back ne cache jamais un vide). Lus mais rien de rattaché est un autre état.
- **Quatre raisons sans source, quatre phrases** (`not_attempted`, `name_unavailable`, `not_found_by_source`, `source_unavailable`, seule réessayable) ; une raison ou un statut inconnu garde son code ; un corps d'avant #358 dit seulement qu'aucune source n'a servi.
- Ordre servi, jamais retrié ; un vrai `<a target="_blank" rel="noopener noreferrer">` ; date absolue tranchée dans l'ISO (« 17/11/2026 13:45 UTC ») à côté de l'âge relatif ; un article sans titre ou sans lien est écarté ET compté.

### Amplitude par heure de séance (Risque, R48-2)

Carte montée au défilement (`LazySection id="risk-intraday-volatility"`) entre le cône de volatilité et la volatilité implicite, sur `GET /ticker/{s}/intraday-volatility` (back `#361`, `shape_version` v1, enveloppe `{source, data}`). Logique pure dans `utils/intradayVolatility.js`, libellés dans `components/risk/intradayVolatilityLabels.js`, rendu dans `IntradayVolatilityCard.jsx`, hook `useTickerIntradayVolatility.js` (1 h), `npm run check:intraday-volatility` (65 vérifications). Fixture : `intraday_volatility_2026_11_17.json`, sortie de la **vraie route** avec le vrai `YFinanceService` (EOG, RIO.L, AIXA.DE, 6525.T, un symbole inconnu) ; la panne 503 et la série vide (404 `out_of_coverage`) sont SIMULÉES en remplaçant `get_history`, nommées dans `_provenance` — `gen_intraday_volatility_2026_11_17.py`. Pas de recoupement avec la production : l'outil MCP `ticker_intraday_volatility` n'était pas encore exposé au client le 2026-11-17. Règles :
- **Une amplitude, jamais un sens** : moyenne de |r| en % par barre, aucun signe ; aucune heure n'est désignée (un check cherche les mots de jugement, textes servis compris).
- **Heure de la place telle que servie** (« 09:30 »), jamais convertie ; ordre servi, aucun tri ni somme ; aucune jauge ni borne (une amplitude n'est pas bornée).
- **Nommés, jamais cachés** : dernière case (non renormalisée, phrase servie), saut entre séances à part (« — » s'il est absent, jamais 0), barre en cours et première séance coupée par la fenêtre écartées et comptées, case retirée avec son compte.
- Refus `out_of_coverage` = une réponse, avant l'erreur ; titre inconnu (404 nu) et 503 restent des erreurs qui se retentent ; forme ou statistique inconnue = code gardé, rien affiché.

### Marchés › IPO & splits — splits à venir (R57-2)

Bloc sous le calendrier des IPO (même sous-onglet, renommé « IPO & splits » ; **deux requêtes, deux sources** : une panne de Finnhub ne retire pas Yahoo), sur `GET /api/v1/markets/splits-calendar?days=7..31` (back `#369`, enveloppe `{source, data}`, toujours 200, 422 hors bornes). Logique pure dans `utils/marketsSplits.js`, rendu dans `components/markets/ipo/SplitsCalendarBlock.jsx`, hook `useMarketsSplits.js` (1 h), `npm run check:markets-splits` (58 vérifications). Fixture : `splits_calendar_2026_11_17.json`, sortie de la **vraie route** avec le vrai `YahooSplitsClient` (réseau réel : 266 lignes, 81 divisions, 174 regroupements, 11 rapports nuls, 37 places, comme le gel de R57-0) ; lecture incomplète, Yahoo muet et forme changée SIMULÉS dans le client, service absent et `days=6` par la vraie route — `gen_splits_calendar_2026_11_17.py`. Pas de recoupement avec la production : l'outil MCP `markets_splits_calendar` n'était pas encore exposé au client le 2026-11-17. Règles :
- **Source non officielle et réserve du témoin AVANT le tableau**, phrases servies rendues telles quelles (`source_note`, `witness_caveat`, `date_meaning` : la date est « Payable On » de Yahoo à New York, pas l'annonce).
- **Le sens est servi, jamais déduit** (« Division » / « Regroupement ») ; les quantités avant → après sont celles servies, rien n'est calculé.
- **Un rapport `null` porte sa raison** (0 ; 1 pour 1 ; non numérique), jamais un zéro ni un « 1 pour 1 » affiché comme split. La place est le suffixe de cotation servi, non traduit.
- **Une liste vide dans un 200 est `failed`, jamais « aucun split »** (le back sert `yahoo_empty_response`) ; `complete: false` et les doublons écartés sont dits ; une déclaration de Yahoo absente n'est pas 0. Ordre servi, aucun tri, aucune couleur de gain.

### Screener › Industrie Fama-French (48) (R62-2)

Un bloc de plus dans « Filtres de découverte », après le classement SIC, et une colonne « Industrie FF48 » à bascule (forcée quand le filtre est actif), sur `ff48` / `ff48_number` de chaque ligne de `/screener` et `ff48_industries` / `ff48_source` de `/screener/options` (back `#387`). **Aucune requête de plus** : la liste vient de `/options`, déjà chargé. Logique pure dans `utils/famaFrench.js`, phrases dans `components/screener/famaFrenchLabels.js`, rendu dans `FamaFrenchFilter.jsx` et `Ff48Cell` de `ScreenerTable.jsx`, `npm run check:screener-ff48` (43 vérifications). Fixture : `screener_ff48_2026_11_18.json`, sortie des **vraies routes** sur une base SQLite en mémoire dont les lignes sont RECOPIÉES des corps de production lus au MCP (`screener_ff48_prod_2026_11_18.json`) ; PESI sans SIC est DÉRIVÉ et nommé ; l'ordre « C » de Postgres est enregistré sous ce nom dans SQLite (ordre binaire) — `gen_screener_ff48_2026_11_18.py`. Règles :
- **Le menu n'offre que les industries servies**, dans l'ordre servi, la valeur envoyée est le **code** de la source (« Oil ») ; le fourre-tout « Other » n'est jamais servi, donc jamais proposé (la route le refuse en 422). Libellés **en anglais, tels que publiés** : aucune traduction mesurée, aucune table recopiée dans le front (le check la cherche).
- **L'effectif entre parenthèses compte toute la base**, avant le périmètre par défaut : « Petroleum and Natural Gas (138) » pour 99 résultats en production, et l'écran le dit.
- **La cellule lit le libellé par le CODE de la ligne, jamais par le secteur** : AM est « Energy » au GICS et « Utilities » chez Fama-French. Trois absences, trois phrases au survol : pas de SIC, SIC hors des industries nommées (fourre-tout compris), champ non servi (serveur d'avant `#387`). Un code absent de la liste garde son code brut.
- **La source servie est citée** sous le menu (nom, lien `https` en `noopener`, copyright, date de lecture) ; bloc absent → rien écrit à sa place. Aucun mot de jugement, aucun chiffre en dur.

### Actualités › Réunions du FOMC (R63-2)

Section en tête de la page `/news`, avant le fil d'articles et indépendante de lui (sa panne ne retire pas les articles), sur `GET /macro/fomc/meetings` et `GET /macro/fomc/meetings/{date}` (back `#391`, site du Board, sans clé, enveloppe `{source, data}`, toujours 200 sauf le 404 `data_unavailable` d'une date sans réunion, rendu en valeur `{notFound, detail}` par `fetchFomcDocuments`). **Une requête au chargement** (la liste) ; le texte d'une réunion ne se lit qu'au clic sur « Lire les textes ». Logique pure dans `utils/fomcDocuments.js`, libellés dans `components/news/fomcLabels.js`, rendu dans `FomcSection.jsx`, hooks `useFomc.js` (15 min, le cache du flux côté back), `npm run check:fomc` (101 vérifications). Fixture : `fomc_documents_2026_11_18.json`, sortie des **vraies routes** avec le vrai `FomcClient` (réseau réel) ; communiqué repris du flux, communiqué du flux sans réunion, flux muet, texte sans bloc d'article et page muette SIMULÉS en rejouant la page et le flux lus, une modification chacune — `gen_fomc_documents_2026_11_18.py`. Liste et 2026-09-16 identiques à la production lue au MCP le même matin (57 réunions, 1 055 et 35 961 caractères, épinglés). Règles :
- **Ordre de la Fed, la plus récente d'abord**, partagé en « à venir » et « tenues » sur `held` servi, jamais retrié ; mois et jours tels que la page les écrit (« August 22 (notation vote) »).
- **Deux horloges dites** : page du calendrier (cache 3 h) et flux (15 min) ; un communiqué repris du flux est marqué, un communiqué du flux sans réunion est montré à part, jamais rangé de force ; flux muet → la liste reste, la raison est dite.
- **Textes de la Fed en anglais, tels que servis**, en-tête compris (`lang="en"`), jamais coupés ni résumés, avec leur lien vers la Fed ; aucun cadre intégré. Un document sans texte porte sa raison servie (six phrases), un code inconnu reste affiché. Le Board est cité avec ses conditions.
- Aucune lecture du ton : pas de mot de jugement (le check les cherche, phrases françaises servies comprises), pas de couleur de gain ou de perte. **Limite servie, nommée** : le vote par écrit du 2025-08-22 sort `minutes_not_released_yet` ; la phrase dit seulement qu'aucun lien n'est sur la page à ce jour.

### Outils › Simulateur d'objectif (R64-2)

Nouvelle page `/outils` (branche « Outils » de l'arborescence, entrée `Calculator` de `NAV_ITEMS`, ajoutée à `PAGES` du smoke), un seul bloc, sur `GET /api/v1/goal/simulate` (back `#394`, enveloppe `{source: "computed", data}`, calcul pur sans source, 422 sur une saisie hors borne). Logique pure dans `utils/goalSimulator.js`, libellés dans `components/tools/goalLabels.js`, rendu dans `GoalSimulatorSection.jsx`, page `pages/ToolsPage.jsx`, hook `useGoalSimulation.js` (`staleTime` infini : mêmes paramètres, même réponse), fetcher `fetchGoalSimulation`, `npm run check:goal-simulator` (69 vérifications). Fixture : `goal_simulator_2026_11_18.json`, sortie de la **vraie route** montée dans FastAPI et appelée par `TestClient` (validation de FastAPI comprise), douze jeux de paramètres nommés — `gen_goal_simulator_2026_11_18.py`. `fv_daoudi` (327,92 €, 150 €/mois, 240 mois, 7 %) est identique au corps de production lu au MCP le même jour (77 399,40 € ; témoin 79 463,38 €). Règles :
- **Le front ne calcule aucun montant** : valeur future, versement, durée, témoin et écart sont SERVIS (le check cherche puissances, logarithmes et soustractions de champs). Seule la saisie est traduite : virgule française, années + mois en mois entiers (année décimale refusée, jamais arrondie), champ vide = paramètre absent, seuls les champs exigés par la grandeur cherchée partent.
- **Aucun taux par défaut** : le champ est vide et le formulaire refuse l'envoi sans lui. Les BORNES (taux, durée) ne sont pas recopiées : le 422 est une valeur (`{refused, detail}`) sous ses deux formes, chaîne du module rendue telle quelle, liste de FastAPI lue champ par champ (libellé traduit, motif servi).
- **Taux effectif d'abord, témoin `taux/12` à côté, écart signé tel que servi** ; les phrases de convention, `not_included` et `hypothesis` sont servies et rendues telles quelles. Une durée `null` porte sa raison (trois phrases, code inconnu gardé), jamais 0 ; un versement négatif garde son signe, phrase seulement si `start_alone_reaches_target === true`.
- Aucun mot de jugement ni de prévision, aucune couleur de gain ou de perte.

### Outils › Fourchette d'un plan de versements (F18)

Deuxième bloc de `/outils`, sous le simulateur, sur `GET /api/v1/portfolio/dca/projection` (back `#427`, R50-2, corps PLAT, `shape_version` 1). **Une requête, au clic seulement** (le calcul coûte 0,4 s à 36 mois, 1,1 s à 120 côté back). Logique pure dans `utils/dcaProjection.js` (la saisie réutilise `parseInput`, `durationMonths` et `refusalLines` du simulateur), libellés dans `components/tools/dcaProjectionLabels.js`, rendu dans `DcaProjectionSection.jsx`, hook `useDcaProjection.js` (1 h, `retry: 0`), fetcher `fetchDcaProjection`, `npm run check:dca-projection` (75 vérifications). Fixture : `dca_projection_2026_11_20.json`, sortie de la **vraie route** avec les vrais `RiskService`, `YFinanceService` et `EcbClient` (réseau réel) sur une base SQLite d'EXEMPLE à six titres publics, une ligne seule (`insufficient_positions`), un portefeuille vide (404) et trois refus 422 — `gen_dca_projection_2026_11_20.py`. `dca_projection_prod_2026_11_20.json` : le corps de production lu au MCP (7 %, 500 €, 36 mois), épinglé. Règles :
- **L'hypothèse et la composition servies passent AVANT les chiffres** : le rendement est saisi, seul l'aléa vient de l'historique ; c'est la volatilité de la composition du jour. Aucun taux ni versement par défaut ; les bornes (taux, 1 à 120 mois, versement ≥ 0) restent au serveur, son 422 est une valeur sous ses deux formes.
- **La fourchette servie est le rejeu** (p10, médiane, p90, moyenne, part des chemins sous le versé), avec le versé et le chiffre sans aléa du simulateur à côté. **Mesuré en production** : la médiane (19 375 €) est SOUS le chiffre sans aléa (20 291 €), et à taux nul sur 10 ans 54,77 % des chemins finissent sous le versé (cas d'exemple) — l'écran le montre, ne l'explique pas.
- **Le témoin normal et la sensibilité aux σ glissantes viennent après**, avec leurs écarts SERVIS (le témoin rapporté au rejeu, les deux extrêmes rapportés au témoin) et les deux fenêtres datées. Rien n'est soustrait ni divisé ici ; le seul calcul est la position des cinq repères sur la bande (coordonnée, jamais un chiffre écrit).
- **Fourchette absente ≠ panne** : `replay: null` dit sa raison (quatre phrases, code inconnu gardé, jamais un tiret nu) et garde le versé et le chiffre sans aléa ; portefeuille vide = 404 `out_of_coverage` rendu en valeur ; 503 = erreur qui se retente. Aucun mot de jugement, aucune couleur de gain ou de perte.

### Profil de volume (Prix & Graphique, F15)

Barres horizontales posées sur le tracé des bougies, à droite, alignées sur l'échelle de prix de la série principale (`priceToCoordinate`, recalculé au défilement, au zoom et au redimensionnement), bouton « Profil vol. » des overlays, actif par défaut. **Aucune requête de plus** : `useTickerOHLCVEnvelope` lit la MÊME clé que `useTickerOHLCV`, sans `select`, pour garder `partial_candles` et `adjustment_rule`. Logique pure dans `utils/volumeProfile.js`, libellés dans `components/prices/volumeProfileLabels.js`, `npm run check:volume-profile` (58 vérifications). Fixture : `volume_profile_2026_11_18.json`, sortie de la **vraie route** `/ohlcv?period=2y` (branche `1day`) avec le vrai `YFinanceService` (EOG, AIXA.DE, RIO.L, un symbole inconnu) — `gen_volume_profile_2026_11_18.py` ; EOG au 17/11 et AIXA.DE au 23/06 recoupés au MCP de production, épinglés. Règles :
- **C'est une ESTIMATION calculée ici, et la méthode passe avant tout chiffre** : aucune route ne sert de profil, la source ne sert pas les échanges prix par prix ; le volume d'une séance est étalé à parts égales entre son plus bas et son plus haut, 24 tranches de la fenêtre choisie (le zoom ne recalcule pas). Le check vérifie que le volume réparti égale celui des séances.
- **Prix ajustés des dividendes** (`source_adj_close`, servi) : le volume d'une séance ancienne tombe au prix ajusté, et l'écran le dit ; bloc absent ou code inconnu → phrase propre, code gardé.
- **Séance en cours écartée** (`partial_candles.last`), volume absent écarté et compté, **volume 0 sur une séance qui a coté nommé avec sa date** — mesuré sur AIXA.DE le 23/06/2026 (55,42 → 57,86, volume 0, identique en production) : compté pour zéro, jamais réécrit.
- Une seule teinte neutre, la tranche au plus fort volume seulement plus opaque et dite comme une coordonnée ; aucun mot de niveau ou de zone (le check les cherche), aucune couleur de gain ou de perte.

### Portefeuille › DCA (F2-c) — un constat, jamais un conseil

Lot 2 du labo, tâches 3 et 4. Le sous-onglet monte trois blocs, trois requêtes indépendantes (une panne de l'une ne retire pas les autres ; la garde de `/summary` n'enveloppe plus que les dividendes perçus) : `DcaSection` sur `GET /portfolio/dca` et `PUT /portfolio/dca/target`, les dividendes perçus (`/summary`, inchangés), puis `DividendsCalendarCard` sur `GET /portfolio/dividends/calendar` sous `LazySection id="dca-dividendes-a-venir"`. Logique pure dans `utils/portfolioDca.js` et `utils/dividendsCalendar.js`, libellés dans `components/portfolio/dcaLabels.js`, hooks `usePortfolioDca.js` (`staleTime` 0, mutation qui n'invalide que `['portfolio','dca']` exact) et `useDividendsCalendar.js` (1 h), `npm run check:dca` (61 vérifications) et `check:dividends-calendar` (36), `tests/dcaPanel.test.jsx`. Fixture : `portfolio_dca_2026_11_21.json`, sortie des **trois vraies routes** montées dans FastAPI et appelées par HTTP (les 422 sont ceux de pydantic et de FastAPI) sur une base SQLite d'EXEMPLE ; calendrier lu par le vrai `YFinanceService` (réseau réel), `KO` rendu muet par un enveloppeur — `gen_portfolio_dca_2026_11_21.py`. Les corps de production lus au MCP le même soir ont la même forme ; ils ne sont pas figés (vrais versements). Règles :
- **Les statuts sont servis et descriptifs**, libellés neutres sans couleur ; l'écart est le `gap_eur` SERVI, signé (« +50,00 € », « -40,68 € », « 0,00 € » dans l'objectif). Ordre servi (du plus ancien au plus récent), mois tranchés dans la chaîne. Le mois en cours dit qu'il n'est pas fini.
- **`deposited_eur: null` + `fx_unknown` se dit « taux de change inconnu »**, jamais 0 ; juillet à 0,00 € versé est un zéro MESURÉ et s'affiche. Sans objectif (`no_target_set`), statuts et écarts sont `null` partout : une phrase au-dessus du tableau, « — sans objectif » par case. Le détail de chaque mois (date, montant natif, taux, euros servis) reste visible : un mois peut agréger trois taux.
- **La saisie refuse avant d'envoyer ce que le back refuserait, avec SES mots** (`DCA_TARGET_MESSAGES`, au caractère près, comparés aux 422 réels par le check) ; un plafond vide part à `null` (une seule borne : rien ne peut être « au-dessus »), jamais 0. Le 422 du PUT remonte (aucun `catch` dans `putDcaTarget`) et s'affiche dans la page, préfixe `Value error, ` retiré, champ nommé pour « Field required ». Après l'enregistrement, « Objectif enregistré le … » dans la page (`role="status"`), jamais `alert()` ; « UTC » n'est écrit que si l'ISO le porte.
- **Calendrier : des dates, aucun montant**, ordre servi. Un détachement passé dont le paiement est à venir se dit « Paiement à venir » (lu sur `dividend_payment.is_upcoming`, cas construit depuis RIO dans le check : aucune ligne réelle ne le portait le 2026-11-21). `AIXA` et `AIXA.DE` restent deux lignes marquées « une seule date, pas deux dividendes ». `not_served_by_source` et `source_unavailable` : deux phrases. Le compte affiché dit « détachements à venir » (ce que `upcoming_count` compte), la note du back est derrière un `<details>`.

**Retraits et apport net (F32, back `#658`, forme v2).** Deux colonnes « Retiré » et « Apport net », le détail des retraits sous celui des versements, le compte des retraits antérieurs au premier mois. `withdrawn_eur` et `net_eur` sont SERVIS, jamais calculés ; l'écart et la situation ne portent que sur les versements, et la carte le dit. Un montant absent dit sa raison (taux inconnu, « non servi »), jamais 0. Fixture `portfolio_dca_2026_11_28.json` (`gen_portfolio_dca_2026_11_28.py`), lue par `check:dca` et `tests/dcaPanel.test.jsx` ; le calendrier garde celle du 21/11.

**Dividendes versés mais pas saisis (F51, back `#754`).** `components/portfolio/UnrecordedDividends.jsx` sur `GET /portfolio/dividends/unrecorded`, monté deux fois : sous « Dividendes perçus » en Synthèse (détail du P&L) et sous le bloc des perçus en DCA, hors de la garde de `/summary`. `missing` (date de détachement, brut avant retenue, jamais additionné), `awaiting` « pas encore en retard », `unavailable` « Non vérifié » ; « Aucun dividende en retard de saisie » seulement si les trois sont vides. Lecture seule. `utils/unrecordedDividends.js`, `check:dividendes-non-saisis`, `tests/dividendesNonSaisis.test.jsx`, fixture `dividendes_non_saisis_2026_12_01.json`.

### Portefeuille › Fiscalité (F52, back 29-1)

Ninth sub-tab (`/portefeuille/fiscalite`), `components/portfolio/CapitalGainsCard.jsx` on `GET /portfolio/capital-gains`, no `/summary`. One row per sale, lines 512 to 524 of form 2074 in served order. **No total and no tax**: a sum would hide a `null` line. `to_verify` and `unavailable_reason` are translated (`capitalGainsLabels.js`), `realized_pnl_note` is rewritten (it names machine fields); the general `to_verify` notes are served French and rendered verbatim. `utils/capitalGains.js`, `check:plus-values`, `tests/plusValues.test.jsx`, fixture `plus_values_2026_12_01.json`. F53 and F54 add their blocks to this sub-tab.

**Dividendes par pays (F53, back 28-1).** `DividendsByCountryCard.jsx` under the capital gains, on `GET /portfolio/dividends/by-country`: one row per dividend, form 2047 lines 203 to 207, served order, no total, no tax. **Line 205 is titled « Plafond »**, never an acquired credit; lines 206/207 stay « — » with « non saisie » until a withholding is entered, never gross minus net. Amounts keep four decimals. The country's basis is said (ISIN or ADR profile), every reason and `to_verify` code is translated (`dividendsByCountryLabels.js`). `utils/dividendsByCountry.js`, `check:dividendes-pays`, `tests/dividendesPays.test.jsx`, fixture `dividendes_pays_2026_12_01.json` (the `withholding` case comes from the service function: the table has no such column yet).

**Fiche du compte (F54, back 27-1).** `TaxSheetCard.jsx` under the dividends by country, on `GET /portfolio/tax-sheet`: the rules split into established and « à vérifier », each with its published source in plain words (never the file name), then the 2778-DIV dates and the measured French-levy reading. **The dates are conditional** (`conditional_on` said in French): never « due », never « manquée ». `proves_no_french_levy: false` reads « ne prouve rien ». No tax amount. `utils/taxSheet.js`, `taxSheetLabels.js`, `check:fiche-fiscale`, `tests/ficheFiscale.test.jsx`, fixture `fiche_fiscale_2026_12_01.json`.

### Macro › Séries (F2-e) — une série à la fois, rien de recalculé

Lot 2 du labo, tâche 6. Huitième sous-onglet de Macro (`/macro/series`, `PANELS` `{ key: 'series', sections: [], explorer: true }`) : pas une section de la page (aucune ancre, aucune `LazySection`) mais l'explorateur seul, `SeriesExplorer.jsx`, sur `GET /macro/us/series/{key}` (FRED, plus récent d'abord, `value` en chaîne) et `GET /macro/eu/series/{key}` (BCE, SDMX-JSON brut). **Une requête à l'affichage**, une de plus par question. Logique pure dans `utils/macroSeries.js`, hook `useMacroSeries.js` (6 h, aucun nouvel essai sur un 4xx), `npm run check:macro-series` (115 vérifications), `tests/macroSeries.test.jsx`. Fixtures produites par `gen_macro_series_2026_11_22.py` (lancé depuis le back) : `macro_series_keys_2026_11_22.json`, **le registre du back** (75 clés FRED, 7 BCE, libellés, notes, unité et fréquence de fiche), importé par le module — **une clé ajoutée au back exige de régénérer ce fichier** ; `macro_series_2026_11_22.json`, corps des **vraies routes** (BCE par le vrai `EcbClient`, FRED par le vrai `FredClient` dont seul `_get` relit `fredgraph.csv`, refus par HTTP sur le vrai routeur). Point mort 10 ans, chômage pc1 trimestriel, IPC autour d'octobre 2025 et HICP recoupés au MCP le même jour, identiques. `measure-route-coverage.mjs` ignore désormais les imports `.json` (un fichier de données n'appelle aucune route). Règles :
- **La sélection vit dans l'adresse** : `?serie=us:CPI&debut=&fin=&unites=&frequence=&agregation=` ; une valeur hors liste est ignorée, l'agrégation sans fréquence aussi (le back la refuse en 422) ; en zone euro seul `debut` part. Défaut `us:CPI`, 120 derniers points.
- **Un « . » FRED (ou une valeur BCE `null`) est une absence** : retiré de la courbe et du tableau, **compté et dit** sous la courbe, jamais 0. Mesuré : l'IPC d'octobre 2025 n'a jamais été publié, le trimestre en cours sort « . » en pc1, les jours fériés aussi.
- **Aucune transformation locale** : unités, fréquence et agrégation sont demandées à FRED. L'unité et la fréquence affichées sont celles de la FICHE (`null` pour les neuf clés historiques : « unité non servie ») ; transformée, l'écran dit que l'unité de fiche décrit la série brute. `note` servie verbatim ; `source: "none"` → une phrase, pas de cause inventée ; 400/422 → `detail` verbatim (chaîne ou liste de FastAPI). Une teinte neutre, aucune couleur de gain ou de perte.

### Portefeuille › Transactions et Risque — taux du jour et indices des positions (F2-f)

Lot 2 du labo, tâche 7. Deux cartes, deux requêtes, chacune sous sa `LazySection` : `EurUsdCard` en **Transactions** (`#transactions-taux-eurusd`, après le formulaire) sur `GET /portfolio/fx/eurusd`, et `MacroContextCard` en **Risque** (`#risque-indices-matieres`, après le stress historique) sur `GET /portfolio/macro-context`, qui réutilise `PortfolioConnections` de Marchés (même clé de requête, `usePortfolioMacroContext(enabled)`). Logique pure dans `utils/fxEurUsd.js`, hook `useEurUsd.js` (1 h), `npm run check:fx-macro` (34 vérifications), `tests/fxMacroContext.test.jsx`. Fixture : `portfolio_fx_macro_2026_11_22.json`, sortie des **deux vraies routes** (vrais `FXService` et `YFinanceService`, réseau réel, base SQLite d'EXEMPLE ; le service de change rendu muet ; un portefeuille vide) — `gen_portfolio_fx_macro_2026_11_22.py`. Le taux du gel est identique au corps de production lu au MCP le même jour. Règles :
- **Un taux n'est jamais montré seul** : depuis le back `#646` (F30) la route sert `fx_source` et `fx_as_of`, écrits sous le taux (`fxProvenance` : libellé de `FX_SOURCES`, heure tranchée dans l'ISO, « — » pour une absence). Avant `#646` la route servait le cours d'ouverture de la journée. Fixture du taux : `portfolio_fx_2026_11_28.json` (`gen_portfolio_fx_2026_11_28.py`). La carte reste en Transactions ; la Synthèse garde le taux de `/summary`. `usd_to_eur` est servi : le front ne divise rien (le check le cherche). `rate: null` (source muette, toujours 200) se dit en phrase, jamais 0.
- **Une ligne sans indice ni matière est NOMMÉE, sans cause** : le back rend `index_ref: null` aussi bien sans rapprochement que sur une cotation manquée. Marchés continue de la taire. Vert et rouge seulement sur les variations du jour, aucun jugement.

### Portefeuille › Transactions — import Excel (F2-g)

Lot 2 du labo, tâche 8. Bloc `TransactionImport` en Transactions, entre la saisie et le taux du jour, fermé à l'ouverture (« Importer un fichier Excel ») : **aucune requête au montage**, `POST /portfolio/import` n'est appelée qu'au clic. C'est la **seule route du back qui puisse vider `transactions`** (`replace=true`). Logique pure dans `utils/transactionImport.js`, fetcher `importTransactions` (rend `{status, body}` pour le 200, le 400 `import_aborted` et le 422 ; le reste lève), mutation `useImportTransactions` dans `useTransactions.js`, `npm run check:import` (46 vérifications), `tests/transactionImport.test.jsx` (hook simulé : **aucun test n'appelle la route**). Fixture : `portfolio_import_2026_11_22.json`, sortie de la **vraie route** appelée en multipart sur une base SQLite d'EXEMPLE en mémoire, classeurs construits par openpyxl (neuf cas, dont la base relue après un remplacement annulé) — `gen_portfolio_import_2026_11_22.py`. Jamais appelée en production pour ce lot. Règles :
- **`'Content-Type': 'multipart/form-data'` est obligatoire sur cet appel** : le client porte `application/json` par défaut, et axios 1.x convertit alors le `FormData` en JSON — fichier perdu, mesuré dans le test sur le `transformRequest` d'axios. Avec lui, le navigateur pose la frontière. Délai 120 s (une date en USD = un taux lu côté back).
- **Un 200 à `imported: 0` n'est jamais un succès** : `errors` rempli → « le fichier n'a pas pu être lu » et la liste servie ; `errors` vide → « aucune ligne dans la feuille ». `warning` → rien écrit, phrase servie verbatim, et la case « Remplacer l'historique existant » apparaît. Les « Ligne n » du back comptent depuis 0 sous les en-têtes (index pandas) : une note le dit.
- **Remplacer = deux gestes dans la page** : la case, puis « Confirmer le remplacement » sous un bandeau qui dit combien de lignes partent (`skipped` SERVI ; absent → « toutes », jamais un chiffre inventé). Jamais `confirm()` ni `alert()`. Le premier envoi part toujours `replace=false`. Le 400 `import_aborted` rend `detail` verbatim (il dit lui-même « La table n'a pas été modifiée. »).
- **Les lignes écrasées sont rendues par le back (`replaced`) et proposées au téléchargement** (JSON tel que servi) : c'est ce qui rend le remplacement réversible. **Sans réponse (délai, réseau, 5xx), l'issue est inconnue** : l'écran le dit et renvoie au registre, et `['portfolio']` est invalidé pour qu'il se relise.

### Actions › Cours — bougies de 1 h et 4 h (F2-h)

Lot 2 du labo, tâche 9. Sélecteur « Bougie » 1J / 1H / 4H en tête de `PricesChart`, **dans l'adresse** (`/actions/EOG/cours?bougie=1h`, absent ou inconnu → 1J, écrit en `replace`). Même route `GET /ticker/{s}/ohlcv`, `timeframe=1hour|4hour&period=3mo`, hook `useTickerOHLCVIntraday` (clé `['ticker', s, 'ohlcv', timeframe, period]`, 15 min, ne part qu'en intraday ; la clé quotidienne reste partagée avec la Synthèse). Logique pure dans `utils/ohlcvIntraday.js`, libellés dans `components/prices/intradayLabels.js`, `npm run check:ohlcv-intraday` (74 vérifications). Fixture : `ohlcv_intraday_2026_11_22.json`, sortie de la **vraie route** avec le vrai `YFinanceService` (EOG, AIXA.DE, RIO.L, un inconnu, deux granularités) ; lue un dimanche, donc la barre en cours d'EOG est DÉRIVÉE par la vraie `partial_candles` du back sur les vraies barres, nommée dans `_provenance` — `gen_ohlcv_intraday_2026_11_22.py`. Vérifié aussi en navigateur sur un back local (vraie source). Règles :
- **L'heure est celle de la place, tranchée dans l'ISO** (`Datetime`, pas `Date`) : le graphique reçoit l'heure murale posée en UTC (`Date.UTC` sur les morceaux de la chaîne), donc son axe l'affiche sans conversion ; le décalage servi est dit.
- **Cours bruts** (`adjustment_rule.applied` = `dividend_unadjusted_close`) : l'écran dit qu'ils ne se comparent pas au quotidien, servi dividendes réinvestis.
- **Moyennes, Bollinger, RSI, MACD et profil de volume sont masqués** en intraday (séries quotidiennes de `/technicals`), avec la phrase ; rien n'est recalculé. Seul le volume reste.
- **Barre en cours (`partial_candles.last`) grisée**, bougie et volume, et dite avec la fin de son seau ; raison servie sinon. Volume 0 gardé et compté (AIXA.DE : 66 barres sur 594). `source: "none"` (toujours 200) = une phrase, jamais un graphique vide.
- Fenêtres en **séances servies** (5, 20, 3 mois), jamais en jours devinés. Le conteneur du graphique reste monté dans tous les états (chargement et absence posés par-dessus) : changer de granularité ne perd pas le graphique. Le smoke ouvre `?bougie=1h` et `?bougie=4h`.

### Actions › Cours — bougies d'une semaine et d'un mois (F95)

Deux choix de plus dans « Bougie » : `?bougie=semaine` (`timeframe=1week&period=10y`, fenêtres 1A / 5A / 10A) et `?bougie=mois` (`1month`, `20y`, 5A / 10A / 20A), même hook que 1 h / 4 h. Logique dans `utils/ohlcvLong.js`, libellés dans `components/prices/longLabels.js`, `check:ohlcv-semaine-mois` et `tests/bougiesSemaineMois.test.jsx`. Fixture de la vraie route : `ohlcv_semaine_mois_2026_12_07.json` (`gen_ohlcv_semaine_mois_2026_12_07.py`) ; seule la bougie sans aucun prix y est dérivée, par la vraie fonction du back. Règles :
- **Jamais `period=max`** : Yahoo y date les semaines de `^GSPC` du dimanche et de `^DJI` du mercredi (back D128).
- **Une bougie à qui il manque un prix garde sa place, vide** (`{ time }` seul) et elle est nommée ; en ligne ou en aire la clôture reste tracée si elle est servie (7203.T, janvier 2007, sans ouverture). Son volume reste, en gris.
- `corrected_fields` : les prix repris des séances sont listés bougie par bougie, repliés, dans la fenêtre affichée seule (AIXA.DE en mois : 35 sur 20 ans) ; code inconnu écrit tel quel.
- Période en cours grisée et dite jusqu'à son dernier jour inclus ; première bougie entamée avant la période lue : dite. Indicateurs quotidiens masqués, comme en 1 h. Paire de change : la phrase de F79 propre à la granularité. Un 404 (titre inconnu) est une absence, pas une panne.

### Barre d'état — âge des jeux reconstruits (F2-j)

Lot 2 du labo, tâche 11. Mention `JEUX …` entre `SVC` et l'heure de Paris (`FreshnessLight` dans `StatusBar.jsx`), lue sur le bloc `freshness` du MÊME `/api/v1/health` que le voyant (même clé `['service','health']`, **aucune requête de plus** — le test Vitest compte un seul appel). Logique pure dans `utils/healthFreshness.js`, `npm run check:health-freshness` (54 vérifications), trois tests dans `tests/shell.test.jsx`. Fixture : `health_freshness_2026_12_01.json`, sortie de la **vraie route** (sans `?deep`) avec son bloc lu sur une base SQLite d'EXEMPLE (univers fictif à 200 puis 3 jours, autres tables vides ; un versement fictif de 83 jours), puis sans base — `gen_health_freshness_2026_12_01.py`. Règles :
- **19 jeux (F55), libellés relus sur le `/health` du 2026-12-01** ; une clé inconnue sort « jeu sans libellé (<clé>) », jamais tue. Le check refuse une clé servie sans libellé et un libellé sans clé servie : un jeu ajouté au back exige de régénérer la fixture.
- **`stale: null` est un âge INCONNU**, compté ni frais ni périmé (`no_rows`, `table_unreadable`, `database_unreachable` traduits, toute autre raison relayée telle quelle). D'où `JEUX frais/total` : `n/n` seulement si chaque jeu a un âge sous son seuil ; base injoignable → `JEUX 0/19`, jamais `19/19`. Un seuil absent se dit « seuil non servi ».
- **`transactions_entry` n'est pas un jeu reconstruit** (F55) : âge de la dernière opération saisie à la main ; son libellé et l'introduction de l'infobulle le disent. Il compte dans `JEUX` comme le back le sert, aucun seuil recalculé.
- `JEUX n PÉRIMÉ(S)` dès qu'un jeu l'est, en **couleur d'accent, jamais en rouge** (un retard de reconstruction n'est pas une panne). Infobulle : « Âge des jeux de données reconstruits par le back (pas celui des cours) », une ligne par jeu, le compte des inconnus, « relevé le … (Paris) ». Back en échec → `JEUX —` avec la même raison que `SVC`.
- Le premier Ctrl+K de `shell.test.jsx` attend la palette 5 s : son module se charge à froid et dépassait la seconde par défaut en suite complète (mesuré à ce lot, test inchangé sinon).

### Couverture des routes en mode strict, et chaque route vraiment appelée (F2-k)

Lot 2 du labo, tâche 12, le dernier. **`npm run check:route-coverage` passe désormais `--strict`** (donc la CI aussi) : une route atteinte par un écran sans être déclarée par sa place (« non placée ») fait échouer, et chaque route du gel du back (135 au `3fd6281`, identiques au back du 2026-11-22) est **affichée (124), exclue (9, `EXCLUDED_ROUTES`) ou en attente (2, `PENDING_ROUTES`)** — orphelines : 0. Règles :
- **`PENDING_ROUTES` n'est pas une exclusion** : la décision d'afficher est prise, c'est la ligne de file qui est bloquée. Aujourd'hui `/equity-valuation` (ligne R36-2 du back) et `/comment-letters` (R39-2), toutes deux bloquées faute de contact SEC pour produire la fixture (arbitrage `#339` du back). Le contrôle refuse un motif qui ne nomme pas sa ligne (`R36-2`, `F17`…), une route absente du back, exclue ou **déjà affichée** : le lot qui la branche la retire de la table dans le même commit. Les exclure aurait été faux.
- **`npm run check:route-calls`** (`scripts/check-route-calls.mjs`, porté du labo) : pour chaque route déclarée (`NAV`, `SHELL`, `TICKER_HEADER`), trouve dans `lib/api.js` la fonction qui l'émet (ou, pour `/ticker/{symbol}/<famille>`, la constante de `TICKER_FAMILIES` ou le littéral passé à `fetchTickerData`) et exige ce nom **hors commentaire et hors ligne d'import** dans un hook, un composant ou une page. Il ferme le trou de la mesure par imports : un import resté après qu'on a retiré l'appel trompait `check:route-coverage`. 124 routes vérifiées, aucune exception (`/cost-of-capital`, exceptée au labo, est une exclusion ici). Limite : recherche textuelle, elle ne prouve pas que le code appelant est atteignable.
- `tests/route-calls.test.js` rejoue le contrôle sur une copie mutée de `src/` (import gardé mais `mutationFn` retiré, commentaire qui nomme la fonction, famille de fiche plus appelée) : les trois sortent en 1. `tests/manifest.test.js` épingle les routes branchées par F2-b à F2-j, les deux routes en attente et la sortie stricte.
- **Brancher une route** : la déclarer au manifeste, la retirer de `PENDING_ROUTES` si elle y est, régénérer le gel si le back l'a ajoutée (commande en tête de `check-route-coverage.mjs`).

### Thème clair au choix (F3-a)

Lot 3 du labo, vague 1, tâche 1. `tokens.css` porte deux blocs : `:root, :root[data-theme="dark"]` (le défaut, valeurs inchangées) et `:root[data-theme="light"]` (Radix clair des maquettes v15), chacun avec `color-scheme` et ses canaux `*-rgb` ; `semantic.*-bg` de Tailwind lit désormais `var(--ft-*-bg)` (aucun `*-bg/NN` dans `src/`, un modificateur d'opacité n'y marcherait pas). Le thème vit dans `src/stores/uiStore.js` (zustand **5.0.16 exact**, seule dépendance du lot 3 ; MIT, non archivé), clé `ft-ui` version 1, seul `theme` persisté ; un stockage interdit, un JSON illisible ou une valeur inconnue donnent le sombre. **`index.html` pose `data-theme` avant le premier rendu** et ne relit que la version 1 : changer `version` du store exige de suivre là. Bouton `ThemeToggle` (soleil / lune, `aria-label` français) au bout de la `StatusBar`. Tests : `tests/theme.test.jsx`, `tests/tokens.test.js`. **Limite connue : les graphiques gardaient leurs hex sombres en dur (156 dans 26 fichiers au 2026-11-22)** ; F3-b les branche sur le thème, sauf la palette des marchés (F3-b2).

### Les graphiques suivent le thème (F3-b)

Lot 3 du labo, vague 1, tâche 2, **découpée** : F3-b branche les graphiques qui portaient leurs propres couleurs ; **F3-b2** branchera `markets/colors.js` (`SEMANTIC_COLORS`, servi en style HTML ET en attribut SVG dans une quarantaine de fichiers de Marchés et de Macro). `src/theme/useThemeColors.js` rend les jetons de `tokens.css` **résolus** (`getComputedStyle` sur `<html>`, relus quand `theme` change dans `uiStore`) : un attribut SVG et un canvas ne lisent pas `var()`. Sous jsdom la lecture est vide, le hook rend `DARK_FALLBACK`, copie exacte du bloc sombre (`tests/themeColors.test.jsx` compare clé par clé). `withAlpha(hex, '40')` remplace les `hex + '40'` (une couleur non `#RRGGBB` revient intacte) ; `veil(pct)` et `tintOf(token, pct)` donnent un `color-mix(… var(--ft-…) …)` pour un style HTML, à la place des voiles `rgba(250,250,250,0.0x)` invisibles sur fond clair. Règles :
- **Un graphique construit ses couleurs à chaque rendu** (`const COLORS = paletteOf(useThemeColors())`, AVANT tout `return` anticipé) ; un composant passé à recharts (`dot`, `content`) appelle le hook lui-même ou reçoit sa couleur en prop (`IsolatedDot dotColor`).
- **lightweight-charts : la création reste dans son effet**, sans dépendre du thème (couleurs du moment lues par un `ref`) ; un **troisième effet** `applyOptions` réapplique les couleurs de chaque panneau et des séries non recréées (RSI, lignes 70/30, MACD) ; les séries déjà recréées sur leurs données (bougies, moyennes, volume) prennent `COLORS` en dépendance.
- Correspondance des anciens hex : axes `#5A6478` → `textTertiary`, grilles et bords d'infobulle → `border`, fond d'infobulle `#131820` → `bgCard`, `#2D7FF9`/`#60A5FA` → `info`, `#FFB800` → `warning`, `#8B5CF6`/`#A78BFA` → `premium`, `#00D395`/`#34D399` → `positive`, `#FF3B5C` → `negative`. Le bleu « attribuée » de la gouvernance est `info` à 40 % (même bleu, plus sourd, lisible sur les deux fonds). **En sombre aussi, ces teintes changent légèrement** (`#00D395` → `#2FC580`) : les graphiques prennent la palette du reste de l'écran.
- `check:theme-colors` : liste blanche **couleur par couleur** (le labo blanchissait un fichier entier, donc un axe en dur ajouté dans un fichier blanchi passait) — palettes catégorielles (`sector.js`, `watchlistChart.js`, les quatre teintes des révisions), teinte de donnée de la part non classée, deux teintes d'une fonction MACD morte, et le repli du hook (contrôlé contre le bloc sombre). Une couleur listée absente du fichier fait échouer ; `PENDING` nomme sa ligne (`F3-b2`) et échoue quand le fichier n'a plus de couleur. Rejoué sur une copie mutée (axe remis en `#5A6478` dans un fichier blanchi) : sortie 1.
- `CARRIED_COLOR` devient `CARRIED_TOKEN = 'warning'` (`check:watchlist-chart` vérifie le jeton et que la valeur du portefeuille lit le même) ; `AXIS_COLOR` et `GRID_COLOR` quittent `sector.js` et `watchlistChart.js`.

### La palette des marchés suit le thème (F3-b2)

Fin de la tâche 2 du lot 3. `SEMANTIC_COLORS` (palette FIGÉE, sombre) n'existe plus : `markets/colors.js` sert `useMarketColors()`, la palette dérivée de `useThemeColors()` par `marketPalette(c)` — mêmes clés qu'avant pour le texte, le gain et la perte (`greenMid` = `positive`, `redMid` = `negative`), l'ambre (`accent`), plus `emptyCell`. **Les voiles sont la couleur du thème plus une opacité en hex** (`withAlpha(textPrimary, '14')` pour le bord de carte, `'08'` le fond, `'26'` l'ambre doux) et non `color-mix(var())` : la palette sert en attribut SVG (grilles et axes recharts) autant qu'en style. Règles :
- **Chaque composant appelle `useMarketColors()` lui-même**, avant tout `return` anticipé ; une constante de style de module devient une fonction `(C) => ({…})`, un helper reçoit `C`. `pnlTextHex(C, value)` et `heatmapColors(C, pct)` prennent la palette EN PREMIER : sans elle, plus rien ne compile (pas de repli sombre silencieux).
- **Les cases pleines de la carte de chaleur et les variations fortes restent des teintes de DONNÉE** (`HEATMAP`), identiques dans les deux thèmes, chacune avec le texte choisi pour SA case ; seule la case vide suit le thème. La paire divergente de F14 (`DIVERGING`) ne change pas.
- **Deux fichiers** : `markets/palette.js` est PUR (palette, `HEATMAP`, `DIVERGING`, helpers ; `withAlpha` vient de `theme/alpha.js`), donc importable par un check Node ; `markets/colors.js` le réexporte et ajoute le hook. Les composants importent `colors.js`, les checks `palette.js`.
- `check:theme-colors` : `markets/palette.js` passe en liste blanche couleur par couleur (`HEATMAP`, `DIVERGING`), `PENDING` est vide, et deux contrôles s'ajoutent — aucun fichier ne lit `SEMANTIC_COLORS`, et chaque appel de `pnlTextHex` / `heatmapColors` passe la palette en premier.

### Cadre de panneau commun et vue agrandie (F3-c)

Lot 3 du labo, vague 1, tâche 3. `src/components/panel/Panel.jsx` — **hors de `src/components/ui/`**, intouchable ici (le labo l'y mettait), donc importé par son chemin, pas par le barrel. `<Panel title source? actions? expandable=true className?>` : `h2` précédé d'un repère d'accent de 3 px, source en mono, actions, bouton « Agrandir « titre » ». Agrandi = Radix Dialog (`@radix-ui/react-dialog`, déjà là pour la palette), voile `bg-overlay` flouté (flou retiré sous `prefers-reduced-motion`), cadre `fixed inset-6` à ombre `shadow-elev` ; `--ft-overlay` et `--ft-shadow-elev` existent dans les deux blocs de `tokens.css`. Règles :
- **Jamais deux montages** : agrandi, le cadre en place dit « Affiché en grand » et les enfants (actions comprises) ne vivent que dans le dialogue — donc pas de requête en double, pas deux graphiques. Fermer remonte les enfants en place ; Échap rend le focus au bouton (Radix, dans un `setTimeout(0)` : le test attend par `waitFor`).
- **Touche `f`**, cadre focalisé, hors champ de saisie, sans Ctrl/Cmd/Alt (Ctrl+F reste au navigateur) ; un événement venu d'un portail (dialogue d'un panneau enfant) n'ouvre pas le parent.
- `children` peut être une fonction `({ expanded }) => …`. **Un état qui doit survivre à l'agrandissement monte d'un cran** : la période du cours de la Synthèse est tenue par `OverviewTab` (`PriceChart` accepte `timeframe`/`onTimeframeChange`, sinon garde la sienne), sinon le remontage la ramenait à « 1A ».
- Appliqué au cours de la Synthèse (`Panel « Cours »`, `PriceChart` sans carte propre, 248 px en place) et aux trois blocs de Portefeuille › Risque : `RiskSection` et `StressHistoricalSection` remplacent leur `SectionHeader` par le cadre dans leurs trois états (le portefeuille vide fait toujours disparaître le bloc entier), et « Mes titres face aux indices et matières » entoure la `LazySection` (le libellé interne de `MacroContextCard` est retiré : c'est le titre du cadre). Tests : `tests/panel.test.jsx` (10, `fireEvent` : `user-event` n'est pas une dépendance), un test de page dans `tests/fxMacroContext.test.jsx`, les deux jetons dans `tests/tokens.test.js`.

### Bascule « Tout / un seul » (F3-d)

Lot 3 du labo, vague 1, tâche 4. `src/components/panel/BlockGroup.jsx` — **hors de `src/components/ui/`** (le labo l'y mettait), importé par son chemin. `<BlockGroup id label layout='grid'|'stack' blocks=[{id, label, render}] />` : `role="radiogroup"` (`label`), « Tout » puis un `radio` par bloc (`aria-checked`, un seul arrêt de tabulation, flèches gauche/droite avec retour). « Tout » + `stack` = `space-y-6`, + `grid` = `repeat(auto-fit,minmax(320px,1fr))` ; un bloc isolé s'affiche seul, pleine largeur. Règles :
- **`solo` vit dans `uiStore`** (`setSolo(groupe, bloc)`, `null` = Tout), **hors de `partialize`** : un rechargement rend « Tout ». Un identifiant mémorisé qui n'existe plus dans le groupe retombe sur « Tout », jamais une page vide.
- **Un bloc non affiché n'est pas monté** (`render` n'est pas appelé) : il ne lit pas sa route. Le cadre (`Panel`) et les quatre états restent DANS le bloc.
- Appliqué à Portefeuille › Risque (`portefeuille-risque`, « Blocs du risque », `stack`) : `risque`, `stress`, `macro` (le `LazySection` reste dans le bloc). Tests : `tests/blockGroup.test.jsx` (8) et un test de page dans `tests/fxMacroContext.test.jsx`.

### Bandeau défilant (F3-e)

Lot 3 du labo, vague 1, tâche 5. `src/components/shell/TickerTape.jsx` occupe la moitié droite de la ligne de commande (`AppShell`), **monté seulement au-dessus de 900 px** (même `wide` que le rail : en dessous, ses lectures ne partent pas). Il lit les trois routes que Marchés lit déjà — `/markets/indices`, `/forex`, `/commodities`, **mêmes clés de requête** (aucun appel en double, aucune route neuve ; les trois sont déclarées dans `SHELL.backRoutes`) — et seulement après `useAfterFirstPaint()` (`src/hooks/`). Logique pure dans `utils/tickerTape.js` (`tapeItems`, `toneOf`, `priceDecimals`). Fixture : `markets_tape_2026_11_23.json`, sortie des **vraies routes** (application entière, vrai `YFinanceService`, `sparkline_30d` retirée) plus les trois corps `source: "none"` de la route montée sans source — `gen_markets_tape_2026_11_23.py`. Règles :
- **Ordre servi** : indices, change, matières. Libellés par `INDEX_LABELS` / `COMMODITY_LABELS` ; une clé sans libellé ou une entrée sans cours numérique n'est pas affichée ; une paire de change se lit telle quelle (`EUR/USD`). `percent_change` est DÉJÀ en pour cent (`alreadyPercent`). Cours sans devise à l'écran (quatre décimales pour le change, deux sinon) ; la devise servie est dans l'infobulle (`USX` du blé et du maïs tel quel).
- **Une route en panne ou sans source n'enlève que sa part ; trois vides → rien n'est rendu** (jamais une bande vide qui défile).
- Liste doublée, translation de −50 % en 120 s (`@keyframes ft-tape`, `index.css`), seconde copie `aria-hidden`. Pause au survol, au focus (`focus-within`) et par le bouton (`aria-pressed`). Sous `prefers-reduced-motion` : pas d'animation, défilement à la main, la copie n'est pas rendue.
- **Bande sombre dans les deux thèmes** : jetons `--ft-tape-*` identiques dans les deux blocs de `tokens.css` (le test le vérifie), classes `bg-tape-bg` / `text-tape-*` ; aucune couleur dans le JSX.
- Les rappels de touches de la ligne de commande ne s'affichent plus qu'à partir de `2xl` (la ligne partage sa largeur). Tests : `tests/tickerTape.test.jsx` (16) et deux tests de coquille dans `tests/shell.test.jsx` (large / sous 900 px). Entrée 387,18 → 392,08 Ko.

### Titres récents du rail (F3-f)

Lot 3 du labo, vague 1, tâche 6, **réduite** : le repli et la largeur du rail existaient depuis F1-d2 (`ft.rail`, touche « [ »), l'état du repli n'est donc pas dupliqué dans le store. Reste la section « RÉCENTS » de `UniverseRail`, entre POSITIONS et LISTE DE SUIVI. Aucune route : la liste vient du navigateur, sans état de chargement ni d'erreur. Règles :
- `utils/recents.js` (pur) : `pushRecent` met en majuscules, sans doublon (le titre déjà présent remonte), plus récent en tête, **8 au plus** (`RECENTS_MAX`) ; un symbole vide ou non textuel ne change rien. `normalizeRecents` relit le stockage et écarte tout ce qui n'est pas un symbole.
- `recents` vit dans `uiStore`, **persisté** sous `ft-ui` (version 1 inchangée : `index.html` ne lit que `theme`) ; une liste illisible donne une liste vide. `AppShell` appelle `pushRecent` à chaque symbole d'adresse, **rail visible ou non** (sous 900 px, la liste se remplit quand même).
- Liste vide : « Aucun titre consulté », pas de bouton. Sinon un lien par titre (la fiche, ligne surlignée si c'est la fiche ouverte, aucune valeur à droite : rien n'est lu au back) et « Effacer les récents ».
- Tests : `tests/recents.test.jsx` (10). Aucun `check:*` neuf : le comportement est pinné par Vitest, que `check:unit` rejoue.

### lightweight-charts v5 (F4-b)

Lot 3 du labo, vague 2, tâche 2. `lightweight-charts` **5.2.1 exact** (Apache-2.0, non archivé, dernier commit le 2026-11-18). Une série s'ajoute par `chart.addSeries(AreaSeries | CandlestickSeries | LineSeries | HistogramSeries, options)` ; les `addXxxSeries` de la v4 n'existent plus. Les trois effets (création, données, couleurs) sont gardés tels quels. Règles :
- **`layout.attributionLogo: true` écrit sur chaque panneau** : la mention TradingView reste, et un test la vérifie au lieu de dépendre du défaut de la bibliothèque.
- **La synchronisation des panneaux ignore une plage nulle.** Un panneau vidé (bougies 1 h en chargement) annonce `null` ; la v5 lit `range.from` sans garde et **la page tombait en passant de 1J à 1H** (mesuré dans Chromium, réponses figées d'EOG servies au build). Ni Vitest (mock) ni le smoke (aucun back, donc aucune bougie) ne le voyaient.
- Aucun marqueur aujourd'hui : `createSeriesMarkers` n'est pas importé. Le profil de volume reste celui de F15.
- Morceau `useTickerOHLCV-*.js` (qui porte la bibliothèque) : 162,93 → 176,93 Ko (51,99 → 57,04 Ko compressé). Tests : `tests/chartsV5.test.jsx` (9 ; mock à l'API v5, les quatre méthodes v4 en espions jamais appelés).

### Matrice de corrélation sur ECharts (Portefeuille › Risque, F4-e)

Lot 3 du labo, vague 2, tâche 5 (commits du labo `65c5861`, `25eccf3`, `df9d467`). `echarts` **6.1.0 exact** (Apache-2.0, non archivé, dernier commit le 2026-10-04). L'enveloppe `src/components/charts/EChart.jsx` (HORS de `ui/`, où le labo la mettait) importe `echarts/core` module par module — heatmap, grille, visualMap, infobulle, rendu canvas ; un nouveau type de graphique s'ajoute là. `init` au montage, `setOption(option, true)` à chaque option, `resize` par `ResizeObserver`, `dispose` au démontage. `CorrelationMatrix` la charge en `lazy` : morceau `EChart-*.js` de **510,78 Ko (172,82 Ko compressé)**, que ni l'entrée (393,75 → 393,76 Ko) ni la page Portefeuille (270,84 → 275,30 Ko) ne portent. La matrice a son propre `Panel` « Matrice de corrélation » dans Risque ; agrandie, elle prend 70vh. Règles :
- **Une seule série heatmap**, la diagonale (repérée par l'INDICE) et les cases nulles y restent avec une couleur par case : ECharts 6 lève « Heatmap must use with visualMap » sur une série qu'aucun visualMap ne pilote. Une corrélation `null` est une case de fond de carte écrite « — », jamais 0 (son 0 de substitution n'est jamais lu : ECharts saute une case NaN).
- **Paliers d'affichage à 0,25 et 0,50** de chaque côté ; teintes `info` (négatif) et `premium` (positif) mélangées au neutre `bgHover`, jamais vert ni rouge. Le chiffre imprimé est ρ tel que servi.
- **La légende est en HTML, pas dans le canvas** : mesuré dans Chromium sur la réponse figée de `/risk`, les six pièces de visualMap sur une ligne débordaient des deux côtés d'un cadre de 535 px, et ECharts ne passe pas à la ligne. `visualMap.show: false`, et `buildPieces(colors)` sert les mêmes pièces aux cases et à la liste.
- **Deux échecs, deux messages** (`chartFailureReason`) : module non chargé, ou graphique qui lève au rendu. Dans les deux cas `ChartErrorBoundary` montre le tableau des valeurs (sinon `sr-only`, pour les lecteurs d'écran) et le reste de Risque vit. Une seule ligne : une phrase, pas de graphique.
- Tests : `tests/correlationMatrix.test.jsx` (14, ECharts mocké), `tests/correlationMatrixEcharts.test.js` (3, le VRAI ECharts en SVG côté serveur), `tests/correlationMatrixFailure.test.jsx` et `tests/correlationMatrixRenderFailure.test.jsx` (5). Aucun `check:*` neuf : `check:unit` les rejoue.

### Trimestres 10-Q à côté de Yahoo (Financiers › Trimestres 10-Q, R2-3)

Troisième vue de l'écran Fondamentaux (`/actions/:s/financiers/trimestres`), sur `GET /ticker/{s}/fundamentals/quarters` (back `#495`, témoin lu dans les 10-Q de la SEC, 12 fins par poste) et, à côté, `GET /ticker/{s}/fundamentals?period=quarter` (trimestres Yahoo, clé `['ticker', s, 'fundamentals', 'quarter']`, lue SEULEMENT quand le témoin a des trimestres : une cotation non US ne la lit pas). Logique pure dans `utils/quarters10q.js`, libellés dans `components/fundamentals/quarters10qLabels.js`, rendu dans `Quarters10qSection.jsx`, hooks dans `useTickerFundamentalsQuarters.js`, `npm run check:quarters-10q` (67 vérifications) et `tests/quarters10q.test.jsx` (rendu sur la fixture). Fixture : `fundamentals_quarters_2026_11_23.json`, sortie des **vraies routes** avec les vrais `EDGARService` (contact SEC du poste) et `YFinanceService` — EOG, XOM, MSFT, JPM, BKTI (le CIK 2186, lu dans son index `submissions`), RIO, RIO.L — `gen_fundamentals_quarters_2026_11_23.py`. Règles :
- **Un témoin, jamais un remplaçant** : deux colonnes, 10-Q et la ligne Yahoo appariée par R2-0b (`Total Revenue`, `Net Income`, `Total Operating Income As Reported`, `Pretax Income`, `Operating Cash Flow`), appariées à la colonne Yahoo la plus proche, 35 jours au plus, jamais deux trimestres sur la même colonne (F159 : Yahoo date d'une fin de mois ; mesuré sur 16 titres, la bonne colonne est à 25 jours au plus, la voisine à 66 au moins). Une date Yahoo différente est écrite sous le montant ; un point `long_quarter` (back D235) porte « 16 semaines » et une phrase dit de ne pas le comparer (fixture `quarters_semaines_2026_12_20.json`). **Aucun écart calculé, aucune somme, aucun douze-mois** : le quatrième trimestre n'est dans aucun 10-Q (le check grep `reduce`, les écarts, les couleurs et les mots de jugement).
- **Chaque chiffre 10-Q porte son tag, son formulaire, sa date de dépôt** (accession au survol) et son recoupement par le neuf-mois, avec les montants SERVIS quand il ne concorde pas. Un tag différent dit pourquoi deux colonnes diffèrent (EOG T3 2026 : 8,55 Md $ au 10-Q contre 8,18 Md $ chez Yahoo, autres revenus compris).
- **Un `null` porte sa raison servie**, jamais un zéro ni un tiret nu : quatrième trimestre non calculé, cumuls non validés (flux d'exploitation au-delà du T1), échelle de mille refusée avec la valeur déposée telle quelle (BKTI 2023 : « 18 721 USD »). Côté Yahoo, « case vide » (EOG T2 2026) et « hors des trimestres servis » sont deux phrases.
- **Deux entités fusionnées (XOM)** : la phrase nomme les deux CIK et le recoupement servi (6 sur 6), chaque ligne dit son CIK ; sans fusion, aucun CIK par ligne.
- **Deux refus** : `available: false` (RIO, `ifrs-full`) = une phrase, aucun tableau ; 404 `out_of_coverage` (RIO.L) = `CoverageRefusal` avec la raison du serveur. La panne de Yahoo n'enlève que sa colonne.
- **Une ligne que Yahoo ne sert plus le dit (F160, back D236-3 `#1299`)** : `/fundamentals` servi par Yahoo nomme dans `absent_lines.income` les lignes surveillées vides sur toutes les périodes (`Total Revenue`, `EBITDA`, `Basic EPS`, `Diluted EPS` et les deux moyennes d'actions ; les six sur EOG et AIXA.DE le 2026-12-20). Dans les trois états, une ligne nommée **reste affichée, vide**, avec la phrase de `absentLinesLabels.js` (avant, une ligne sans valeur disparaissait sans un mot) ; dans cette vue, la colonne Yahoo dit « ligne que Yahoo ne sert pas pour ce titre » et la phrase du poste est au-dessus du tableau. **Jamais `Operating Revenue` ni `Normalized EBITDA` à leur place** (D236-2 : 189 exercices concordants sur 223 contre la SEC) ; la phrase dit pourquoi. `absent_lines` `null` (autre source) ou absent (back d'avant) : rien d'ajouté. Le graphique « CA & Marges » ne se dessine pas sans chiffre d'affaires et ne met jamais une barre à zéro pour une année vide. `npm run check:lignes-absentes` (48 vérifications), fixture `lignes_absentes_2026_12_20.json` (`gen_lignes_absentes_2026_12_20.py`, vraies routes).
- **Limite connue, côté back** : BKTI T1 2024 est servi à 18 231 $ (saisi en milliers) parce que le recoupement par le neuf-mois se fait par tag et que le neuf-mois 2024 est déposé sous un autre tag ; l'écran dit honnêtement « aucun neuf-mois de même début pour le recouper ». Dette ouverte au back.

### Modèles de fonds propres — DDM et résultat résiduel (Valorisation › Intrinsèque, R36-2)

Bloc monté au défilement sous le DCF direct (`<LazySection id="valuation-equity-models">`), sur `GET /ticker/{s}/equity-valuation` (back `#342`, forme `v2` ; le bloc `justified_multiples` de la même réponse est R38-2, pas lu ici). Logique pure dans `utils/equityValuation.js`, libellés dans `components/valuation/equityValuationLabels.js` (les raisons partagées avec `/dcf` — 20-F, devise — restent dans `labels.js`), rendu dans `EquityValuationBlock.jsx`, hook `useTickerEquityValuation.js` (5 min, base de D₀ et durée de l'étape 1 dans la clé), `npm run check:equity-valuation` (74 vérifications) et `tests/equityValuation.test.jsx`. La route quitte `PENDING_ROUTES`. Fixture : `equity_valuation_2026_11_23.json`, sortie de la **vraie route** (application montée, vrais `EDGARService` et `YFinanceService`) — KO (et KO en base `regular`), JPM, EOG (et EOG sur 10 ans), MPWR, ARDX, RIO, AIXA.DE — `gen_equity_valuation_2026_11_23.py` ; **le lecteur FRED y est remplacé par l'export public `fredgraph.csv` de la même série** (le poste n'a pas la clé, sans quoi tout sort `missing_inputs`), nommé dans `_provenance` ; EOG est identique au corps de production lu au MCP (r, taux du 19/11, g\*, grille, deux étapes, résultat résiduel), épinglé. Règles :
- **Le Gordon inversé d'abord**, puis la grille, puis les deux étapes, puis le résultat résiduel ; l'ordre des clés servi est relu (`orderServed`). **La grille s'affiche à trois colonnes ou pas du tout** : une colonne absente fait tomber les trois, jamais « 2 % » seul.
- **Statut avant valeur** ; un `null` porte sa raison servie (14 raisons du module back, toutes libellées) ; raison ou statut inconnu gardent leur code. `no_dividend_rows` n'est jamais un dividende nul.
- **Le résultat résiduel négatif est servi avec son signe** (ARDX −2,12 $), rien n'est borné ; la prime de risque est dite avec son auteur, sa date, son âge, et sa fraîcheur est tri-état.
- Deux sélecteurs seulement (D₀ sur douze mois / dernier versement × fréquence, étape 1 de 5 ou 10 ans) ; la croissance perpétuelle et la prime restent au défaut SERVI, nommé. Aucun mot de jugement, aucune teinte de gain ou de perte (le check les cherche, textes servis compris) ; hors US, `CoverageRefusal` avec la phrase du serveur.

### Multiples justifiés (Valorisation › Pairs, R38-2)

Bloc monté au défilement après les « consultés aussi » (`<LazySection id="valuation-justified-multiples">`), sur le bloc `justified_multiples` de `GET /ticker/{s}/equity-valuation` (back `#348`, forme `v2`). **Aucune requête de plus quand la vue Intrinsèque a été ouverte** : le hook est appelé aux paramètres par défaut, donc avec la MÊME clé (`ttm`, 5 ans) ; `equityValuationView` passe le bloc brut (`justifiedRaw`), lu par `justifiedView` (`utils/justifiedMultiples.js`). Libellés dans `components/valuation/justifiedMultiplesLabels.js`, rendu dans `JustifiedMultiplesBlock.jsx`, `npm run check:justified-multiples` (53 vérifications) et `tests/justifiedMultiples.test.jsx`. **Aucune fixture neuve** : celle de R36-2 (`equity_valuation_2026_11_23.json`, vraie route) porte déjà le bloc ; EOG recoupé à la production lue au MCP le 2026-11-23 à 17:48 UTC (grilles, rentabilité prévue, croissance durable identiques ; multiple observé et croissance implicite suivent le cours). Règles :
- **Les croissances implicites d'abord** (P/B : `(r·PB − ROE1)/(PB − 1)`, servie avec son signe — EOG −8,00 % ; P/E en avant : le Gordon inversé, même chiffre, dit), puis le P/B justifié à 0, 1, 2, 3 %, puis le P/E justifié en avant à 1, 2, 3 %, chacun avec son multiple observé sur la MÊME base (P / B₀, P / BPA₁ — jamais le P/E courant des pairs, qui valait le double sur EOG) et sa sensibilité servie, puis la croissance durable.
- **Une grille entière ou aucune colonne** : une colonne `null` (g ≥ r) fait tomber toute la grille, avec une phrase. Valeurs négatives servies telles quelles (ARDX, rentabilité prévue −28,9 % : P/B du modèle −3,10× à 0 %), sans plancher.
- **Aucune croissance par défaut** : la croissance durable est un constat (`above_cost_of_equity` tri-état), jamais injectée dans une colonne. Refus du bloc (20-F, devise…) avec la raison du résultat résiduel ; P/E refusé avec la raison du DDM ; deux raisons propres (`eps_next_not_positive`, `price_equals_book`) ; un serveur d'avant `#348` dit « non servi ». Aucun mot de jugement, aucune teinte de gain ou de perte.

### Ce que la circulaire balise encore (Détention › Gouvernance, R42-2)

Bloc juste avant le pied de page de l'onglet Gouvernance, sur les trois blocs que le back `#525` ajoute à `GET /ticker/{s}/governance` (`insider_trading_policy`, `award_timing`, `peer_group_composition` ; Phase 0 back `docs/phase0/circulaire-gouvernance.md`). **Aucune requête de plus** : `extractGovernance` passe le `data` à `circularView` (`utils/proxyCircular.js`, pur) et l'expose en `circular`. Libellés dans `components/governance/circularLabels.js`, rendu dans `ProxyCircularBlock.jsx`, `npm run check:proxy-circular` (79 vérifications) et `tests/proxyCircular.test.jsx` (5). Fixture : `governance_circulaire_2026_11_24.json`, sortie de la **vraie route** (application montée, vrai `EDGARService` avec le contact SEC du poste) — TMDX, JNJ, EOG, DIS, MPWR, AIXA.DE — `gen_governance_circulaire_2026_11_24.py` ; `governance_circulaire_prod_2026_11_24.json` : les trois blocs de TMDX servis par la production, lus au MCP (identiques à la vraie route, épinglé ; EOG relu au MCP aussi, identique). Règles :
- **Un drapeau est un tri-état** (`=== true` / `=== false`) : « Oui / Non, tel que balisé » ou « Non balisé », jamais « non » par défaut ; une chaîne `"false"` n'affirme rien.
- **Le tableau 402(x) est recopié tel que balisé** : texte publié (un NOM chez TMDX, une DATE en texte chez JNJ, « 2/15/2025 »), date du FAIT (JNJ : fin d'exercice), montants en dollars (famille US seulement). **Aucune date d'attribution** n'est affichée ni déduite. Ordre servi, total SERVI (le back borne la liste à 20) ; `none_declared` et `not_tagged` sont deux phrases ; un statut inconnu garde son code.
- **`market_price_change_as_tagged` n'a pas d'unité tranchée** (3.47 chez TMDX, 0.0057 chez JNJ) : `formatAsTagged`, jamais `formatPercent`, jamais ×100 (le check les cherche).
- **Circulaire illisible** (`degraded_fields` contient `circular_facts`, trois blocs `null`) : une phrase, rien d'affirmé. **Corps d'avant `#525`** (aucune des trois clés) : le bloc ne rend rien.
- Texte des pairs en anglais, tel que déposé, avec sa coupure à 2 000 caractères dite. Aucun mot de jugement, aucune icône de validation, aucune teinte de gain ou de perte.

### Résultats des votes en assemblée (Détention › Gouvernance, R43-2)

Bloc juste après les résolutions de la circulaire (avant « Ce que la circulaire balise encore »), sur le bloc `meeting_votes` que le back `#530` ajoute à `GET /ticker/{s}/governance` : le dernier 8-K, rubrique 5.07 (Phase 0 back `docs/phase0/votes-assemblee.md`). **Aucune requête de plus** : `extractGovernance` passe le `data` à `meetingVotesView` (`utils/meetingVotes.js`, pur) et l'expose en `meetingVotes`. Libellés dans `components/governance/meetingVotesLabels.js`, rendu dans `MeetingVotesBlock.jsx`, `npm run check:meeting-votes` (76 vérifications) et `tests/meetingVotes.test.jsx` (7). Fixture : `governance_votes_2026_11_24.json`, sortie de la **vraie route** (application montée, vrai `EDGARService` avec le contact SEC du poste) — EOG, TMDX, PSX, RS, ARDX, KEX, DIS, NVO, AIXA.DE — `gen_governance_votes_2026_11_24.py` (PSX a demandé trois essais au plafond de 18 s) ; `governance_votes_prod_2026_11_24.json` : le bloc d'EOG servi par la production, lu au MCP, identique à la vraie route, épinglé. Règles :
- **Voix telles que publiées, dans l'ordre servi** : rien n'est additionné, divisé ni trié ; `null` (colonne absente du tableau) est « — », un `0` publié reste `0` (KEX, non-votes de courtiers sur l'auditeur). Une colonne qu'aucune ligne ne publie n'est pas affichée (« Refus » chez EOG) ; « Contre » et « Refus » coexistent quand les deux sont publiés (ARDX). **Le pourcentage n'existe que s'il est publié** (EOG, 11 sur 11 ; aucun ailleurs dans le panel), `alreadyPercent`, sans signe.
- **`tables_only: true` se dit** : une résolution écrite en phrases n'est pas reprise (RS : 9 servis), la liste peut être incomplète. Total SERVI (`results_total`, liste bornée à 25 par le back), lignes non reprises (`rows_not_read`) comptées telles que servies. La note servie est rendue telle quelle.
- **Libellés** : `null` → « Résolution non nommée dans le document » (TMDX, 3) ; `text_before_table` → libellé suivi de « Libellé repris du texte qui précède le tableau » (EOG 2, ARDX, KEX). Liste d'un scrutin disputé (`group`, absente du panel, dérivée de PSX) : un en-tête « Liste : … » à chaque changement, et **un en-tête « Hors des listes » quand `group` repasse à `null`** (le back le remet à zéro au tableau suivant), sinon l'auditeur se lirait sous la dernière liste.
- **Vote de fréquence à part** (ARDX : 1 an, 2 ans, 3 ans, abstentions, non-votes). **Sept raisons d'absence**, chacune une phrase (`no_8k_filed` chez NVO, émetteur étranger) ; raison inconnue = son code ; `no_vote_table_in_document` garde le dépôt nommé avec ses liens. **Corps d'avant `#530`** (ni le bloc ni sa raison) : rien n'est rendu.
- **Aucune issue** (adoptée, rejetée), aucun mot de jugement, aucune teinte, aucune icône de validation : le check les cherche, et épingle la seule exception, la note servie qui NIE toute issue (« Aucune issue (adoptée, rejetée) n'est déduite »). `check:proxy-circular` épingle désormais l'ordre résolutions → votes → circulaire → pied de page.

### Frais et rendements publiés des fonds halal US (Portefeuille › Performance, R52-2)

Carte montée au défilement après le benchmark (`<LazySection id="performance-frais-fonds-halal">`), sur `GET /portfolio/halal-etf-costs` (back `#545`, enveloppe `{source, family, data}`, sans paramètre ; ne lit rien du portefeuille). Logique pure dans `utils/halalEtfCosts.js`, libellés dans `components/portfolio/halalEtfCostsLabels.js`, rendu dans `HalalEtfCostsCard.jsx`, hook `useHalalEtfCosts.js` (6 h ; le back cache un jour), `npm run check:halal-etf-costs` (79 vérifications) et `tests/halalEtfCosts.test.jsx` (5). Fixture : `halal_etf_costs_2026_11_24.json`, sortie de la **vraie route** (application montée, vrai `EDGARService` avec le contact SEC du poste), plus la SEC muette SIMULÉE (503) — `gen_halal_etf_costs_2026_11_24.py` ; `halal_etf_costs_prod_2026_11_24.json` : SPUS, UMMA et AMAPX servis par la production, lus au MCP, identiques à la vraie route (épinglé). Le gel des routes est régénéré (143 au `47ec4c6`) : quatre routes neuves dont l'écran attend un jeu écrit en production entrent dans `PENDING_ROUTES` avec leur ligne (R34-2, R35-2, R40-2, R47-2). Règles :
- **Un constat, jamais un classement** : onze classes dans l'ordre servi, aucun tri, aucune teinte de gain ou de perte, aucun mot de jugement (le check les cherche). Trois notes : exercices clos à des dates différentes (SPUS au 30/11/2025, les autres au 31/05/2026, dit dès que les dates diffèrent), rendements passés, univers et filtres différents.
- **Frais et rendements déjà EN POUR CENT** (`0.45` = 0,45 %) : `alreadyPercent`, rien n'est multiplié. Le frais est le frais CONSTATÉ sur l'exercice clos, pas le ratio du prospectus (phrase servie traduite). `funds_read` est servi, jamais recompté.
- **L'indice large se met en regard par la PÉRIODE** (début et fin égaux), jamais par la position ; une période sans indice reste vide. Amana ne dépose pas le nom de ses indices : « Indice large déclaré par le fonds (nom non déposé) », l'identifiant déposé seulement en infobulle, jamais un nom deviné. SPUS en sert deux, les deux s'affichent.
- `null` porte sa raison servie (classe : quatre raisons ; frais : deux ; indice non attribuable) ; raison inconnue = son code. Le 503 est une panne, jamais « frais absents » ; sa phrase serveur (« pour ce ticker ») n'est pas reprise.

### La fiche en quatre blocs sous le cours (Synthèse, F4-a)

Lot 3 du labo, vague 2, tâche 1. Sous le `Panel « Cours »` d'`OverviewTab`, un `BlockGroup` `id="fiche-blocs"` « Blocs de la fiche », `layout="grid"` : **Valorisation** (`ValuationBlock` : capitalisation, P/E TTM, P/B), **Rentabilité** (`ProfitabilityBlock` : ROE, marge nette, croissance du CA sur un an), **Dates clés** (`KeyDatesCard variant="compact" framed`) et **Statut halal** (`HalalStatusCard framed`), chacun dans un `Panel` non agrandissable. `OverviewKPIs` est supprimé : ses six chiffres sont repris avec les mêmes sources et les mêmes formats (le P/E toujours sur `/ratios`, `check:header-pe` lit désormais `ValuationBlock.jsx`), libellés en français. Règles :
- **La carte halal n'est montée qu'une fois.** La Synthèse monte toujours Vue d'ensemble PUIS Halal (manifeste inchangé, aucune route ajoutée ni retirée) ; `HalalTab` ne garde que `IslamicFundsCard`, toujours sous la saisie du certificateur par l'ordre des écrans (`check:islamic-funds` l'épingle là).
- `framed` : la carte est déjà dans un cadre qui porte le titre ; elle ne dessine plus sa bordure ni son titre, mais garde sa **source**. Hors Synthèse (Événements › Calendrier), rien ne change.
- **Le cadre reste dans tous les états** : chargement = squelette ; les deux lectures d'un bloc en panne = une phrase ; une seule en panne = les autres chiffres restent et une ligne dit quelle case reste « — ». Les ratios AAOIFI ne sont pas servis : aucun seuil écrit dans le bloc halal.
- Tests : `tests/ficheBlocks.test.jsx` (10), sur les corps réels figés (P/E de production, dates clés EOG et RIO.L, halal jamais vérifié d'AIXA).

### Le tableau commun triable (F4-c)

Lot 3 du labo, vague 2, tâche 3. `src/components/table/DataTable.jsx`, sur `@tanstack/react-table` **9.3.1 exact** (MIT, `useTable` + `rowSortingFeature`) — **hors de `src/components/ui/`**, intouchable ici (le labo l'y mettait), importé par son chemin. Ses trois usages (positions ouvertes, `TransactionsTable`, `PerformanceTable`) passent dessus ; `ui/DataTable.jsx` reste dans le barrel, plus importé par personne. `<DataTable columns rows denseMode? sortable? />`, colonnes inchangées (`{key,label,align,render}`) plus `sortValue(row)` (défaut `row[key]`) et `sortable: false` par colonne. Règles :
- **Sans `sortable`, le DOM est l'ancien, classe par classe** (épinglé) : aucun bouton, aucun `aria-sort`, aucune icône.
- **`sortable`** : un `<button type="button">` dans le `<th>` (clic ou Entrée), `aria-sort` `none` → `ascending` → `descending` → retour à l'**ordre servi**. Nombres en ordre numérique, chaînes en `localeCompare('fr')`.
- **Une absence (`null`, `undefined`, `NaN`) reste en fin dans les deux sens, jamais lue comme 0 ; un 0 servi est une valeur et se range comme telle** (l'effet de change mesuré à 0 des lignes en euros).
- **Positions : pas de tri sur PRU, Prix actuel ni Dividendes**, en devise de cotation d'une ligne à l'autre (USD, EUR, GBp) — un tri y rangerait des pence au-dessus de dollars. Le groupement par secteur du labo n'est pas repris : `/portfolio/summary` ne sert pas le secteur ligne par ligne (besoin back).
- Tests : `tests/dataTable.test.jsx` (14), dont un sur les six positions figées de `summary_v11_2026_09_14.json`.
- **`compact` (F17, positions ouvertes seulement)** : `px-2` au lieu de `px-3`, et les valeurs ne se coupent pas (`whitespace-nowrap` sur les cellules, pas sur les en-têtes). Les phrases secondaires d'une cellule (nom de société, heure du prix, rendement du dividende) reprennent `whitespace-normal`, sinon elles élargiraient la table. Mesuré dans Chromium sur la réponse figée, avant : « 15,82 % » et « $ 131,87 » sur deux lignes à 1 440 px ; après : aucune valeur coupée et aucune colonne rognée à 1 280, 1 366, 1 440, 1 536 et 1 920 px. jsdom ne mesure aucune largeur : une colonne ajoutée à ce tableau se remesure en navigateur.

### Listes longues fenêtrées (Actualités › Marché, Portefeuille › Transactions, F4-d)

Lot 3 du labo, vague 2, tâche 4. `src/components/virtual/VirtualList.jsx`, sur `@tanstack/react-virtual` **3.14.26 exact** (MIT, non archivé, dernier commit le 2026-11-24) — **hors de `src/components/ui/`** (le labo l'y mettait), seul fichier qui importe la bibliothèque. `<VirtualList items renderItem getKey? estimateSize ariaLabel threshold=50 as='list'|'table' className? gap? height='70vh' head? colSpan? />`. Règles :
- **Jusqu'à 50 éléments, le DOM est celui d'avant** (`<ul className>` plein ; `DataTable` garde son propre rendu, épinglé par comparaison d'`innerHTML`). Au-delà : un cadre `role="region"` nommé, `tabIndex=0` (flèches, Page suivante, Fin au clavier), qui ne monte que les lignes visibles plus six de marge ; hauteur des lignes mesurée (`measureElement`), pas devinée.
- **L'ordre est celui reçu** : rien n'est trié ni filtré dans `VirtualList`. `DataTable` lui passe les lignes de SON modèle, donc le tri de F4-c reste vrai fenêtré.
- `as="table"` : un seul `<table>`, `<thead>` collé en haut du cadre (`sticky top-0 bg-bg-card`), deux lignes d'espacement `aria-hidden` (`data-virtual-spacer`) qui tiennent la hauteur. `DataTable` l'active par `virtual={{ ariaLabel, estimateSize, threshold?, height? }}`.
- Branché sur le fil du marché (`NewsPage`, 100 articles servis : 11 cartes montées dans Chromium sur la réponse figée, dernier article atteint par Fin, aucune erreur) et sur le registre des transactions (26 lignes aujourd'hui : rendu plein, inchangé). Le lien reste dans `NewsPage` (vrai `<a target rel>`, `check:news` inchangé). Le fil de la fiche (`NewsFeed`, 20 articles au plus) n'est pas branché.
- Sous jsdom rien n'est mesuré : le cadre ne monte aucune ligne (le smoke, sans back, n'en voit pas non plus). `tests/virtualList.test.jsx` (10) simule `clientHeight` (cadre) et `offsetHeight` (lignes), sur le fil figé `market_news_2026_10_04.json` et le registre figé `transactions_2026_09_07.json`.

### Initiés — lignes à zéro titre écartées (Détention › Initiés, F25)

Depuis le back `#598`, une ligne de Form 4 déclarée à 0 titre sort de `transactions` et des comptes ; `signal.n_zero_share_excluded` dit combien. `ZeroShareNote` (`SmartMoneyTab`) l'écrit sous le tableau quand le compte est > 0 ; à 0 ou absent, rien. La phrase ne dit pas que rien n'a été échangé (sur TTAN, le zéro est celui du déclarant, la vente celle d'un fonds). Fixture de la vraie route : `insiders_zero_titre_2026_11_27.json` (TTAN 16, EOG 0), `tests/initiesZeroTitre.test.jsx`.

### Initiés — lignes en double écartées (Détention › Initiés, F26)

Depuis le back `#601`, la transaction déclarée par deux dépôts Form 4 (un fonds et son administrateur) ne compte qu'une fois ; `signal.n_duplicate_excluded` dit combien de lignes sortent. `DuplicateNote` l'écrit sous celle des zéros quand le compte est > 0 ; à 0 ou absent, rien. Fixture de la vraie route : `insiders_doublons_2026_11_27.json` (TTAN 6, NAVN 18, EOG 0), `tests/initiesDoublons.test.jsx`.

### Initiés — achats par un plan écartés (Détention › Initiés, F92)

Depuis le back `#919` (D117), un achat que son dépôt attribue à un plan (achat des salariés, dividendes réinvestis) sort de `transactions` et des comptes ; `signal.n_plan_purchase_excluded` dit combien. `PlanPurchaseNote` (`SmartMoneyTab`) l'écrit sous celle des doublons quand le compte est > 0 ; à 0 ou absent, rien. **Le classement du screener (`InsiderClusterView`) ne sert pas ce compte** : relevé au MCP le 2026-12-06, `TSM` y reste en tête à 29 acheteurs, donc son texte (« seul le code P est compté ») n'a pas été modifié. Fixture de la vraie route : `insiders_plan_2026_12_06.json` (TSM 48, EOG 0), `tests/initiesPlan.test.jsx`.

### Initiés — achats à côté d'un achat de plan (Détention › Initiés, F123)

Back `#1067` (D164) : un achat SANS note dont la même déclaration attribue un autre achat du même jour à un plan reste compté (`beside_plan_purchase` par ligne, `signal.n_purchase_beside_plan`). `BesidePlanNote` (`SmartMoneyTab`) l'écrit sous la note F92, sur le nombre d'achats servis AVANT la coupe à 30 lignes (`purchaseCount`) ; chaque ligne concernée porte « à côté d'un plan » sous « Achat ». `null` = déclaration non relue, jamais « aucun » ; 0 ou champ absent : rien. Le verdict servi n'est pas touché et le classement du screener ne sert pas ce compte. Fixture de la vraie route : `insiders_voisin_plan_2026_12_13.json` (SPG 17 sur 17, EOG 0), `tests/initiesVoisinPlan.test.jsx`.

### Marchés — la séance de chaque cours, et la variation absente (F28)

Depuis le back `#638`/`#639`, chaque entrée de `/markets/indices|forex|commodities` et de `/portfolio/macro-context` porte `price_date` et, quand `percent_change` est `null`, `change_unavailable_reason`. `utils/marketSession.js` (pur) : date tranchée dans la chaîne (« Séance du 27/11 », « Séance non datée »), deux raisons traduites, un code inconnu gardé. `MissingChangeNote` nomme sous un bloc les cours sans variation. Règles : **aucune flèche sans variation** (`null >= 0` vaut vrai : l'EUR/USD en montrait une montante) ; **aucun sentiment sur zéro variation** (les bandeaux auraient dit « Risk-Off ») ; la moyenne des indices dit combien elle en compte. Le bandeau défilant ne date pas ses cours. `check:markets-session`, `tests/marketsSession.test.jsx` ; fixture de la vraie route `markets_session_2026_11_28.json` (variations retirées d'un champ réel pour des symboles nommés dans `_withheld`).

### Volume des sections du 10-K (Événements › Dépôts SEC, R47-2)

Carte en tête de `SecFilingsPane`, sur `GET /ticker/{s}/tenk-sections` (back `#543`, jeu reconstruit chaque samedi), **sa propre requête**. `utils/tenkSections.js` (pur), `components/filings/TenkSectionsCard.jsx` et `tenkSectionsLabels.js`, `npm run check:tenk-sections`, `tests/tenkSections.test.jsx`. Fixture de la vraie route sur un jeu écrit par le vrai job depuis la SEC : `gen_tenk_sections_2026_11_28.py` (« non lu » et base injoignable simulés). Règles : **un volume, jamais un contenu** (« la section a gagné X % en volume », jamais « nouveaux risques », aucune couleur) ; écarts et longueurs SERVIS ; un `null` porte sa cause ; 20-F = zéro 10-K dit avec la phrase du serveur ; titre hors du jeu (watchlist et positions seules) = phrase du serveur.

### Portefeuille › Transactions — la provenance du change de chaque ligne (F31)

La colonne « Change » lit `fx_rate_source` par `fxRateSource` (`components/portfolio/labels.js`) : `auto_bce` « BCE », `auto_cours` « cours du moment », `manual` « saisi », `auto` « auto » (lignes anciennes, source non notée), avec une explication au survol. Source absente ou inconnue : le taux seul. `check:fx-rate-source`, `tests/fxRateSource.test.jsx` ; fixture des vraies routes sur une base d'exemple, réseau réel (`gen_transactions_fx_source_2026_11_28.py`).

### Portefeuille › Transactions — les deux jambes d'un change (F33)

`FX_CONVERSION_OUT` / `FX_CONVERSION_IN` (back `#656`) : « Change — sortie » / « Change — entrée » dans le menu et le registre, mêmes cases et même garde de signe qu'un retrait (`CASH_MOVEMENTS`), une devise par ligne. Requalifier = modifier la ligne et changer le seul « Sens ». La carte Liquidités les liste à part (`fx_conversions_*` de `cash_diagnostics`), sinon la somme quitterait « Versements » et « Retraits » sans paraître ailleurs. `check:transaction`, `check:cash` ; fixture des vraies routes sur une base d'exemple (`gen_transactions_change_2026_11_28.py`). L'écran ne devine aucune paire.

### Fiche action — la prochaine date de résultats (F35)

Finnhub rend les lignes de `/earnings-calendar` de la plus lointaine à la plus ancienne : `nextEarningsRow` (`utils/tickerData.js`) prend la plus proche à venir, **le jour même compris**, comparée comme un jour et non comme un instant ; la carte de la Synthèse et Événements › Calendrier la lisent toutes deux. Jamais `data[0]`. Tout passé = aucune date. `tests/prochainsResultats.test.jsx` ; fixture de la vraie route, transport Finnhub rejoué (`gen_earnings_calendar_2026_11_28.py`).

**F36 — « aucune date » côté calendrier n'est pas « aucune date »** : Finnhub ne couvre pas les places hors États-Unis. Calendrier sans date à venir (ou en échec), `useEarningsFallback` lit `/earnings-surprises` et la carte **nomme la source** (« une seule source, non confirmée ») : la jambe yfinance de cette route et `/calendar-dates` ont le même fournisseur, ce n'est pas un recoupement. Aucune date nulle part : la phrase d'avant reste ; une lecture en échec dit « Date de résultats non lue ». `tests/prochainsResultatsHorsUS.test.jsx`, `gen_earnings_surprises_2026_11_28.py`.

**F37 — l'historique des dividendes ne dit rien de l'avenir** : côté yfinance, `/dividends-splits` rend un dict date → montant, passé seulement. Sans date à venir (ou en échec), `useTickerDividends` lit `/calendar-dates` et ne retient que `ex_dividend.is_upcoming: true` (`announcedExDividend`) : date et source nommées, **aucun montant** (la route n'en sert pas, jamais le dernier versé). Lecture en échec et aucune date : « Dividende non lu », jamais « Pas d'événements à venir ». `tests/dividendeAnnonce.test.jsx`, `gen_dividende_annonce_2026_11_28.py`.

### Fiche action — dividendes et splits non lus (F38)

`extractDividendsList` et `extractSplitsList` rendent `null` quand rien n'a été lu (route en 503, ou une seule jambe servie à `null`) et `[]` quand la source a répondu sans rien : « Dividendes non lus » / « Splits non lus » d'un côté, « Aucun dividende dans l'historique servi » / « Aucun split historique » de l'autre. Jamais « Cette société ne verse pas de dividende » : aucune réponse ne le dit. Test : `tests/dividendesNonLus.test.jsx`.

### Fiche action — surprises de résultats anciennes (F39)

Yahoo ne sert pour `RIO` que des publications de 2002 à 2008 (`RIO.L` s'arrête en 2016). `EarningsSurprisesTable` dit la période couverte et compte des « publications » (jamais des « trimestres » : RIO publie par semestre) ; quand la plus récente a plus de 18 mois (`surprisesCoverage`), **aucun Beat Rate** et une phrase dit que la source n'a rien de plus récent. Les lignes datées restent. `check:analysts`, `tests/surprisesAnciennes.test.jsx` ; fixture de la vraie route, `yfinance.Ticker` rejoué (`gen_surprises_anciennes_2026_11_28.py`).

### Marchés › IPO & splits — le « Rapport » au format français (F41)

`ratioText` (`utils/marketsSplits.js`) : virgule décimale, sept chiffres SIGNIFICATIFS (ce que le back sert depuis D74, `#678`), jamais deux décimales — 1 pour 2 975 211 s'écrit « 0,0000003361106 », ni « 0 » ni notation scientifique. La colonne « Actions : avant → après » ne change pas. `check:markets-splits` ; fixture de la vraie route `splits_calendar_2026_11_28.json` (`gen_splits_calendar_2026_11_28.py`, réseau réel).

### Comptes tels que publiés (Financiers › Tels que publiés, R34-2)

Cinquième vue de Financiers (`/actions/:s/financiers/publies`), sur `GET /ticker/{s}/presented-statements` (back `#517`, `#691`, `#692` ; jeu reconstruit le dimanche, watchlist et positions seules). `utils/presentedStatements.js` (pur), `components/fundamentals/PresentedStatementsSection.jsx` et `presentedStatementsLabels.js`, `npm run check:presented-statements`, `tests/presentedStatements.test.jsx`. Fixture de la vraie route sur un jeu écrit par le vrai job depuis la SEC : `gen_presented_statements_2026_11_29.py` (périmé et base injoignable simulés). Règles :
- **La valeur servie, jamais retournée ni convertie** ; montants en entier, `—` pour un exercice sans valeur.
- **Unités (F43, back `#698`, `rows[].units`)** : la devise du tableau est écrite au-dessus (« Montants en DKK (couronne danoise) ») ; une ligne d'une autre unité la porte (« en DKK par action », « nombre d'actions », un code inconnu recopié) ; plusieurs devises ou des colonnes qui diffèrent = écrit sur chaque ligne ou cellule. Clé absente (jeu écrit avant) ou `null` = « devise non précisée », **jamais « dollars »**.
- **`rows[].computed` (F42, back `#695`)** : la cellule porte « somme calculée » et une légende l'explique, seulement quand l'état affiché en a une. Champ absent (jeu écrit avant) : rien d'affiché, jamais « publié » ; l'en-tête ne dit plus « tels que déposés ».
- **`presented_sign: -1`** = « présentée en déduction » ; **`same_label_concepts`** = deux lignes, jamais fusionnées ; **`restated`** = « retraité » sur la cellule avec le premier chiffre publié.
- **`sign_flip: true` n'est jamais « retraité »** : « signe publié différent d'un dépôt à l'autre », au niveau de la ligne.
- Les rubriques de structure XBRL (`[Table]`, `[Axis]`, `[Member]`…) ne sont pas affichées ; les libellés restent ceux du dépôt, en anglais.

### Portefeuille › Performance — d'où vient la performance (F44)

Bloc dans la carte « Performance », sous les quatre tuiles, sur le bloc `bridge` du MÊME payload `/portfolio/performance` (forme v3, back `#727`) : aucune requête de plus. `utils/performanceBridge.js` (pur), `components/portfolio/PerformanceBridgeBlock.jsx` et `performanceBridgeLabels.js`, `npm run check:performance-bridge`, `tests/pontPerformance.test.jsx`. Fixture de la vraie route sur un portefeuille d'EXEMPLE, sources réelles (`gen_portfolio_bridge_2026_11_30.py` ; BCE muette et pont refusé simulés). Règles : **quatre TWR dans l'ordre servi, jamais une marche sans ses bornes** (`range_by_order_pp`) ; rien n'est additionné ni soustrait ; une étape inconnue = aucun tableau (un pont amputé ne retombe sur rien) ; raison inconnue = son code ; clé absente = rien ; 0 pt d'une ligne en euros reste un zéro mesuré ; le fixing BCE est à côté, il ne remplace pas le TWR ; aucune couleur de gain ou de perte. **F45 : `bridge.note` n'est pas affichée** (écrite pour la machine, elle citait `range_by_order_pp` à l'écran) ; la seule chose qu'elle portait en propre, le change yfinance de fin de journée, est le libellé `BRIDGE_FX_SOURCE`. Une `note` servie n'est pas un texte d'écran.

### Portefeuille › Performance — ce que chaque ligne a apporté face à l'indice (F46)

Bloc juste sous « D'où vient la performance », sur le bloc `active_contribution` du MÊME payload (forme v4, back `#730`) : aucune requête de plus. `utils/activeContribution.js` (pur), `components/portfolio/ActiveContributionBlock.jsx` et `activeContributionLabels.js`, `npm run check:active-contribution`, `tests/contributionEcart.test.jsx`. Fixture de la vraie route sur un portefeuille d'EXEMPLE (AIXA.DE + AIXA.F même ISIN, JNJ sans ISIN), sources réelles ; refus SIMULÉ (`gen_portfolio_contribution_2026_11_30.py`). Règles : **une contribution (Carino) n'est jamais seule**, sa différence avec Menchero est dans la colonne voisine et la pire ligne donne les deux chiffres ; **« apporté au TWR » est une colonne à part**, jamais additionnée à l'écart ; aucune ligne de total ; ordre servi ; le regroupement par ISIN est dit à côté ; `note` jamais affichée (F45) ; une méthode inconnue = aucun tableau ; aucune couleur de gain ou de perte.

### Portefeuille › Performance — les textes de la carte écrits pour l'écran (F47)

`assumptions`, `value_change.note` et `money_weighted.mirr_vs_xirr_note` citent des noms de champs, des routes et des chemins du back : ils ne sont plus recopiés. `components/portfolio/performanceAssumptionsLabels.js` porte la liste des hypothèses (formules et conventions comprises) et les deux phrases. La liste n'est montrée que si `method.formula` est celle qu'elle décrit ; sinon une phrase. `money_weighted.note` ne cite aucun champ et reste verbatim. **Une hypothèse changée au back se recopie ici à la main** : seule la formule est surveillée. `tests/textesPerformance.test.jsx`. **F48** : la source d'un taux posé du MIRR est un code (`estr`, `caller`), écrit par `rateSourceLabel` — « €STR », rien pour `caller` (« imposé par l’appelant » le dit déjà), un code inconnu tel quel.

### Portefeuille › Transactions — le titre rempli depuis l'ISIN (F49)

Dans `TransactionForm`, dès 12 caractères d'ISIN : `GET /portfolio/isin/{isin}` (back `#743`), clé `['portfolio','isin',code]`. `utils/isinTicker.js` (pur), `IsinTickerHint.jsx`, `hooks/useIsinTicker.js`, `npm run check:isin-ticker`, `tests/tickerDepuisIsin.test.jsx`. Fixture de la vraie route sur une base d'exemple (`gen_isin_ticker_2026_11_30.py`). Règles : **le titre ne se remplit que d'une opération déjà saisie** ; les cotations de l'univers sont des boutons, aucune choisie, avec la phrase servie sur les ADR ; **une frappe n'est jamais écrasée** et le titre posé par l'ISIN part quand l'ISIN change ; la clé de contrôle est jugée par la route (422 affiché avant l'envoi), jamais recalculée ; **en modification aucun refus n'est annoncé** (la route compte la ligne en cours, le back l'écarte) ; lecture en échec : la case reste libre.

### Segments et zones (Financiers › Segments et zones, R35-2)

Sixième vue de Financiers (`/actions/:s/financiers/segments`), sur `GET /ticker/{s}/revenue-segments` (back R35-1b ; jeu reconstruit le lundi, watchlist et positions seules, un exercice par appel). `utils/revenueSegments.js` (pur), `components/fundamentals/RevenueSegmentsSection.jsx` et `revenueSegmentsLabels.js`, hook `useTickerRevenueSegments.js` (`keepPreviousData` : la vue est montée par titre, `key`), `npm run check:revenue-segments`, `tests/revenueSegments.test.jsx`. Fixture de la vraie route sur un jeu écrit par le vrai job depuis la SEC : `gen_revenue_segments_2026_11_30.py` (périmé et base injoignable simulés) ; TMDX et MPWR recoupés au MCP de production le même jour. Règles :
- **Aucune somme, aucune part, aucun tri** : les lignes se recouvrent (TMDX : le segment seul reprend le total des deux zones ; NVO publie des zones imbriquées). Un tableau par combinaison d'axes, dans l'ordre du dépôt.
- **Le code technique est écrit sous chaque nom** (le libellé du dépôt peut être faux) ; la classe d'axe vient de `axes`, jamais du libellé.
- **Les lignes au-delà de deux dimensions sont comptées** (`not_listed`) et demandées par « Tout afficher » (`max_dimensions=10`).
- **Quatre absences** : dépôt lu sans découpage (`covered: false`, un zéro lu), titre hors du jeu (phrase du serveur), base injoignable, hors SEC (404).

### Communiqués 6-K (Événements › Calendrier, R45-2)

Carte montée au défilement sous la frise (`<LazySection id="calendar-foreign-reports">`), sur le bloc `foreign_reports` de `GET /ticker/{s}/earnings-documents` (back `#536`, jeu relu le mardi, watchlist et positions seules). `utils/foreignReports.js` (pur), `components/calendar/ForeignReportsCard.jsx` et `foreignReportsLabels.js`, hook `useTickerForeignReports.js`, `npm run check:foreign-reports`, `tests/foreignReports.test.jsx`. Fixture de la vraie route sur un jeu écrit par le vrai job depuis la SEC : `gen_foreign_reports_2026_12_01.py` (retard et base injoignable simulés) ; RIO recoupé au MCP de production le même jour. Règles : **le sujet n'est jamais deviné** (« sujet non extrait », lien vers le document) ; un zéro lu dit « Aucun 6-K déposé depuis … », une absence dit « Non relu » ; `subject_detail` et `zero_meaning` sont écrits pour la machine, jamais affichés ; ordre servi, comptes servis ; cinq dépôts, puis « Voir les N » (`foreign_limit=200`). Le texte des communiqués 10-Q/10-K et le MD&A de la même route n'ont toujours pas d'écran.

### Macro — élan 3 mois contre 12 mois (F50)

Bloc `MomentumBlock` sur les tuiles « Emplois non agricoles » et « Production industrielle » (Cycle et récession) et sur la carte « Ventes de détail US », sur `momentum_3m_vs_12m` (back `#780`) : aucune requête de plus. `utils/macroMomentum.js` (pur), `components/macro/momentumLabels.js`, `npm run check:macro-momentum`, `tests/macroMomentum.test.jsx`. Fixture des vraies routes : `gen_macro_momentum_2026_12_01.py`. Règles : écart et rythmes SERVIS, jamais recalculés ; une seule teinte, aucune étiquette ni couleur de gain ; un mois manquant dit sa raison ; la `note` des ventes (dollars courants) est affichée telle quelle ; clé absente = rien.

### Ligne du jour sans cours (F56)

Yahoo sert parfois une ligne OHLCV sans aucun prix, volume compris (6525.T le 2026-12-01). `closedRows` (`utils/technicalIndicators.js`) est le filtre : la performance par période et la couleur de la courbe de la Synthèse partent des seules lignes AVEC clôture, rien n'est reporté. Quand la dernière ligne servie est sans cours, `PerformanceTable` dit la date de la clôture utilisée. Fixture de la vraie route : `gen_ohlcv_sans_cours_2026_12_01.py` ; `tests/ligneSansCours.test.jsx`.

**F57 — « 1 jour »** va de la clôture précédente à la dernière ligne avec clôture, jamais d'une fenêtre de 24 h (elle comparait la dernière ligne à elle-même). Les deux dates sont écrites sous le libellé, suivies de « (séance en cours) » quand `partial_candles.last` nomme la ligne de fin (enveloppe lue sur la même requête). Les autres périodes sont inchangées. `gen_ohlcv_un_jour_2026_12_01.py` ; `tests/ligneUnJour.test.jsx`.

### Défauts de livraison (Détention › Vente à découvert, R40-2)

Carte montée au défilement sous les positions courtes (`<LazySection id="smart-money-fails-to-deliver">`), sur `GET /ticker/{s}/fails-to-deliver` (back R40-1b, jeu reconstruit le mercredi, watchlist et positions seules), **sa propre requête**. `utils/failsToDeliver.js` (pur), `components/smart-money/FailsToDeliverCard.jsx` et `failsToDeliverLabels.js`, hook `useTickerFailsToDeliver.js`, `npm run check:fails-to-deliver`, `tests/failsToDeliver.test.jsx`. Fixture de la vraie route sur un jeu écrit par le vrai job depuis la SEC : `gen_fails_to_deliver_2026_12_03.py` (périmé et base injoignable simulés) ; RS recoupé au MCP de production le même jour. Règles : **un solde, ni un flux ni une position à découvert** ; les deux avertissements de la SEC rendus tels quels ; un `0` se lit « aucune ligne publiée » (zéro cité), deux CUSIP le même jour (PSQH, 13/07/2026) restent côte à côte, jamais additionnés ; ordre servi, dix dernières dates avec une ligne, puis toutes à la demande ; hors US, refus avec la phrase du serveur ; aucun signal, aucune couleur. `zero_meaning` cite un nom de champ : l'écran écrit sa propre phrase.

### Macro › Séries — chercher une série FRED par mots (F59)

Bloc en tête de `/macro/series`, `components/macro/series/SeriesSearch.jsx`, sur `GET /macro/us/series/search?q=` (back R27-1 `#845`, 200 avec `source: "none"` quand rien n'a été lu). `utils/seriesSearch.js` (pur), hook `useMacroSeriesSearch.js` (5 min, une source muette n'est pas gardée), `npm run check:macro-series-search`, `tests/macroSeriesSearch.test.jsx`. Fixture de la vraie route rejouant le gel FRED du back (`gen_macro_series_search_2026_12_04.py` ; refus FRED simulé), « WTI crude oil price » recoupé au MCP de production le même jour. Règles : **la question part à la demande**, jamais à la frappe, et rien à l'affichage ; ordre de FRED, jamais retrié ; **un lien seulement quand `series_key` est au menu figé** (sinon `parseSeriesSearch` retomberait sur le CPI en silence) ; titres et unités restent en anglais ; `count`, `returned` et le compte des séries sans observation depuis deux ans sont SERVIS ; zéro résultat et source muette sont deux phrases ; la `note` du back (écrite pour la machine) n'est pas affichée. `measure-route-coverage.mjs` : une route écrite en toutes lettres l'emporte désormais sur un gabarit `{…}`.

### Portefeuille — de quel jour date le cours de l'indice (F61)

Une ligne sous les trois taux de `PerformanceHeader`, sur les champs `benchmark.last_price_*` et `session_check` de `/portfolio/benchmark` (forme v4, back D91-1) : aucune requête de plus. `utils/benchmarkPriceDate.js` (pur), `tests/dateCoursIndice.test.jsx` (`check:unit`). Fixture de la vraie route sur un portefeuille d'EXEMPLE, sources réelles, variantes d'`ISDW.L` SIMULÉES : `gen_benchmark_date_2026_12_05.py`. Règles : cotation officielle = « cotation officielle de HH:MM UTC, la clôture n'est pas encore publiée », heure tranchée dans l'ISO ; `close_behind === true` nomme Londres et la séance manquante ; un férié n'ajoute rien ; `null` se dit « non vérifié » ; avant la v4, rien. Sous la courbe, la phrase des reports ne met plus un retard sur le seul calendrier.

### Portefeuille › Performance — quelle séance attend sa clôture (F62)

Sous les quatre tuiles de la carte « Performance », sur le bloc `session_check` du MÊME payload `/portfolio/performance` (forme v5, back D91-2) : aucune requête de plus. `utils/performanceSession.js` (pur), `tests/seancePerformance.test.jsx` (`check:unit`). Fixture de la vraie route sur un portefeuille d'EXEMPLE, sources réelles, variantes de la dernière séance SIMULÉES : `gen_performance_session_2026_12_05.py`. Règles : séance exclue = « Performance arrêtée au … : la séance du … attend la clôture de : … » (tickers servis, « l'indice »), ordre servi ; sans `settled_session`, aucune date d'arrêt ; `complete: true` n'ajoute rien ; `null` dit « non vérifié » pour les places nommées ; avant la v5, rien.

### Rapports et communiqués 10-Q / 10-K (Événements › Calendrier, F63)

Carte montée au défilement sous les deux cartes « prochain » (`<LazySection id="calendar-earnings-documents">`), sur `GET /ticker/{s}/earnings-documents` : **la même requête et la même clé que la carte des 6-K** (`useTickerForeignReports`). Le texte d'un document (`accession` + `document=release|mdna` + `part`) ne se lit **qu'au clic** (`useTickerEarningsDocument`, `fetchTickerEarningsDocument` à 30 s : le back lit la SEC jusqu'à 18 s avant son 503, `retry: 0`). `utils/earningsDocuments.js` (pur), `components/calendar/EarningsDocumentsCard.jsx` et `earningsDocumentsLabels.js`, `npm run check:earnings-documents`, `tests/earningsDocuments.test.jsx`. Fixture de la vraie route (`gen_earnings_documents_2026_12_05.py`, textes coupés à 1 500 caractères ; document illisible simulé). Règles : **un 2.02 déposé après le dernier rapport n'est jamais appelé « communiqué »** (bloc à part, daté) ; `has_item_901 === false` = aucune lecture offerte ; les `other_item_202` sont datés sans lecture (la route les refuse en 404) ; texte tel que servi, jamais coupé ni résumé, en parties, avec le lien EDGAR ; `text: null` dit sa raison et `error_class` ; déposant étranger = une phrase qui renvoie aux 6-K. **Mesuré le 2026-12-05 : le MD&A de TTAN et de TMDX sort `document_unreadable` (`AttributeError`) en production** — l'écran le dit, le défaut est au back.

### Portefeuille › Risque — quelle ligne attend sa clôture (F64)

Sous la bannière de volatilité de la carte « Risque » et dans l'encadré de tête des stress, sur le bloc `session_check` des MÊMES payloads `/portfolio/risk` et `/portfolio/stress/historical` (back D90-1 et D90-2) : aucune requête de plus. `utils/sessionClose.js` (pur, `sessionCloseLines(check, sujet)`, à reprendre pour la fiche en F65), rendu `components/portfolio/SessionCloseLines.jsx`, `tests/clotureManquanteRisque.test.jsx` (`check:unit`). Fixture des deux vraies routes sur un portefeuille d'EXEMPLE, sources réelles, variantes de la dernière séance d'`AIXA.DE` SIMULÉES : `gen_risk_session_2026_12_05.py`. Règles : une phrase par date de clôture, tickers dans l'ordre servi ; **la séance de la clé n'est jamais dite « la clôture manquante »** (la place a coté APRÈS la dernière clôture, pas forcément ce jour-là) ; `complete: true` ou bloc absent n'ajoutent rien ; une ligne non jugée dit « non vérifié » avec son motif, un code inconnu reste écrit.

### Fiche action › Risque — quelle clôture manque (F65)

Sur le bloc `session_check` de `/volatility`, `/risk-metrics` et `/volatility-cones` (back D90-3) : aucune requête de plus. Les trois normalisations (`extractVolatility`, `riskMetricsView`, `volatilityConesView`) passent par `sessionCloseLines` (F64) et rendent `sessionLines`, écrites par `SessionCloseLines` dans la carte GARCH, sous le bandeau de l'indice et au-dessus du tableau des cônes. `/risk-metrics` juge aussi l'INDICE, qui peut être seul en retard. Place sans calendrier (`6525.T`, `^N225`) = « non vérifié » ; un refus 404 de la GARCH ne porte pas le bloc. Fixture des trois vraies routes, variantes de la dernière séance SIMULÉES : `gen_ticker_session_2026_12_05.py` ; `tests/clotureManquanteFiche.test.jsx` (`check:unit`).

### Portefeuille › Watchlist — le P/E vide d'une société en perte (F69)

`non_positive_earnings` (back `#874`, `shape_version` v3) a sa phrase au survol de la case PER (`METRIC_UNAVAILABLE_REASONS`, `utils/watchlistMetrics.js`) ; avant, « raison non servie ». Fixture de la vraie route sur une base d'exemple : `watchlist_metrics_pe_2026_12_05.json` (`gen_watchlist_metrics_pe_2026_12_05.py`), lue par `check:watchlist-metrics`.

### Valorisation — les deux capitalisations (F122, remplace F72)

`CapitalisationCheck.jsx`, au-dessus des bandes, sur `current.market_cap_check` de `/valuation-bands` (back D163, `#1064`) : notre valeur en bourse (actions, date du dépôt, date du cours) et celle de la cotation (source, heure tranchée dans l'ISO), pour **toutes** les bases d'actions, puis le rapport **servi, au même cours**, et la phrase « les multiples de cette page sont calculés sur la première ». `ratio: null` montre sa raison en français (`MARKET_CAP_REASONS`), jamais « d'accord ». Ni alerte, ni couleur, ni seuil : la mesure du back n'en a retenu aucun, et le rapport ne dit pas lequel des deux montants se trompe (EG 2,01, NAVN 0,37 le 11/12). Une capitalisation cotée en sous-unité (GBp) n'a aucune unité. Plus de requête `/quote` dans cette vue. Vue Pairs : `peers.market_cap_checks` de `/relative-valuation`, l'émetteur puis chaque pair, sous le tableau. Champ absent : rien. Fixture des vraies routes `ecart_capitalisation_2026_12_13.json` (`gen_ecart_capitalisation_2026_12_13.py` : EG, NAVN, BSX sans valeur de notre côté), `tests/ecartCapitalisation.test.jsx` (`check:unit`).

### Analystes › Estimations — croissance partie d'une perte (F73)

Dans « Croissance attendue du BPA », quand `base_not_positive === true` (back D100), la cellule du titre montre « — » sans couleur, la raison et `BPA : base → prévision` à quatre décimales, dans `eps_currency` (nu si `null`) ; l'indice reste. La phrase suit la période (`GROWTH_LOSS_REASONS`) : sur `+1y` la base est la **prévision** de l'exercice en cours, jamais « l'an passé » ; une base à zéro n'est pas une « perte ». Base non lue ou serveur d'avant D100 : rien ne change. Fixture de la vraie route `growth_perte_2026_12_05.json` (`gen_growth_perte_2026_12_05.py`), `check:analysts`, `tests/croissanceDepuisPerte.test.jsx`.

### Exclusions — lue ne veut pas dire relue (F74)

Sous la phrase de couverture de « Vérifier des titres », sur `coverage.sources_not_reverified` du MÊME payload `/exclusions/check` (back D101) : aucune requête de plus. `notReverifiedLines` (`utils/exclusions.js`) écrit une phrase par source SERVIE, dans l'ordre servi (nom, date de dernière vérification, âge servi, « sa dernière liste lue reste celle utilisée ») ; sans date, « inconnue », jamais un âge. Liste vide ou clé absente (serveur d'avant D101) = rien ; `null` = « le serveur ne dit pas », jamais « toutes relues ». Aucun seuil recopié, aucune couleur. Fixture de la vraie route sur la base d'exemple `exclusions_relecture_2026_12_05.json` (`gen_exclusions_relecture_2026_12_05.py`), `check:exclusions`, `tests/exclusionsNonRelues.test.jsx`.

### Initiés — sur quelle capitalisation les ventes sont rapportées (F75)

Sous « Ventes / capitalisation » (en « points de base », plus « bps »), `InsiderStatsCard` écrit la capitalisation SERVIE (`signal.market_cap_usd`, en dollars par le nom du champ), sa source et sa date (back D102) : `utils/insiderMarketCap.js`. FMP, la voie de la production, ne date rien : « date non donnée par la source » ; le repli yfinance est daté, « UTC » écrit seulement sur un décalage nul. Serveur d'avant D102 : le montant seul. Aucun rapport recalculé, aucune couleur. Fixtures : `insiders_capitalisation_2026_12_05.json` (`gen_insiders_capitalisation_2026_12_05.py`, vraie route, NAVN) et `insiders_capitalisation_prod_2026_12_05.json` (bloc servi en production) ; `tests/initiesCapitalisation.test.jsx` (`check:unit`).

### Marchés — la cotation du samedi écartée (F76)

`change_unavailable_reason: "weekend_quote_discarded"` (back D103) s'écrit en français (`CHANGE_REASONS`), et `DiscardedQuoteNote` (sous les tableaux, via `MissingChangeNote`, et sous la paire de référence) nomme chaque point écarté avec son cours servi, puis d'où vient le cours affiché (`discarded_quote.replaced_by` : barre d'une heure du vendredi, ou dernière ligne quotidienne de semaine ; code inconnu gardé, absent = aucune phrase). Champ absent : rien. `ForexTable` écrit désormais la paire (« EUR/JPY ») et non le code Yahoo que le back sert sous `name`, qui écrasait le libellé. Fixture : `markets_weekend_2026_12_05.json` (`gen_markets_weekend_2026_12_05.py`, vraie route lancée un samedi), `check:markets-session` et `tests/marketsSession.test.jsx`.

### Marchés — une cotation écartée n'est pas forcément du samedi (F91)

Depuis D112 (dimanche avant 17 h à New York) et D115 (vendredi à partir de 17 h à New York), `weekend_quote_discarded` vise trois jours ; la phrase de F76 disait « datée d'un samedi », fausse le 06/12 sur 3 points écartés sur 8 (`EUR/USD` et `EUR/GBP` du vendredi 04/12, `GBP/USD` du dimanche 06/12). `CHANGE_REASONS` dit désormais « cotation publiée marché fermé (du vendredi 17 h au dimanche 17 h à New York) » et `DiscardedQuoteNote` « Point daté du JJ/MM, publié marché fermé, écarté » : un vendredi est un jour de séance, la date seule ne dit pas pourquoi le point tombe. Fixture de la vraie route lue un dimanche avant la réouverture : `markets_fermeture_2026_12_06.json` (`gen_markets_fermeture_2026_12_06.py`, sort en 3 si les points écartés ne couvrent pas deux jours dont un hors samedi), `check:markets-session` et `tests/marketsSession.test.jsx`.

### Marchés › IPO — une liste vide n'est pas « aucune introduction » (F77)

Sur une liste vide de Finnhub, l'écran dit que Finnhub n'en liste aucune et que ce n'est pas la preuve qu'aucune n'est prévue (back D104-0 : la liste vide n'est établie ni vraie ni fausse). Sur `source: "none"`, `ipoUnavailableSentence` (`utils/ipoCalendar.js`) lit `unavailable_reason` (`client_missing`, `source_unavailable`, `unexpected_shape`) ; raison absente = la phrase d'avant, raison inconnue = son code ; `received_keys` n'est jamais affiché. Fixture de la vraie route, seul le transport HTTP de Finnhub remplacé : `ipo_calendar_2026_12_05.json` (`gen_ipo_calendar_2026_12_05.py`), `check:shown-routes`, `tests/introductionsListeVide.test.jsx`.

### Marchés › Devises — sur quoi reposent les performances (F78)

`closes_basis` (back D105) s'écrit sous la paire de référence (plage 52 semaines) et sous « Toutes les paires » (5 j, 1 m, plage, tendance) : `closesBasisGroups` (`utils/marketSession.js`), `components/markets/forex/ClosesBasisNote.jsx`. `fx_daily_bar_near_open` est un avertissement (ambre, pas une teinte de gain) ; les paires sont nommées quand la base ne vaut pas pour toutes ; base absente : rien ; code inconnu : écrit tel quel. Fixture de la vraie route, `forex_base_2026_12_05.json` (`gen_forex_base_2026_12_05.py` ; barres d'une heure rendues vides pour le repli), `check:markets-session` et `tests/marketsSession.test.jsx`.

### Marchés › Matières premières — le contrat suivi (F93)

Depuis D118, courbe, performances et plage d'un an sont celles du contrat à terme coté (`closes_basis: "listed_contract"`, `futures_contract` : `symbol`, `expires`), pas de la série continue `…=F` qui change d'échéance sans raccord (gaz naturel depuis janvier : −0,9 % sur la série, −22,9 % sur son contrat, lu le 06/12). Chaque carte écrit « Contrat NGF27.NYM, échéance le 29/12/2026 » (`futuresContractLine`, `utils/marketSession.js`) ; contrat non établi (`futures_contract_unavailable`, performances `null`, courbe vide — contrat non lu, ou source qui en nomme un et en cote un autre, back D148) : « Contrat coté non établi », en ambre, et la note dit que la source ne dit pas de façon fiable quel contrat elle cote (F110, `commodities_desaccord_2026_12_11.json`) ; champ absent : rien ; échéance absente : « échéance non servie ». Sous les cartes, `ClosesBasisNote` (le même que F78) dit sur quoi reposent la courbe, « Depuis janvier » (anciennement « YTD ») et « 52 sem ». Fixture de la vraie route : `commodities_contrat_2026_12_06.json` (`gen_commodities_contrat_2026_12_06.py` ; contrat rendu illisible pour le repli), `check:markets-session` et `tests/marketsSession.test.jsx`.

### Marchés — contre quoi la variation du jour est calculée (F94)

`change_basis` (back D120, D126) s'écrit sous les tableaux Indices et Devises et sous les cartes Matières premières : `changeBasisGroups` (`utils/marketSession.js`, table `CHANGE_BASES`), `components/markets/shared/ChangeBasisNote.jsx`. `previous_close` (la veille officielle) ne donne aucune phrase ; `yahoo_change_percent` (la veille de Yahoo est le cours lui-même : pourcentage publié par Yahoo, veille déduite) et `previous_daily_row` (la place attend son premier cours : dernière séance cotée contre la ligne quotidienne d'avant) nomment leurs lignes ; code inconnu écrit tel quel ; base absente ou variation absente (elle a déjà sa raison) : rien. Aucune teinte. Fixture des trois vraies routes lue le lundi 07/12 vers 04:50 UTC, en séance d'Asie : `markets_base_2026_12_07.json` (`gen_markets_base_2026_12_07.py`, sort en 3 si tout est en `previous_close`) — 31 lignes sur 32 contre la veille, USD/CAD seule en `yahoo_change_percent` ; `previous_daily_row` n'est exercée que sur une ligne dérivée. `check:markets-session` et `tests/marketsSession.test.jsx`.

### Fiche d'une paire de change — la « clôture » des bougies (F79)

Sur un symbole en `=X`, `/ticker/{s}/ohlcv` sert `closes_basis` ou `closes_basis_unavailable_reason` (back D106). `fxClosesNote` (`utils/fxCloses.js`) en fait un avertissement, écrit par `components/prices/FxClosesNote.jsx` sous la courbe de la Synthèse, sous le graphique des cours (bougies quotidiennes seules, pas en 1 h / 4 h) et sous la table des performances ; même requête que les bougies. Champ absent : rien ; code inconnu : écrit tel quel. Les moyennes et indicateurs de `/technicals` ne sont pas visés. Fixture de la vraie route, `ohlcv_change_2026_12_05.json` (`gen_ohlcv_change_2026_12_05.py`), `tests/changeBougies.test.jsx`.

### Marchés — les bandeaux comptent, ils ne jugent pas (F80)

Indices et Matières premières : la case de comptage écrit « N hausses · N baisses », puis les inchangées et les lignes sans variation (`utils/dayCounts.js`, pur). Aucun qualificatif, seuil, teinte de gain ou de perte ni fond coloré : les anciens libellés sortaient de la seule part de hausses, avec des seuils sans mesure (au 04/12/2026 : 3 indices sur 12, 1 matière première sur 9). Zéro ligne lisible = « — » ; un zéro mesuré n'est pas une hausse. « Meilleur du jour » prend la couleur de son signe. `check:markets-session` et `tests/marketsSession.test.jsx`, sur la fixture de F28.

### Macro › Situation — le bandeau mesure, il ne qualifie pas (F81)

Quatre cartes (`utils/macroSituation.js`, pur) : taux BCE et Fed Funds avec leur date et `change_1y_abs` servi (en points), inflation zone euro avec son écart en points à la cible de 2 % (seule soustraction du front), écart 10 ans − 2 ans en points avec son seul signe (négatif = courbe inversée). Ni qualificatif, ni borne, ni teinte : les anciennes bornes 4 % / 2 %, communes aux deux banques, rendaient « Neutre » pour 2,50 % comme pour 3,88 % (servis le 06/12/2026). Valeur absente = « — » sans ligne. `check:macro-situation` et `tests/macroSituation.test.jsx`, sur `macro_dashboards_2026_09_17.json`.

### Valorisation — dette / fonds propres : l'unité se lit sur la clé (F82)

`extractRatios` rend `debtEquity` en RATIO : `debtEquityRatio` tel quel, `debtToEquity` (yfinance, toujours un pourcentage) divisé par 100. Ne jamais deviner une unité sur la valeur : « au-dessus de 5 on divise » affichait 2,88 sur TTAN pour 0,03. `check:dette-fonds-propres`, fixture de la vraie route `ratios_dette_2026_12_06.json`.

### Valorisation et barres de position — aucune couleur à seuil (F83)

Les cartes des multiples n'ont plus de teinte sur un NIVEAU (PEG, ROE, marge nette, dette, current ratio, rendement) : aucune de leurs bornes n'avait de source. Seul le signe d'une variation colore, par `signTone` (`utils/signTone.js`) ; zéro et absence restent nus. `PositionBar` (Marchés) a une seule teinte (`semantic-premium`) : la position est portée par la longueur et le repère. `check:couleurs-sans-source`, `tests/couleursSansSource.test.jsx`.

### Valorisation — la carte Dividendes (F84)

`computeDividendStats` passe par `extractDividendsList`, qui lit les deux formes (liste FMP, dictionnaire Yahoo). La croissance sur 5 ans compare les totaux versés de deux années civiles TERMINÉES, écrits sous la case (EOG : 1,41 $ en 2020, 3,95 $ en 2025, +22,8 %/an ; avec l'année en cours en arrivée, -14,2 %) ; année de départ égale à la première de l'historique, ou une des deux sans versement : « — » et sa raison. L'année en cours sans versement n'interrompt pas la série ; zéro année se dit « 0 an ». `check:dividendes-valorisation`, `tests/dividendesValorisation.test.jsx`, fixture des vraies routes `dividendes_valorisation_2026_12_06.json`.

### Fiche — les dividendes comparés au jour, et à un an (F165)

Audit d'affichage du 25/12 (Z2-2, Z6-1, Z6-3, Z6-4, Z6-5, Z2-1, Z5-6). `utils/dividendCalendar.js` (pur) porte toutes les règles ; `DividendHistoryTable`, `NextDividendCard`, `EventsTimeline`, `extractNextDividend` (Synthèse) et `computeDividendStats` (Valorisation) le lisent. Règles :
- **Tout se compare au JOUR** (`todayOf`, `dayOf`, `daysFrom`), jamais à l'instant : `new Date('2026-12-01')` est minuit UTC, donc « passé » dès 01 h à Paris, et un détachement du jour sortait de la carte et de la frise. Le jour même compte comme à venir (« aujourd’hui »).
- **« Δ sur un an » compare au versement détaché un an plus tôt, à 45 jours près** (`yearAgoComparison`), jamais au versement précédent : RIO comparait son solde d'août 2026 (2,11 $) à son acompte de mars (−16,9 %) au lieu du solde d'août 2025 (1,48 $, +42,6 %). Sans pendant dans la fenêtre (exceptionnel, historique trop court), « — ». La date et le montant comparés sont au survol.
- **« Versé » seulement après la date de versement servie** (`paymentStatus`) ; entre les deux, « Détaché, versement le … » ; Yahoo ne sert aucune date de versement : « date de versement non servie par la source ». Le titre dit « Dernier dividende détaché ».
- **Le prochain est le PLUS PROCHE à venir** (`nextExDividend`), jamais le premier d'une liste du plus récent au plus ancien ; un dividende annoncé (date future, FMP) n'est jamais « le dernier » de la carte Dividendes de Valorisation (`computeDividendStats` ne garde que les détachés).
- **La frise place chaque détachement ET chaque versement sur sa propre date** (`dividendTimelineEvents`) : un versement dont le détachement est passé y reste.
- **`adjDividend` avant `dividend`** dans `extractDividendsList` : le brut d'avant une division fausserait la comparaison et la croissance ; Yahoo sert déjà des montants ajustés, la note sous l'historique le dit.
- Fréquence FMP traduite (`DIVIDEND_FREQUENCIES`), code inconnu tu.
`check:dividendes-fiche`, `tests/dividendesFiche.test.jsx` ; fixture de la vraie route (RIO, EOG, O) et du MCP de production (KO, seule forme FMP), une division DÉRIVÉE : `gen_dividendes_fiche_2026_12_27.py`.

### Positions courtes — la variation sans teinte (F85)

La variation des ventes à découvert (carte et graphique de Détention › Vente à découvert) garde la couleur du texte : une hausse sortait en rouge et une baisse en vert, un jugement sans source. Le sens est porté par la flèche et le signe. La rupture de série est un avertissement (ambre, trait de repère neutre), pas une perte. `check:couleurs-sans-source`, `tests/ventesADecouvertSansTeinte.test.jsx`, fixture de la vraie route `short_interest_teintes_2026_12_06.json` (`gen_short_interest_teintes_2026_12_06.py` : TMDX, EOG, GORO).

### Surprises de résultats — le taux sans teinte, en français (F89)

Le taux de publications au-dessus de l'attendu (Analystes › Historique) passait au vert au-dessus de 75 % et au rouge sous 50 % : bornes sans source. Il garde la couleur du texte et se lit « Taux de résultats au-dessus de l’attendu : 91,7 % sur 12 publications comparables » (`beatRateSample`, `utils/tickerData.js` : un publié ET un attendu, le dénominateur du taux ; fixture EOG, 11 sur 12 — la ligne à venir est déjà écartée par l'extracteur). En-têtes : « BPA attendu / publié », « CA attendu / publié », « Historique des résultats ». La teinte du signe de la surprise par ligne reste (c'est un signe, pas un seuil). `check:couleurs-sans-source` (section 6) et `tests/tauxSurprisesSansTeinte.test.jsx`, sur la fixture de F39 (vraie route, EOG).

### Institutions détentrices — la variation sans teinte (F90)

« Variation QoQ » de l'agrégat institutionnel (Détention › Institutions) passait au vert à la hausse et au rouge à la baisse. Or la variation brute dérive vers le haut d'un trimestre à l'autre (médiane +3,37 %) : une hausse sous la médiane sortait verte sans être une hausse du point de vue de la source. Le compte garde la couleur du texte, avec sa flèche et son signe ; le verdict `BREADTH_*` et la dérive médiane restent sur la carte breadth. `InsiderStatsCard` (`netClass`, montant net en dollars) n'est pas touchée : un signe de montant n'est pas un compte. `check:couleurs-sans-source` (section 7) et `tests/institutionsDetentricesSansTeinte.test.jsx`, fixture de la vraie route `holders_tmdx_2026_12_06.json` (TMDX : 415 contre 429, -14).

### État de séance — traduit mot pour mot partout (F96)

`utils/marketState.js` porte la seule table des six codes de `marketState` (`PREPRE` « avant pré-ouverture », `PRE`, `REGULAR` « en séance », `POST` « après-bourse », `POSTPOST` « hors séance », `CLOSED` « place fermée ») ; `components/portfolio/labels.js` la ré-exporte. Le Portefeuille (`marketStateLabel` : code inconnu → rien), la colonne « État de séance » de la Watchlist (`sessionCell`) et la note du cours de la fiche synthèse (« état de séance : … ») la lisent ; ces deux derniers passent par `marketStateText` : code inconnu écrit tel quel, jamais effacé. Traduire mot pour mot n'est pas juger : jamais de résumé en « ouvert / fermé » (le refus de R21-2), aucune couleur, l'heure UTC inchangée ; la cellule garde le code en `value`. Avant, les deux écrans écrivaient le code anglais (au MCP le 07/12 : 6 titres suivis sur 7 en `PREPRE`). `check:watchlist-session` et `check:tear-sheet`, sur les fixtures des vraies routes de R21-2 et F24.

### Marchés › Mouvements — de quelle séance sont les hausses et les baisses (F97)

Sur `read_at`, `sessions`, `rows_without_session_date` et, par ligne, `session_date`, `session_date_missing_reason` et `market_state` du MÊME payload `/markets/movers` (back D130 `#946`) : aucune requête de plus. Lu au MCP le lundi 07/12 avant l'ouverture : les « hausses du jour » étaient celles du vendredi 04/12 (TTAN à +8,08 %), sans aucune date à l'écran. `sessionLines` (`utils/marketsMovers.js`) donne un titre et des détails, rendus en tête de l'onglet (`SessionBox`) et de chaque colonne de la bande. Règles : **la date est celle SERVIE, tranchée dans la chaîne** — aucune horloge du navigateur (le check cherche `new Date`, `Date.now`, `toLocale`, `Intl.DateTimeFormat`) ; plusieurs séances = « Plusieurs séances dans cet écran : … (N lignes) », dans l'ordre servi, et une colonne « Séance » par ligne (de même s'il y a des lignes sans date) ; date absente = nombre et raison traduite, code inconnu gardé ; serveur d'avant D130 = « Date de la séance non servie », jamais supposée du jour ; état de séance par `marketStateText` (F96), compté, « non servi » pour un état absent, aucune couleur ; la bande compte les séances de SES cinq lignes (dans l'ordre de `sessions`, aucun tri). « du jour » devient « de la séance » (colonnes, filtre, bande, sous-onglet). Fixture de la vraie route lue le 07/12 à 10:18 UTC : `markets_movers_seance_2026_12_07.json` (`gen_markets_movers_seance_2026_12_07.py` ; deux séances, dates absentes et forme d'avant D130 DÉRIVÉES de réponses réelles). `check:markets-movers` (97 → 124 vérifications), `tests/mouvementsSeance.test.jsx`.

### Accueil et Portefeuille — la performance compte aussi les lignes vendues (F98)

Sur `totals.all_lines` du MÊME payload `/portfolio/summary` (back D131 `#949`, `v15`) : aucune requête de plus. L'accueil (« Performance totale depuis l'origine ») et la carte « P&L total » affichaient `totals.total_pnl_eur`, qui ne compte que les lignes OUVERTES (+42,67 € contre +37,76 € toutes lignes, mesuré le 07/12). `allLinesView` (`utils/allLines.js`) et `AllLinesDetails` servent les deux écrans. Règles : rien n'est additionné, les deux parts (détenues, vendues) sont celles servies ; la base du pourcentage est écrite (« du total acheté »), parce que ce n'est pas l'« Investi total » voisin ; `null` → « — » et sa raison traduite, code inconnu → « Non calculé. » ; `lines_with_unrecorded_dividends` nommées ; **serveur d'avant `v15` = « Non servi », jamais l'ancien total sous ce libellé**. Le « Détail du P&L » et les « Positions clôturées » de l'accueil gardent `realized_pnl_eur`, converti au change du jour : une note le dit sur chacun, en `v15` seulement (D132 change ce champ). Fixture de la vraie route sur des opérations d'exemple : `summary_toutes_lignes_2026_12_07.json` (`gen_summary_toutes_lignes_2026_12_07.py` ; la forme d'avant D131 DÉRIVÉE). `check:toutes-lignes`, `tests/toutesLignes.test.jsx`.

### Portefeuille — le réalisé au change de chaque opération (F99)

Sur `shape_version`, `totals.realized_pnl_eur` et, par ligne OUVERTE, `realized_pnl_eur` du MÊME payload `/portfolio/summary` (back D132 `#951`, `v16`) : aucune requête de plus. Jusqu'à `v15` le réalisé était converti au change du jour de la lecture ; depuis `v16` chaque opération est au change enregistré avec elle, et une ligne allégée garde le résultat de ses ventes (compté dans le total, absent de `total_pnl_eur` de la ligne). `realizedView` / `openLineRealizedText` (`utils/realizedPnl.js`) et `RealizedNotes` servent la Synthèse (« Détail du P&L », colonne « P&L total € » des positions) et les « Positions clôturées » de l'accueil. Règles : la règle de change est dite selon la forme (`v16`+ « Au change enregistré avec chaque opération, hors dividendes. », avant « Converti au change du jour de la lecture… », forme illisible = rien) ; `null` en `v16` = « Non calculé : une vente n’a pas de taux de change enregistré. », jamais 0 ; les lignes détenues dont une vente est comptée sont nommées avec leur montant servi, et la cellule dit « Déjà vendu : …, hors de ce montant » **même quand le P&L de la ligne est « — »** (RIO, dividende non saisi) ; rien n'est additionné. Les notes `v15` sont retirées. La carte Plus-values (Fiscalité) dit les deux changes (BCE du jour ici, change enregistré là-bas) et que la déclaration suit la 2074. Fixture de la vraie route sur des opérations d'exemple : `summary_realise_2026_12_07.json` (`gen_summary_realise_2026_12_07.py` ; la forme d'avant D132 DÉRIVÉE). `check:toutes-lignes` (27 → 51), `check:plus-values` (19 → 24), `tests/realise.test.jsx`.

### Plus haut et plus bas sur un an — clôtures ou séance (F100)

Sur `high_low_52w_basis` et `high_low_52w_basis_unavailable_reason` des MÊMES payloads (back D133 `#954`) : aucune requête de plus, aucune valeur recalculée. Deux bases portaient le même libellé : `close` (liste suivie, indices, devises, matières premières) et `intraday` (cotation, fiche synthèse, présélection mondiale) ; ARDX 7,99 en clôture, 8,40 en séance. `utils/yearRange.js` porte la seule table ; `components/prices/YearRangeLine.jsx` (une base par payload : en-tête de la fiche, Stats techniques, Watchlist, Screener mondial), `components/markets/shared/YearRangeNote.jsx` (une base par ligne : les lignes sont nommées quand elle ne vaut pas pour toutes) et une note sous chacun des deux chiffres de la fiche synthèse. Règles : la base est LUE, jamais écrite en dur dans un écran (le check le cherche) ; base `null` = « clôtures ou séance, non établi » et sa raison traduite, code inconnu écrit tel quel ; les deux clés absentes (serveur d'avant D133) = rien ; sur les marchés, « cours du moment compris ». Fixture des vraies routes : `base_52_semaines_2026_12_07.json` (`gen_base_52_semaines_2026_12_07.py` ; source FMP, barres d'une heure vides et contrat illisible DÉRIVÉS). `check:base-52-semaines`, `tests/base52Semaines.test.jsx`.

### Historique amputé par une division d'actions (F101)

Sur le 503 `error: "history_truncated"` (back D134 `#957`) de `/ohlcv` (jour et semaine), `/technicals`, `/volatility`, `/volatility-cones` et `/risk-metrics` : aucune requête de plus. La veille et le jour d'une division, Yahoo ne rend qu'une poignée de bougies ; l'écran disait « Aucune donnée OHLCV disponible » ou « source de prix injoignable ». `truncatedDetail(error)` (`utils/truncatedHistory.js`) rend le `detail` servi TEL QUEL (division, rapport, date, ou « cause non établie »), `null` pour toute autre erreur, qui garde son message. Lu par la courbe de la Synthèse, le graphique des prix, Performance par période, Stats techniques, GARCH, cônes et mesures de risque. Règles : **cela reste une erreur, jamais une valeur `unavailable`** (l'état passe en un ou deux jours, `useTickerOHLCV` garderait la valeur 24 h) ; `retryUnlessTruncated` est la relance par défaut de `queryClient` (une relance comme avant, aucune sur ce refus) ; aucun écran n'écrit de division en dur ; le graphique des prix ne répète pas la phrase dans les notes d'indicateurs. Fiche synthèse : volatilité, bêta et plus forte baisse ne disent plus « l'outil n'a pas répondu », et l'outil sort de « Sans réponse ». `/quality`, les bandes et les pairs répondent en 200 : voir F102. Fixture des vraies routes le jour de la division de SITM, la veille de celle de RC : `historique_division_2026_12_07.json` (`gen_historique_division_2026_12_07.py` ; calendrier absent et panne ordinaire DÉRIVÉS). `check:historique-division`, `tests/historiqueDivision.test.jsx`.

### Ratios absents autour d'une division d'actions (F102)

Sur `price_history_truncated` et `peers_not_comparable` des MÊMES payloads `/valuation-bands`, `/shareholder-returns`, `/relative-valuation` et `/quality` (back D136 `#960`) : aucune requête de plus, aucune valeur recalculée. Ces routes répondent en 200 sans cours ; la raison, inconnue des cinq tables de `valuation/labels.js` et `quality/labels.js`, rendait un encadré « Aucun multiple servi » VIDE — et une panne ordinaire aussi sur les bandes, le rendement et l'Altman Z. Les phrases vivent dans `utils/truncatedHistory.js` (longue et courte). Règles : **la division n'est pas servie par ces routes, donc jamais affirmée pour le titre** (« comme la veille et le jour d'une division d'actions »), passager, distinct de la panne ; le critère « pas d'émission d'actions » ajoute la raison du cours à `split_plan_unavailable` (même lecture) ; sans cours, une bande ne dit plus « aucun exercice ne porte ce multiple » ; le bloc des pairs nomme, dans l'ordre servi, chaque pair sans aucun multiple et sa raison, par la table courte de la case Émetteur ; raison inconnue = « raison non précisée », clé absente = rien. Fixture des vraies routes : `ratios_division_2026_12_07.json` (`gen_ratios_division_2026_12_07.py` ; SITM le jour, RC la veille, liste des pairs recopiée du MCP ; `panne_*` DÉRIVÉS). `check:ratios-division`, `tests/ratiosDivision.test.jsx`.

### Portefeuille — pourquoi une ligne n'est pas valorisée (F103)

Sur `open_positions[].valuation_unavailable_reason` (back D137 `#962`, `v17`), `split_adjusted` et `totals.unpriced_lines` du MÊME payload `/portfolio/summary` : aucune requête de plus. `utils/unvaluedLine.js` et la table `UNVALUED_REASONS` (`portfolio/labels.js`) servent la Synthèse, l'accueil et les positions clôturées. Règles : la raison est dite dans la cellule « Valeur € » et sur la carte de l'accueil, la phrase entière sous le tableau ; **divisions non lues = quantité et PRU « d'après les ordres »** (10 NVDA au lieu de 100), jamais corrigés ici ; la valeur totale nomme les lignes qu'elle ne compte pas ; raison inconnue = « raison non précisée », clé absente (avant `v17`) = la ligne est nommée, aucune cause prêtée. Une ligne vendue aux divisions non lues (`realized_pnl_eur` ET `split_adjusted` à `null`) est « — » avec sa raison, et le total réalisé n'accuse plus un taux de change. La carte de l'accueil lit `total_pnl_eur` : elle additionnait avec `?? 0` et affichait « 0,00 € » en vert. **`refusePartialRate`** : `/benchmark` sert encore un taux calculé sans la valeur détenue dès qu'une autre ligne a été vendue (−98,80 % et −111,40 points, mesuré sur la vraie route) ; l'écran le refuse quand `/summary` compte une ligne non valorisée ET que `final_value_eur` est `null` (tout vendu, `null` aussi, mais le taux est bon). Fixture des vraies routes sur des opérations d'exemple : `ligne_non_valorisee_2026_12_07.json` (`gen_ligne_non_valorisee_2026_12_07.py` ; la forme d'avant D137 DÉRIVÉE). `check:ligne-non-valorisee`, `tests/ligneNonValorisee.test.jsx`.

### Marchés › Devises — l'impact du dollar ne compte jamais une ligne pour 0 (F104)

« Impact sur votre portefeuille » additionnait `current_value_native`, `current_value_eur` et `fx_effect_eur` avec `|| 0` : une ligne en dollars non valorisée (F103) restait nommée mais sortait de la valeur, de l'effet devise et de la simulation +5 % sans le dire. `forexImpactView` (`utils/forexImpact.js`, pur) : chaque chiffre ne somme que les lignes qui servent SON champ et écrit « Hors NVDA » dessous ; aucune → « — », jamais 0 (un zéro servi reste une valeur) ; la simulation suit la valeur en euros ; sous les chiffres, la phrase de F103 par ligne écartée, ou « n’est pas comptée : sa valeur n’est pas servie » sans raison servie (avant `v17`). En `fx_unavailable` la valeur en dollars est servie et compte. Le bloc a ses quatre états (il ne disparaissait plus seulement en panne : « Portefeuille indisponible… »). Fixture de F103 (`ligne_non_valorisee_2026_12_07.json`, vraie route, NVDA seule ligne en dollars), `check:impact-devises`, `tests/impactDevises.test.jsx`.

### Marchés › Devises — le soir, les colonnes s'arrêtent à 17 h à New York (F105)

Sur `last_row` (`date`, `value`, `is_price`) du MÊME payload `/markets/forex` (back D116 `#969`) : aucune requête de plus. Du lundi au jeudi, de 17 h à New York à minuit à Londres, le cours et la variation sont ceux du moment ; performances, plage d'un an, position et courbe s'arrêtent à la clôture. `stoppedRowGroups` (`utils/marketSession.js`) et `components/markets/forex/StoppedRowNote.jsx` l'écrivent avec la date SERVIE, sous la paire de référence et sous le tableau ; la note de plage (`yearRangeGroups`) perd alors « cours du moment compris ». Règles : seul `is_price === false` parle (vrai, `null` ou champ absent : rien ne change) ; aucune horloge du navigateur ne décide ; paires nommées quand toutes ne sont pas arrêtées au même jour ; date absente dite non servie. Fixture de la vraie route lue le lundi 07/12 à 22:24 UTC : `forex_soir_2026_12_07.json` (`gen_forex_soir_2026_12_07.py`, sort en 3 hors de la fenêtre ; cas mêlés DÉRIVÉS). `check:devises-soir`, `tests/devisesSoir.test.jsx`.

### Portefeuille — une ligne qui attend son premier échange après une division (F106)

Quatrième raison de `valuation_unavailable_reason` (back D140 `#973`, `v19`), `split_scale_unknown`, sur le MÊME payload `/portfolio/summary` : aucune requête de plus, une entrée de `UNVALUED_REASONS`. Le titre divise ou vient de diviser, et aucun échange ne prouve encore que le cours et la quantité sont à la même échelle : Yahoo change l'échelle du cours au premier échange, pas à l'heure de la division (mesuré le 08/12, `0SZ.F` sans échange de la journée). Courte « en attente du premier échange après une division », longue qui dit que la valeur revient au premier échange. **Le plan de divisions est lu** : la quantité est corrigée, donc jamais « d'après les ordres » (`fromOrders` reste réservé à `split_plan_unavailable`). Fixture des vraies routes sur des opérations d'exemple, rien de rendu muet : `attente_premier_echange_2026_12_08.json` (`gen_attente_premier_echange_2026_12_08.py` ; `0SZ.F` achetée le 01/12, divisée le 08/12, dernier échange le 07/12 ; `AIXA.DE` témoin). `check:ligne-non-valorisee` étendu, `tests/attentePremierEchange.test.jsx`.

### Fiche — variation du jour retirée après une division (F107)

`previous_close_check.status === "previous_close_not_split_adjusted"` (back D143-1, voie yfinance de `/quote`) : veille et variation arrivent `null` ; `previousCloseNotice` (`utils/tickerData.js`) remplace la ligne de variation de `TickerHeader` par une phrase datée (« division » ou « regroupement » selon `split_ratio`). Rien n'est recalculé. Les autres statuts ne changent rien. Une variation `null` sans ce motif reste « — », sans signe ni couleur. Fixture de la vraie route `quote_veille_division_2026_12_11.json` (`SPAL.NS`, `SPAL.BO`, EOG), `tests/veilleNonDivisee.test.jsx`.

### Prix refusé le jour d'une division d'actions (F108)

Le jour d'une division, la source peut servir une série déjà divisée qui ne la porte pas encore : le back refuse ce prix (`split_not_yet_in_price_series`, D144). Les cinq tables de Valorisation et de Qualité ont leur phrase (`SPLIT_PENDING` / `SPLIT_PENDING_SHORT`, `utils/truncatedHistory.js`), distincte de la panne et de l'historique amputé ; aucun délai n'est promis. `split_check` (la règle et les deux cours) n'est pas affiché. Fixture des vraies routes `prix_refuse_division_2026_12_11.json` (BLNK, 30 pour 1 ; `gen_prix_refuse_division_2026_12_11.py`), `tests/prixRefuseDivision.test.jsx`.

### Portefeuille — le cours de l'indice pris en séance (F111)

`last_price_source: "session_quote"` (back D150 `#1008`, `v6`) : la ligne de F61 écrit « Cours de l'indice du jj/mm : pris à HH:MM UTC, séance pas encore close. », heure tranchée dans l'ISO ; sans heure UTC, « séance pas encore close » seule. `official_quote` et `daily_series` inchangés. Fixture de la vraie route lue le 11/12 à 15:29 UTC : `benchmark_seance_2026_12_11.json` (`gen_benchmark_seance_2026_12_11.py` ; ligne du jour retirée dans `en_seance`), `tests/dateCoursIndice.test.jsx`. **Non couvert** : quand la série porte déjà une ligne du jour en séance (`daily_series`, lu depuis le poste), l'écran n'écrit que la date, le back ne disant pas qu'elle n'est pas close.

### Outils › Signaux publiés (F114)

Troisième sous-onglet de `/outils` (`/outils/signaux`), sur `GET /research/signals` et `/signals/{acronym}` (back P18, catalogue Open Source Asset Pricing, CC BY 4.0). Logique pure `utils/researchSignals.js`, libellés `components/tools/researchSignalsLabels.js`, rendu `ResearchSignalsSection.jsx`, hook `useResearchSignals.js`, `npm run check:research-signals` et `tests/researchSignals.test.jsx`, fixture des vraies routes (`gen_research_signals_2026_12_12.py`). Règles : la preuve est celle de l'article à sa date (sens servi traduit, attribution affichée) ; `replication_in_op` est la colonne « Predictability in OP », donc la preuve **dans l'article d'origine**, pas une reproduction (celle-ci est `replication_quality`) ; codes traduits mot pour mot, ordre servi, comptes et seuil servis, `null` = « non publié » ; fiche lue au clic, ouverte par `?signal=` ; textes et catégories en anglais, tels que publiés ; aucun mot de conseil, aucune teinte de gain.

### Fiche › Vente à découvert — le volume de chaque séance (F115)

Troisième bloc de `/actions/:s/detention/vente-a-decouvert`, sur `GET /ticker/{s}/short-volume` (back P7, FINRA Reg SHO), 30 séances. Logique pure `utils/shortVolume.js`, libellés `components/smart-money/shortVolumeLabels.js`, rendu `ShortVolumeCard.jsx`, hook `useTickerShortVolume.js`, `npm run check:short-volume`, fixture de la vraie route (`gen_short_volume_2026_12_12.py`). Règles : un volume de séance n'est **pas** la position courte au-dessus, et ne porte que sur les échanges hors bourse déclarés à FINRA, l'écran l'écrit ; la part est la `short_ratio` servie ; `no_rows` et `source: "none"` sont des états distincts, jamais un zéro ; jours sans publication listés, aucun verdict, aucune teinte.

### Actualités › Note du matin (F118)

Fifth sub-tab of ACTUALITÉS (`/actualites/note`), on `GET /api/v1/morning-note` (back R66, D154), one request with its own 60 s timeout (the route composes six panels, eleven sector reads in series) and no retry. Pure logic `utils/morningNote.js`, labels `components/news/morningNoteLabels.js`, rendering `MorningNote.jsx`, `npm run check:morning-note`, `tests/noteDuMatin.test.jsx`, fixture of the real route (`gen_morning_note_2026_12_12.py`; FRED calendar, muted forex and empty watchlist derived). Rules: **served order everywhere, no sort, no tint**; a mute block (`served: false`, its reason) and an empty one (`nothing_in_window`) never read the same; each block says its session and flags `aligned_on_anchor: false`; per-title broker notes keep a title with zero notes and name the skipped non-US listings; analyst price targets are served without currency, printed bare; the back `note`, `opinion_policy` and gap `detail` are written for the machine and not shown (F45).

### Actions émises déposées à la place des actions en circulation (F121)

Back D160 (`#1060`) retire le nombre d'actions quand le dépôt donne les actions ÉMISES. `share_count_filed_is_issued_shares` (Altman Z, critère d'émission) est dans `QUALITY_REASONS` ; `period_end_share_count_is_issued_shares` (`market_value_share_basis_reason` de `/valuation-bands` et `/shareholder-returns`) est dans `VALUATION_REASONS` et s'écrit en pied des deux blocs — cette raison n'était rendue nulle part avant. Les autres codes de repli de la base d'actions n'ont pas de phrase et ne s'écrivent pas. Fixture des vraies routes `actions_emises_2026_12_13.json` (BA, EOG témoin), `tests/actionsEmises.test.jsx`.

### Total des dettes recalculé, non publié (F178)

Back D33 : chaque score de `/quality` porte `reconstructed_inputs` (`["liabilities[2025]"]` sur EOG, qui ne publie pas son total des dettes), relayé par `/tear-sheet` sur `altman_z` ; la règle et sa précision mesurée sont dans `liabilities_reconstruction` (servie sur TOUT corps SEC, AAPL compris). `utils/reconstructedInputs.js` est la seule lecture. Règles : la mention « total des dettes (2025) recalculé, non publié » suit un Z ou un Z″ AFFICHÉ, jamais un « — » ; liste vide ou absente (avant D33) = rien ; la règle (formule et « à 1 % près dans 95,36 % des cas », chiffres du corps) ne s'écrit sous le bloc Altman que quand un score de l'exercice lit vraiment un total reconstruit ; « total des dettes » et non « total passif » (le passif français comprend les fonds propres) ; un poste inconnu reste nommé. Zmijewski lit aussi le total reconstruit mais n'est affiché nulle part ; l'historique des scores ne marque pas les exercices concernés. Fixture des vraies routes `passif_reconstruit_2026_12_29.json` (EOG, AAPL témoin ; `gen_passif_reconstruit_2026_12_29.py`), `tests/passifReconstruit.test.jsx`.

### Marchés › Devises — une paire en détail (F179)

Un clic sur le nom d'une paire de « Toutes les paires » ouvre `ForexPairDetail` sous le tableau, sur `GET /markets/forex/{pair}` (back R89-2d `#1498`), une requête au clic ; la paire ouverte vit dans l'adresse (`?paire=EURUSD`), et seule une paire du tableau part au back (code lu sur `symbol` sans `=X`, `pairCode`). Source : les **taux de référence BCE depuis 1999**, pas les cours Yahoo du tableau (R89-2 : la « clôture » Yahoo d'une paire est son ouverture depuis 2011) — l'écran le dit sous le tableau. `utils/fxDetail.js` (pur) reprend les lectures de `sectorDetail.js` (exportées) et `SectorDetail.jsx` exporte ses blocs (titres par défaut inchangés, `secteursMarcheUsInchange` vert). Règles : la base servie (« fixing indicatif, sans portage de taux ») et la construction (lue directement / croisement, dates à une seule devise comptées) sont écrites ; **les deux blocs de baisses côte à côte** (`drawdown`, `drawdown_inverse`, titre = `of` servi), jamais un seul ; les variations au-delà de 5 % en liste datée, sans « erreur » ni « marché » (la règle servie cite un lot interne et n'est pas affichée ; le seuil `JUMP_THRESHOLD_PCT` est confronté à elle par test) ; les suites de fixings identiques nommées avec la règle servie, sans rien couper ; note de saisonnalité servie telle quelle. **Corrigé avec, sur les secteurs hors US (même moteur)** : depuis l'échantillonnage `annual_last`, le `n` servi d'un rendement glissant compte les points de la courbe (27) et `negative` tous les mois (154 sur 323) ; « En baisse » lit `months_computed` quand il est servi, et `annual_last` a son libellé. Fixture de la vraie route `forex_detail_2026_12_29.json` (EURUSD, USDCHF, EURCHF réels ; BCE muette et sans client simulés ; 422 réel ; `gen_forex_detail_2026_12_29.py`), `tests/deviseDetail.test.jsx`.

### Marchés › Matières premières — un contrat en détail (F180)

Un clic sur le nom d'une carte ouvre `CommodityDetail` sous les cartes, sur `GET /markets/commodities/{symbol}` (back R89-3b `#1501`), une requête au clic ; la matière ouverte vit dans l'adresse (`?matiere=BRENT`), et seul un des neuf noms de la liste part au back (`commodityCode`). `utils/commodityDetail.js` (pur) reprend les lectures de `sectorDetail.js` ; `SectorDetail.jsx` exporte aussi `Curve`. Règles : **les neuf contrats ont la vue quotidienne depuis F181** (back R89-3d `#1504` : les cinq refus de R89-3b sont tombés, l'état `refused` est retiré ; un `refused_by_measure` encore servi tombe dans `reference`, code affiché) ; la base servie s'écrit (« contrat à terme le plus proche, changements d'échéance sans raccord », « de Chicago » pour blé et maïs, jamais « le prix du blé ») ; la **référence mensuelle de la Banque mondiale** est un bloc à part, sur son propre graphique, en NIVEAU dans son unité servie (deux décimales sous 100, aucune au-delà : Brent 1960 = 1,60 $/bbl), avec son millésime et, sous blé et maïs, `price` (un AUTRE prix, à l'export) ; elle est affichée aussi quand Yahoo se tait. Quatre états plus `reference` (référence seule) ; raisons inconnues gardées en code. **Sous la courbe, « Séances nommées par la mesure » (F181)** : les allers-retours au-delà du seuil servi (`round_trips`, date et deux variations ; « fin d'échéance » et sa règle CME SEULEMENT quand `expiry` est servi — WTI 22/09/2008, gaz 27/01/2022 —, la `note` servie sinon ; liste vide = « Aucun sur la série servie. ») ; les clôtures nulles ou négatives (`non_positive_closes`, WTI 20/04/2020 à -37,63, sans devise : la route n'en sert pas) avec leur règle, rien si la liste est vide ; pour or, argent, platine, la part de séances sans échange par année (`no_trade_sessions.by_year`), « une information, pas un refus », `definition` et `measured` en infobulle du titre, `ohlc_missing` dit en clair. Les mois sans rendement du platine (27, de 2002 à 2009) passent par la ligne « Mois sans rendement » déjà là. Fixture de la vraie route `commodity_detail_2026_12_30.json` (Brent, blé, WTI, gaz, or, platine réels, après `#1504` ; sans Yahoo et sans rien simulés ; 422 réel ; `gen_commodity_detail_2026_12_30.py` — celle du 29/12 portait les refus, retirée), `tests/matiereDetail.test.jsx`.

### Marchés › Matières premières — les treize contrats sans carte (F207)

Back R164 (`#1621`) sert 22 contrats par `GET /markets/commodities/{symbol}` ; les neuf cartes n'en couvrent que neuf. Sous la grille des catégories, « Autres contrats à terme — fiche détaillée » : un bouton par contrat (`EXTRA_COMMODITIES`, `utils/commodityDetail.js` : code accepté par la route — `CC`, `TTF`, `ALI`… —, nom servi par `PANEL`, contrat CFTC lu ou `null`), qui ouvre la vue de F180 telle quelle (`?matiere=CC`). **Choix : une liste, pas des cartes** : ces contrats n'ont ni ligne dans `/markets/commodities` ni série continue à tracer sur une carte. `commodityCode` accepte les neuf noms ET ces treize codes, rien d'autre (`COCOA` ne part toujours pas). Règles : cacao et coton (`no_continuous_series`) en état `reference` — « Pas de courbe quotidienne », contrat et `dated_contracts.measured` servis, référence mensuelle seule ; palladium, riz, bovins (deux) et porcs (`not_paired`) : la raison servie (`not_paired`) à la place d'un libellé, sous la définition servie ; `basis`, `round_trips` « non qualifié » et la note de saisonnalité « aucun test » passent par la vue telle quelle. Sous la fiche, « Positionnement des fonds (CFTC) » : le `PositioningPane` de la vue agrandie (exporté) pour les huit contrats lus (`PA`, `ZS`, `SB`, `KC`, `CC`, `CT`, `LE`, `GF`), une phrase « non lu par le terminal » pour les cinq autres — rien n'est dit de ce que la CFTC publie ou non pour eux. Les badges Banque mondiale des séries appariées (cacao, sucre…) n'ont pas d'onglet « Fiche » : l'entrée est la liste. Fixture des vraies routes `commodity_detail_treize_2027_01_02.json` (les treize par le code que l'écran envoie, CFTC réelle pour `CC` et `PA` ; `gen_commodity_detail_treize_2027_01_02.py`), `tests/treizeContrats.test.jsx`.

### Marchés › Matières premières — les 71 séries de la Banque mondiale en badges (2027-01-01)

Les badges de catégorie couvrent TOUTE la liste déroulante « Cours mensuels — Banque mondiale » : le catalogue servi (`/macro/commodities/pink-sheet`, 71 séries au 02/12/2026), rangé dans les dix catégories de la Banque mondiale (`PS_CATEGORIES`, `utils/pinkSheetBadges.js` : Énergie 9, Boissons 7, Huiles et farines 11, Céréales 9, Autres aliments 10, Matières premières agricoles 9, Engrais 5, Métaux et minerais 7, Métaux précieux 3, Indices de prix 1). Le classeur ne sert pas la catégorie : la liste est tenue ici, une série inconnue va dans « Autres séries (non classées) », une clé de la liste absente du classeur est comptée sous la grille. Aucune route back ajoutée : 9 appels à `/pink-sheet/series` (8 clés au plus, le plafond du back), 61 mois, dans l'ordre du catalogue (`usePinkSheetBadges`). Règles : **série mensuelle = moyenne du mois** — « Mois » compare le dernier mois publié au précédent, « Un an » au même mois un an plus tôt (badge : 1, 3, 12, 60 mois) ; Jour et Semaine « — » avec la raison « série mensuelle », jamais 0 ; mois absent, série trop courte, référence nulle : `null` et sa raison. Une série arrêtée (orge et sorgho 2020M08, crevettes 2023M10, tabac 2026M09) part de son dernier mois, et le dit. **Une matière à deux sources = un badge** : les neuf contrats Yahoo remplacent leur série appariée (`PINK_KEY`), ligne cotée dans le tableau, moyenne mensuelle étiquetée à part dans la carte (`PinkMonthlyStrip`, prop `footer` de `CommodityCard`). Vue agrandie d'une série seule (`pinkTabs`) : Courbe mensuelle (1 an, 5 ans, 10 ans, Max) et, pour le brut moyen et Dubaï, Stocks EIA ; pas d'onglet vide. Les cotées gagnent 5 ans et 10 ans (mensuel). Banque mondiale muette : seuls les neuf contrats restent rangés, la raison est dite. Fixture des vraies réponses de production `pink_sheet_badges_2027_01_01.json` (`gen_pink_sheet_badges_2027_01_01.sh`), `tests/badgesPinkSheet.test.jsx`.

### Marchés › Indices — la part hors bourse vendue à découvert du S&P 500 (F182)

Sous les indices du sous-onglet Indices (pas dans l'Aperçu, qui monte `IndicesTab` seul), monté au défilement (`LazySection id="indices-hors-bourse"`), sur `GET /markets/offexchange-short-share` (back R72-2b `#1507`, lecture du jeu écrit chaque soir de semaine à 23:00 UTC par `discovery_market`, toujours 200). `utils/offExchangeShortShare.js` (pur), `components/markets/offExchangeShortShare/OffExchangeShortShareBlock.jsx`, hook `useMarketsOffExchangeShortShare.js` (30 min). Fixture `offexchange_short_share_2026_12_30.json` : vraie route sur SQLite remplie par le VRAI passage du soir et ses vraies sources (FINRA, Wikipédia, Yahoo) le 30/12 — 9 séances du 16 au 29/12 (le 25 férié, pas de fichier FINRA), 503/503 titres à chacune, part de 41,3 % à 47,1 % ; séance nulle (12 clôtures retirées le 29/12), périmée (lue 6 jours après), vide et base injoignable dérivées par la vraie route (`gen_offexchange_short_share_2026_12_30.py`). `tests/horsBourseSp500.test.jsx`. Règles :
- **Le libellé servi `label`, tel quel** : jamais « achat » ni « dark pool » (l'interprétation du livre blanc n'est pas une mesure) ; `not_a_purchase` rendu sous le bloc. Le test cherche les mots d'achat et de jugement hors de cette phrase.
- **La part est SERVIE en fraction** : le front l'écrit en pour cent (une décimale), rien d'autre. Une séance `null` est un trou dans la courbe (`connectNulls={false}`) et une ligne nommée par sa raison (`NULL_REASON_LABELS`, code inconnu dit comme tel), jamais un zéro ni une valeur reportée.
- **La couverture du jour** (« N titres lus sur M ») et les titres manquants NOMMÉS séance par séance, sans ligne FINRA et sans clôture tenus à part.
- **La formule et sa source (document, pages, passages cités) en infobulle** de « (formule) » ; `validation` en une phrase d'écarts agrégés, aucun chiffre de la série publiée. Aucun seuil, aucune ligne de référence, une seule teinte neutre.
- `stale` dit la date, l'âge et le seuil servis ; `no_rows` et `store_unreachable` ont chacun leur phrase. Le gel `back_routes_2026_12_25.json` reçoit la route À LA MAIN (`_provenance.ajout_manuel_hors_bourse_sp500`).

### Macro › Taux — une série de taux en détail (F183)

Un clic sur le nom d'une tuile des sections Courbe des taux, Taux réels et Crédit (et, pour les séries du groupe `rates` sans tuile — maturités, bornes de la cible, prime de terme —, sur la ligne « Autres séries en détail ») ouvre `MacroSeriesDetail` dans la MÊME section, sur `GET /macro/us/series/{clé}/detail` (back R89-4b `#1510`, 37 clés des groupes `rates`, `real_rates`, `credit`), une requête au clic ; la série ouverte vit dans l'adresse (`/macro/taux?serie=TREASURY_10Y`), et seule une clé servie par le groupe de la section part au back (`detailKeyOf`, `useOpenSeries`). `utils/macroSeriesDetail.js` (pur), `components/macro/seriesDetail/` (rendu, libellés), hook `useMacroSeriesDetail.js` (6 h) ; `IndicatorTile` prend `onOpen`. Règles : **toute variation en points**, signée sur la valeur arrondie, avec sa date et sa valeur de départ (date à la précision de la série : trimestre pour SLOOS) ; plus haut et plus bas datés ; **les deux rangs du jour côte à côte**, chacun avec sa base (10 ans : 46,7ᵉ depuis 1962, 98,8ᵉ sur dix ans), une phrase quand le second manque (séries ICE, trois ans) ; un trou servi (`gaps`, 20 ans 1986-1993) est nommé ET coupe la courbe (un point vide inséré, jamais relié) ; `sampling` dit ce que la courbe montre. Écarts de courbe : épisodes datés, récession suivante et délai TELS QUE SERVIS, « en cours » sur `ongoing`, `starts_during_recession` dit, la note servie rendue ; une récession absente se dit « jusqu'au dernier mois lu », USREC muette « non lues » (jamais « aucune ») ; **aucune moyenne des délais, aucun mot de prévision**. `monthly_long` (GS10, AAA, BAA) et `approx_real_rate` (« calcul ») sont des blocs à part, sur leur propre graphique, note servie ; un bloc muet le dit. Note de série (licence ICE) rendue telle quelle. Fixture de la vraie route `macro_series_detail_2026_12_30.json` (vrai `FredClient`, `_get` sur l'export public `fredgraph.csv` ; six séries réelles, trois lectures muettes simulées, sans clé, 422 réel ; `gen_macro_series_detail_2026_12_30.py`), `tests/macroSerieDetail.test.jsx`. Le gel `back_routes_2026_12_25.json` reçoit la route À LA MAIN (`_provenance.ajout_manuel_serie_taux_detail`).

### Macro — une série d'emploi, de liquidité ou de stress en détail (F184)

La même vue (`MacroSeriesDetail`) s'ouvre au clic sur le nom d'une tuile des sections Cycle et récession, Stress financier (`ExtendedGroupSection`) et Liquidité Fed (`LiquiditySection`, qui prend `useOpenSeries` comme les autres), sur la même route élargie par le back R89-5b (`#1513`, 77 clés). `DETAIL_GROUPS` porte les neuf groupes servis ; `NOT_DETAILED` écarte ce que le back refuse en 422 : `NBER_RECESSION` (un 0/1) et `NET_LIQUIDITY` (un calcul du groupe, pas une série FRED — trouvé par le test qui croise les tuiles et `valid_keys`). Règles : la variation dans l'unité SERVIE (`change_unit`, `signedChange` : « -6 milliers de personnes », jamais le format du niveau, qui rendrait « -0,0 M »), le % à côté seulement quand il est servi, la raison de son absence en infobulle (`PCT_REASONS`) ; **un seul rang** sur `full_history`, **aucun** sur `trend_series` (la `percentile_note` servie à la place, jamais un rang recalculé) ; une réponse sans `percentile_rule` est celle d'un taux (deux rangs). Révisions (sept séries) : date de première publication de la dernière valeur, nombre de valeurs publiées pour elle, révision mesurée en une phrase dans l'unité de la variation, plus forte révision, note servie ; ALFRED muette = « non lue », la mesure reste. `missing_values` compté (rien à zéro), sa note en infobulle ; au-delà de cinq trous la liste se replie (Michigan : 91). Profits et incertitude (19 clés) n'ont pas de tuile dans Macro : servis par la route, pas encore à l'écran. Fixture de la vraie route `macro_series_detail_levels_2026_12_30.json` (vrai `FredClient`, `_get` sur `fredgraph.csv` et, pour ALFRED, `alfredgraph.csv` avec les millésimes relevés sur `downloaddata` ; dix séries réelles, ALFRED muette simulée, 422 réel sur `NBER_RECESSION` ; `gen_macro_series_detail_levels_2026_12_30.py`), `tests/macroSerieDetailNiveaux.test.jsx`. Le manifeste déclare la route sous Inflation et activité et Liquidité et stress.

### Macro — profits des entreprises et incertitude, une entrée (F185)

Trois sections de plus, chacune `ExtendedGroupSection` sur UN groupe de `/macro/us/extended` (une section, une requête) : `profits` (fin d'Inflation et activité, groupe `profits`, deux séries du BEA) ; `incertitude` et `incertitude-sujets` (fin de Liquidité et stress, groupes `uncertainty` et `uncertainty_topics`, Baker-Bloom-Davis) — deux sections et pas une parce que le back sert deux groupes exprès, pour que « de quoi ? » ne se paie que si on le pose. Chaque tuile ouvre la vue de F184 telle quelle (`?serie=CORPORATE_PROFITS_ADJUSTED`) ; aucune route nouvelle, les deux étaient déjà déclarées sous ces sous-onglets. Ce que la vue dit déjà et que l'écran garde : aucun rang pour les deux profits, la presse seule et les deux mondiales (`trend_series`, note servie) ; dette souveraine et réglementation financière sans % (`history_not_strictly_positive` : des zéros réels), raison en infobulle ; révisions des deux profits. **Une tuile à `note` disait « historique limité »** (la note ICE du crédit) : `IndicatorTile` prend `noteMark`, et `TILE_NOTE_MARKS` écrit « note sous la grille » pour ces trois groupes, dont les notes (sujets qui ne s'additionnent pas, deux « ensemble », zéros réels) sont rendues verbatim sous la grille, sans accents comme servies. `LATER_GROUP_IDS` nomme ces trois groupes à part de `GROUP_IDS` : `check:macro-extended` parcourt le gel du 2026-09-17, qui ne les porte pas ; il lit leur corps réel dans `macro_profits_incertitude_2026_12_30.json` (vraies routes étendue et de détail, vrai `FredClient` sur `fredgraph.csv` et `alfredgraph.csv`, sept séries en détail, tout réel ; `gen_macro_profits_incertitude_2026_12_30.py`). `tests/macroProfitsIncertitude.test.jsx`.

### Macro › Courbe zone euro — une maturité en détail (F186)

Sous chacune des deux cartes de variante de `EuCurveSection`, une ligne de boutons (`SeriesPicker` de F183) : les maturités servies (`3M` à `30Y`) puis les écarts `10Y_2Y` et `10Y_3M`. Un clic ouvre `EuCurveDetail` sous les cartes, sur `GET /macro/eu/curve/{variante}/{clé}/detail` (back R89-5c `#1515`), une requête au clic ; la paire ouverte vit dans l'adresse (`/macro/taux?courbe=aaa:10Y`, variante COMPRISE) et seule une paire servie part au back (`parseOpenCurve`, `detailKeysFor`). `utils/macroEuCurveDetail.js` (pur, reprend `signedChange`, `sinceText`, `chartPoints` de F183), hook `useMacroEuCurveDetail.js` (6 h, variante dans la clé de requête), libellés dans `euCurveLabels.js`. Règles : **la variante est dans le titre et ne se remplace jamais par l'autre** (72 pb d'écart au 10 ans) ; variations **en points** (19 séries sur 22 sont passées sous zéro) ; **un seul rang** sur tout l'historique depuis 2004, avec la `percentile_note` servie (elle nomme le 10 ans AAA : 72,7ᵉ depuis 2004, 97,6ᵉ sur dix ans) ; la méthode est dite (« modèle de Svensson, taux zéro-coupon, pas des points cotés ») avec la phrase servie de non-comparabilité ; pour un écart, les épisodes sous zéro datés et comptés (`ongoing` = « en cours »), **aucune récession ni délai** (`recessions_dated: false`, la note servie rendue telle quelle) ; `unit` `percent_per_annum` s'écrit « 3,31 % » (`formatUnitValue`), un écart « 0,30 pt ». BCE muette (`source_unavailable`) et client absent (`ecb_unavailable`) ont chacun leur phrase, un 422 est « n'a pas pu être chargé ». Fixture de la vraie route `macro_courbe_euro_detail_2026_12_30.json` (vrai `EcbClient` sur le flux YC de la BCE : `aaa` 10Y, 3M, 10Y_2Y, `all_ratings` 10Y, 10Y_3M réels ; BCE muette et sans client simulés ; 422 réel ; `gen_macro_courbe_euro_detail_2026_12_30.py`), `tests/macroCourbeEuroDetail.test.jsx`. Le gel `back_routes_2026_12_25.json` reçoit la route À LA MAIN (`_provenance.ajout_manuel_courbe_euro_detail`), 176 routes.

### Valorisation — face au secteur, la cause d'une case vide (F127)

`sector.metrics[].reason` porte aussi la cause de la société (back D167) : `sectorReasonLabel` lit `missing_inputs` (« Poste non publié ou non lu. », jamais « pas de dividende ») puis la table commune, qui ne prend pas cette clé. Fixture de la vraie route `relative_valuation_secteur_2026_12_13.json` (ADBE ; `gen_relative_valuation_secteur_2026_12_13.py`), `tests/secteurCauseSociete.test.jsx`.


### Marchés › Secteurs — un secteur en détail (F128)

Un clic sur une case de la carte des performances ouvre `SectorDetail` dessous, sur `GET /markets/sector-performance/{symbol}` (back `#1082`), une requête au clic ; le secteur ouvert vit dans l'adresse (`?secteur=XLK`), et seul un fonds de la carte part au back. `utils/sectorDetail.js` (pur), `sectorDetailLabels.js`, `tests/secteurDetail.test.jsx`, fixture de la vraie route (`gen_sector_detail_2026_12_13.py`). Règles : **unités en POUR CENT** ici (ratios dans la liste) ; rien n'est calculé ; chaque bloc écrit son début, sa source et sa fréquence ; la note de saisonnalité est servie et affichée telle quelle ; un horizon sans historique se dit (XLC à 10 ans) ; une seule teinte, aucun jugement.

### Marchés › Secteurs — douze industries pendant les récessions (F130)

Bloc en bas du sous-onglet, monté au défilement (`<LazySection id="secteurs-recessions">`), sur `GET /markets/industry-recessions` (back `#1089`). `utils/industryRecessions.js` (pur), `components/markets/industryRecessions/`, `tests/recessionsIndustries.test.jsx`, fixture de la vraie route (`gen_industry_recessions_2026_12_13.py` ; `USREC` par l'export public). Règles : rien n'est calculé ; les deux calculs côte à côte, jamais un « bon » ; la part du hasard est **datée** et se dit périmée quand le compte servi ne correspond plus ; la `note` servie nomme un champ et n'est pas affichée ; ce ne sont pas les onze secteurs de la carte (le texte est écrit à la main : une méthode changée au back se recopie ici).

### Marchés › Secteurs par marché — États-Unis, Monde, Europe (P30 étape 1)

Un sélecteur en tête du sous-onglet choisit le marché, gardé dans l'adresse (`?marche=us|monde|europe`, défaut États-Unis : rien dans l'adresse) et conservé à l'ouverture d'un secteur (`?marche=europe&secteur=EXV1.DE`) et à sa fermeture ; changer de marché ferme le secteur ouvert. Même route, paramètre `market=world|europe` (back P30 étape 1) ; **États-Unis n'envoie aucun paramètre et garde ses clés de requête** : `SectorPerformanceMap` n'a pas changé, `tests/secteursMarcheUsInchange.test.jsx` épingle son HTML (carte et détail) par instantané écrit sur le code d'avant le lot. Hors US : `EtfSectorMap.jsx` (logique `utils/marketSectors.js`, qui reprend `sectorPerformanceView` sans la toucher ; libellés `sectorMarketLabels.js`), et `SectorDetail` reçoit `market` et le fonds de la case. Les blocs US seuls (sociétés Yahoo, cadres SEC, récessions) ne sont pas montrés et une phrase le dit. Règles : chaque case dit sa performance, sa période, sa séance, « ETF » + symbole, la classification servie et la devise du fonds ; **GICS (Monde) et ICB (Europe) ne sont jamais mélangés** : la phrase de classification servie est rendue telle quelle, et les trois fonds STOXX d'un indice historique (hors ICB) sont nommés avec la note servie ; un secteur absent est écrit avec sa raison servie (Immobilier Monde, quatre supersecteurs Europe) ; le poids Yahoo (une part du marché US) n'est pas montré. Fixture `markets_sector_performance_marches_2026_12_28.json`, réduite depuis la sortie de la vraie route du lot serveur ; `tests/secteursParMarche.test.jsx`.

### Marchés › Secteurs › France (P30 étape 2)

Quatrième bouton du sélecteur (`?marche=france`, route `market=fr`, `kind: 'calcul'` dans `SECTOR_MARKETS`), gardé à l'ouverture d'un secteur (`?marche=france&secteur=energy` : la clé GICS servie, pas un symbole) et à sa fermeture. Même route que les autres marchés (back #1465) : pas d'ETF, le serveur CALCULE chaque secteur sur ses captures des sociétés cotées à Paris, pondéré par la capitalisation de début de période. `utils/countrySectors.js` (pur), `CountrySectorMap.jsx` (carte) et `CountrySectorDetail.jsx` (industries, un clic filtre, puis une ligne par société dans l'ordre servi ; le symbole ouvre `/actions/{s}/synthese` seulement si `ticker_route` est servi), libellés `COUNTRY_*` de `sectorMarketLabels.js`. Règles : chaque case dit performance, période, séance, nombre de sociétés, première société et son poids, « calcul (pondéré par la capitalisation de début de période) », GICS et devise ; **`sample_too_small` ne montre jamais de chiffre**, même servi ; `top_over_half: true` est dit en une phrase, sans teinte ; `capture_too_recent` (tout le 28/12/2026) dit « la capture a commencé le … ; la performance apparaît dès la deuxième séance capturée », jamais 0 ; `survivorship_note` servie rendue telle quelle ; `basis` servi (rendement de cours hors dividendes) et la règle « division d'actions écartée » (motif `split_in_window`) sont écrits ; la règle de rattachement servie (`attachment` : règle, exception STMicroelectronics, exclus comptés par motif, même à zéro) est dans une note dépliable ; les noms d'industrie (FinanceDatabase) sont rendus tels que servis, une industrie non renseignée garde sa ligne nommée par sa raison. US, Monde et Europe inchangés. Fixture `markets_sector_performance_france_2026_12_28.json` (liste + trois détails, copiés de la sortie de la vraie route), `tests/secteursFrance.test.jsx`.

### Marchés › Secteurs › Allemagne (P30 étape 2)

Cinquième bouton (`?marche=allemagne`, route `market=de`, `kind: 'calcul'`) : une entrée de plus dans `SECTOR_MARKETS`, aucun composant copié — `CountrySectorMap`, `CountrySectorDetail` et `countrySectors.js` servent les deux pays (back #1466 : sociétés cotées à Xetra, calendrier XETR, aucune exception nommée). Nouveau motif d'exclusion servi `share_class_duplicate` (« autre catégorie d’actions du même émetteur », dans `ATTACHMENT_EXCLUDED_LABELS` ; le bloc France le sert aussi). **Un secteur `sample_too_small` ne reçoit pas la phrase « pèse à elle seule … »** même si `top_over_half` est servi : sans performance montrée, « la performance suit d'abord la sienne » ne dit rien (Énergie : 3 sociétés, Deutsche Rohstoff 53 %) ; restent SAP, Deutsche Telekom et Henkel. Fixture `markets_sector_performance_allemagne_2026_12_28.json` (liste + trois détails copiés de la vraie route), `tests/secteursAllemagne.test.jsx`.

### Marchés › Secteurs › Royaume-Uni (P30 étape 2)

Sixième bouton (`?marche=royaume-uni`, route `market=uk`, `kind: 'calcul'`) : une entrée de plus dans `SECTOR_MARKETS`, aucun composant copié (back #1469 : sociétés cotées à Londres, calendrier XLON, cours en pence `GBp`, capitalisations en `GBP`). **Une réponse qui sert `fx_convention` est lue en deux devises** : chaque performance montrée dit sa valeur en livres (`value`) ET en euros (`value_eur`) avec les deux fixings BCE datés (`fx` : `fxView`, `fxSentence`) ; une `value_eur` vide garde sa raison (`fx_unavailable`, `EUR_VALUE_REASON_LABELS`), jamais la valeur locale recopiée ; sans valeur locale (échantillon trop petit, capture trop récente), rien en euros. La convention et `price_unit_note` servies sont dans « Comment lire ». France et Allemagne ne servent pas `fx_convention` : rien ne change pour elles. Nouveaux motifs : `currency_not_local` (cote et horizons), `international_order_book` (compté même à 0). Rattachements (back #1469 + #1471, `attachment.attached`, servi pour les trois places) : `attached_by_isin` (« domicile non renseigné, ISIN du pays », 12 à Paris), `named_exception` (STMicroelectronics, Qiagen), `attached_primary_listing` (Allemagne, 18), `crown_dependency` (Jersey, Guernesey, île de Man comptés au Royaume-Uni, 54), chacun compté dans la note même à 0 ; `primary_listing_refusals` (Steyr Motors, Shelly Group, raison servie) y est aussi. Dans le détail, une société rattachée est marquée avec son domicile servi (`ATTACHED_BY_LABELS`) : ISIN dans les exceptions ; sans domicile, ISIN JE/GG/IM → Couronne, sinon ISIN du pays ; domicile de la Couronne ; autre domicile ≠ `domicile` de `SECTOR_MARKETS` → cotation d'origine — seulement si le motif est servi avec au moins une société. Au 28/12/2026, une seule capture à Londres : aucune performance, aucun fixing ; la conversion est testée sur la forme de `to_eur` avec les chiffres du test serveur. Fixtures copiées des routes de référence du back (`tests/fixtures/p30_sectors/*/route_*.json` de #1471, `_provenance` dans chaque fichier) : `markets_sector_performance_royaume_uni_2026_12_28.json` (liste + deux détails), `…_allemagne_…` (liste + deux détails #1471, détail Santé #1469 pour Qiagen), `…_france_…` (liste + détail Technologies #1471, trois détails #1465 gardés) ; `tests/secteursRoyaumeUni.test.jsx`, `secteursAllemagne`, `secteursFrance`.

### Marchés › Secteurs › Japon (P30 étape 2)

Septième bouton (`?marche=japon`, route `market=jp`, `kind: 'calcul'`, `domicile: 'Japan'`) : une entrée de plus dans `SECTOR_MARKETS`, aucun composant copié (back #1473 : sociétés cotées à Tokyo, place `JPX`, calendrier `XTKS`, cours et capitalisations en JPY sans sous-unité, performance en yens ET en euros par le fixing BCE `EXR.D.JPY.EUR.SP00.A`, même `fx_convention` que Londres). Aucun motif nouveau : ceux du Japon sont ceux de Londres moins l'IOB, tous déjà traduits ; `tests/secteursJapon.test.jsx` les énumère. **Un secteur de Tokyo compte des centaines de sociétés** (l'industrie : 975 le 28/12, 393 ko entière) : l'entrée porte `companiesPageSize: 100`, et le détail de CE marché seul lit ses sociétés par pages (`companies_offset`, `companies_limit`) par `useMarketsSectorDetailPages` (`useInfiniteQuery`, page suivante lue dans `companies_page` servi, jamais devinée) ; `mergeSectorDetailPages` recolle les pages. L'écran dit « N chargées sur T dans le secteur », un bouton « Afficher les N suivantes », et, sur une liste partielle, qu'un filtre d'industrie ne porte que sur les sociétés chargées (avec le compte servi de l'industrie). France, Allemagne et Royaume-Uni gardent leur requête entière, sans paramètre. Le 30/12, la production répond `no_capture_yet` (première capture à 18:15 UTC) : la carte le dit, sans case ni chiffre, et un `?secteur=` dans l'adresse n'ouvre rien. Fixture `markets_sector_performance_japon_2026_12_30.json` : les deux corps japonais, et la forme de la pagination lue sur le détail Industrie de la France (entier puis deux pages de 50 qui le redonnent symbole pour symbole) ; `tests/secteursJaponPages.test.jsx`.

### Marchés › Secteurs › Australie (P30 étape 2)

Huitième bouton (`?marche=australie`, route `market=au`, `kind: 'calcul'`, `domicile: 'Australia'`, `companiesPageSize: 100`) : une entrée de plus dans `SECTOR_MARKETS`, aucun composant ni hook nouveau (back #1523 : sociétés cotées à l'ASX, calendrier `XASX`, cours et capitalisations en AUD — dollars, pas cents —, performance en dollars australiens ET en euros par le fixing BCE `EXR.D.AUD.EUR.SP00.A`, même `fx_convention` que Londres et Tokyo). Lu par pages comme le Japon : le secteur Matériaux compte ~700 sociétés. AUD n'a pas de symbole dans `CURRENCY_SYMBOLS` : il s'écrit en code après le montant (« 45,20 AUD »), jamais « $ ». Aucun motif nouveau : `AU_EXCLUSION_REASONS` = ceux de Paris plus `currency_not_local`, tous déjà traduits ; `tests/secteursAustralie.test.jsx` les énumère. Le poids > 50 % (Telstra en Communication) se lit sur `top_over_half` servi, sans condition de marché. Les clés de secteur du back sont à tirets (`communication-services`). Le 30/12, la production répond `no_capture_yet` (première capture à 18:15 UTC) : la carte le dit, sans case ni chiffre, et un `?secteur=` dans l'adresse n'ouvre rien. Fixture `markets_sector_performance_australie_2026_12_30.json` : la liste, le détail Matériaux en page de 100 et le détail Communication.

### Marchés › Secteurs › Arabie saoudite (P30 étape 2)

Neuvième bouton (`?marche=arabie-saoudite`, route `market=sa`, `kind: 'calcul'`, `domicile: 'Saudi Arabia'`, SANS `companiesPageSize`) : une entrée de plus dans `SECTOR_MARKETS` (back #1528 : sociétés cotées à Tadawul, marché principal et Nomu, calendrier `XSAU` — séance du dimanche au jeudi, rien ici ne suppose lundi–vendredi —, cours et capitalisations en SAR sans sous-unité). 366 sociétés, 60 au plus par secteur : le détail est lu entier. **Aucune valeur en euros** : la BCE ne publie pas le riyal ; le back sert `fx_convention` SANS taux (`unavailable_reason: fx_not_published`) et, sur un horizon qui a une valeur, `value_eur: null` + `value_eur_unavailable_reason: fx_not_published`. `rootView` porte `fxConvention.unavailableReason`/`unavailableLabel` ; la carte dit « Performance servie en SAR seulement, aucune valeur en euros : la BCE ne publie aucun taux de référence pour cette devise », jamais « convertie par le », la case ne dit plus « SAR et EUR » (`eurServed`), et sa ligne en euros dit « — » avec la raison, jamais 0. Quatre secteurs ont une première société > 50 % (Aramco 98,80 % de l'Énergie, Saudi Telecom, Elm, ACWA Power) : `top_over_half` servi, rien de propre au marché. `group_market_cap` (motif de rattachement de `EXCLUSION_REASONS` du back : une entité d'une double cotation sans nombre d'actions propre) n'avait pas de libellé et sortait en code dans la note de rattachement de tout pays qui le sert : traduit dans ce lot. Le 30/12 la production répondait encore `unknown_market` : fixture `markets_sector_performance_arabie_saoudite_2026_12_30.json` = la liste et le détail Énergie de la VRAIE route, copiés de la fixture du back (`route_sa_2026-12-30.json`) ; une seule capture, tout horizon `capture_too_recent`. Le cas « riyals servis, euros absents » est dérivé de ce corps dans `tests/secteursArabieSaoudite.test.jsx`, et dit tel.

### Événements › Réactions (F129)

Vue `reactions` de `CalendarTab` (`/actions/:s/evenements/reactions`), seule à lire `GET /ticker/{s}/event-study?type=` (back `#1087`), une requête par type choisi (résultats, détachements, Fed, dépôts SEC). `utils/eventStudy.js` (pur), `components/calendar/EventStudyCard.jsx` et `eventStudyLabels.js`, `tests/etudeEvenements.test.jsx`, fixture de la vraie route (`gen_event_study_2026_12_13.py`). Règles : rien n'est calculé ; la moyenne signée va toujours avec son erreur-type ET l'ampleur contre celle des jours ordinaires ; sans date de résultats, « près des résultats » est « — », jamais « non » ; la `note` servie nomme des champs de l'API, l'écran en écrit l'équivalent en français ; aucune teinte.

## Initiés — la période lue n'est pas l'écart des transactions (F131)

`signal.window_start` / `window_end` (back `edgar_smart_money.py`) sont les dates de la première et de la dernière transaction comptée, malgré leur nom ; la période lue est `window_days_effective`, comptée sur la date de dépôt. `InsiderStatsCard` écrit les deux à part (« Période lue » / « Transactions comptées »), une seule date quand elles sont égales, rien sans transaction, « — » sans durée servie. `tests/initiesPeriodeLue.test.jsx`, sur les fixtures de la vraie route de F92 et F123 (SPG : un seul jour ; TSM : tronquée).

### Fonds › Propositions — les achats refusés (F134)

Sous le journal, sur le bloc `refusals` du MÊME `/fund/proposals` (back R90) : aucune requête de plus. `refusalsView` (`utils/fundProposals.js`), table `FUND_REFUSAL_MOTIFS`, `tests/achatsRefuses.test.jsx`, fixture de la vraie route et de la vraie porte (`gen_fund_refusals_2026_12_15.py`). Règles : les motifs « pas pu vérifier » ne se lisent jamais « exclu » ; la preuve est la chaîne servie ; motif inconnu = son code ; clé absente (serveur d'avant R90) ou enveloppe illisible = rien, jamais « aucun achat refusé ».

## Git

Work happens on `feat/<slug>` or `fix/<slug>` branches merged into `main` via PR. Commit subjects are lowercase conventional-commit style with a descriptive tail, e.g. `fix: smart money tab consumes edgar shape, renders signal block, 4 distinct states`.

### Échéancier de la dette (Financiers › Historique long, F116)

`DebtMaturitiesCard` reads `debt_maturities` of `/fundamentals/long` (back R65), no request of its own. Six tranches of ONE fiscal year, dated from `fiscal_period_end` and never from today; a `null` tranche is « — », never 0; no total. `lagYears` > 0 is said (TTAN, OXY: one year behind) together with `long_term_debt` of the latest balance sheet (TTAN: $0 at 2026-01-31 against $105M still scheduled a year before). Every refusal reason has its French sentence; « not filed » is never « no debt ». `npm run check:debt-maturities`, fixtures from the real route.

### Macro — risque géopolitique (F119)

Section après les détroits (Macro › Énergie et matières), sur `GET /macro/geopolitical-risk` (back `#1029`, indice de Caldara et Iacoviello, CC BY), une requête à la fois : quotidien (365 points) par défaut, mensuel (1600, tout depuis 1900) au clic. `utils/macroGeopolitical.js` (pur), `components/macro/GeopoliticalSection.jsx` et `geopoliticalLabels.js`, `npm run check:macro-geopolitical`, fixture de la vraie route (`gen_macro_geopolitical_2026_12_12.py`). Règles : **deux indices, deux bases, jamais raccordés** (`gpr` 1985-2019 = 100, `gprh` 1900-2019 = 100, un graphique chacun) ; le mensuel n’est pas la moyenne du quotidien ; aucune ligne de référence, aucun seuil, aucune teinte ; auteurs, licence et date de la dernière observation affichés.

### Macro › Pays — Banque mondiale, premier pas (R131 / P24)

Neuvième sous-onglet de Macro (`/macro/pays`, `panel: 'pays'`), et non une page de premier niveau : trois indicateurs annuels ne font pas encore un onglet. Sur `GET /macro/world-bank/country/{code}` et `GET /macro/world-bank/compare` (back `#1451`, WDI, CC BY 4.0), une requête chacun. `utils/worldBank.js` (pur), `components/macro/CountrySection.jsx` (fiche : sélecteur dans l'adresse `?pays=FRA`, trois `IndicatorTile`, un clic ouvre l'historique depuis 1960, fenêtre 10 ans / 25 ans / tout, statistiques), `CountryCompareSection.jsx` (un indicateur, dix entités au plus, `?indicateur=&comparer=`, un petit graphique par entité : échelle commune pour un taux, propre pour une population, et l'écran le dit), `worldBankLabels.js`, hooks `useWorldBank.js` (24 h). `IndicatorTile` prend un `sourceText` (une source autre que FRED se nomme) et la raison d'une variation absente. Règles : **une case vide (`null_in_source`) reste un trou** dans la courbe et un « — » avec sa raison, jamais 0 (États-Unis, inflation 2025) ; `no_rows`, `store_unreachable`, `unknown_entity`, `unknown_entities` dits en clair, code inconnu = son code ; la variation d'un taux est en points, celle d'une population en % ; la moyenne est « moyenne simple des taux annuels », absente pour un niveau ; un agrégat est dit agrégat ; la citation, la licence, les producteurs d'origine et l'indicateur écarté sont rendus tels que servis. Fixture des vraies routes de la PR back sur SQLite remplie par le vrai script d'ingestion (`gen_world_bank_2026_12_28.py`), `tests/macroPays.test.jsx`. Le gel du back porte ces deux routes ajoutées seules (`_provenance.ajout_manuel`) : le back du 28/12 en a sept autres, laissées à leurs lots.

### Macro › Pays — réserves de pétrole et de gaz, photo de 2021 (F200)

Sous la fiche pays, même `?pays=`, une requête : `GET /macro/states/petroleum-gas/{country}` (back R149-5d `#1600`, Factbook de la CIA, domaine public, fichier statique du back). `utils/petroleumGas.js` (pur), `components/macro/PetroleumGasSection.jsx`, `useStatePetroleumGas` (`useWorldBank.js`), `npm run check:petroleum-gas`, fixture de la vraie route par `TestClient` (`gen_petrole_gaz_2027_01_01.py`). Règles : **l'année (2021) et la fermeture de la source (février 2026) sous chaque chiffre**, jamais en note ; le gaz toujours en milliards de m³ (un « trillion » anglais n'est pas un « billion » français), quatre chiffres significatifs au plus sous mille ; champ absent = « — » et la raison servie, jamais 0 (Suisse, Belgique, Suède, Singapour) ; le 404 de la route (pays hors du panel de 40, un agrégat comme `WLD`) est une limite de couverture dite avec la phrase du serveur, un 404 « Not Found » (back d'avant la route) reste une erreur. Aucune somme entre pays, aucun verdict. La route sans pays (`/petroleum-gas`, le classement des 40) n'est pas lue : pas au gel, laissée à un lot.

### Actualités › Agenda (F120)

`GET /api/v1/agenda` (back R71 `#1031`), une requête, délai de 60 s. `utils/agenda.js` (pur), `components/news/Agenda.jsx` et `agendaLabels.js`, `npm run check:agenda`, fixture de la vraie route (`gen_agenda_2026_12_12.py`). Règles : **ordre servi, jamais retrié** (le filtre par famille retire des lignes, il n’en déplace pas) ; aucune heure, aucune teinte, aucun tri par importance ; une famille muette compte « — », jamais 0 ; un résultat `estimated` montre ses deux dates ; sous la liste, par famille : source muette, `covered_until` plus court que la fenêtre, `last_date` (un silence après elle n’est pas « rien de prévu »), lectures partielles, titres muets, lignes hors portefeuille et liste suivie. Un symbole n’est un lien que s’il est détenu ou suivi.

### Postes manquants — une seule traduction (F152)

`utils/missingInputs.js` (`missingInputsText`) est le seul endroit qui écrit `missing_inputs` / `inputs_missing` hors de `/dcf` (`dcfMissing`, F151) : Qualité, Solidité, bandes, rendement, synthèse. Les mots viennent de `CONCEPT_LABELS` (historique long), puis de `DCF_FILING_LABELS` et `DERIVED_INPUT_LABELS`. Code inconnu écrit tel quel. Qualité dit « Postes manquants », pas « absents du dépôt » : `current_debt` peut manquer alors que ses composantes sont publiées, et hors US la source n'est pas la SEC. `tests/postesManquants.test.jsx` lit aussi les infobulles ; fixture des vraies routes `gen_postes_manquants_2026_12_20.py`.

### Valorisation › Bandes — l'exercice et les douze mois (F153)

Back D228 (`#1281`) : `bands.*.ttm` et `distribution.ttm_percentile` à côté de `current` et `current_percentile`, sur le MÊME payload `/valuation-bands`. `trailingPointView` (`utils/valuation.js`), table `TTM_REASONS` (`valuation/labels.js`), `CurrentPoint`. Règles : **jamais un multiple sans le nom de ses comptes** (« Exercice 2025 », « Douze mois au 30/09/2026 », date SERVIE) ; un percentile de 0 s'écrit ; rien pour le P/B ni pour un serveur d'avant D228 ; sans capitalisation, pas de point douze mois (`ttm_reason` vaudrait `missing_inputs` et accuserait un poste comptable) ; raison inconnue = son code. Fixture de la vraie route `gen_multiple_douze_mois_2026_12_20.py`, `tests/multipleDouzeMois.test.jsx`.

### Valorisation › Pairs — l'exercice et les douze mois (F154)

Back D228-2 (`#1283`) : `peers.ttm` (`window_ends`, `multiples` sans P/B, `peers_left_out`) à côté de `peers.multiples`, sur le MÊME payload `/relative-valuation`. `trailingPeersView` et `peerRow` (`utils/valuation.js`), `PeerTable` (`RelativeValuationBlocks.jsx`), `ttmTargetReasonLabel` (`valuation/labels.js`). Règles : **deux tableaux nommés, jamais mêlés** (« Dernier exercice clos de chacun », « Douze derniers mois déposés ») car les deux médianes ne portent pas toujours sur la même liste de pairs ; un pair sorti est nommé avec sa raison (`ttmReasonLabel`), jamais remplacé par son exercice ; l'étendue des dates ne compte que les pairs gardés ; médiane perdue (KO) = la raison servie + les pairs sortis ; rien pour un serveur d'avant D228-2 (pas de titre « dernier exercice » non plus) ; code inconnu = son code. Le poste n'a pas la base : la liste des pairs de la fixture est recopiée du MCP (`gen_pairs_douze_mois_2026_12_20.py`, méthode de F66), tout le reste sort de la vraie route. `tests/pairsDouzeMois.test.jsx`.

### Valorisation — d'où vient le bénéfice du P/E (F155)

Back D228-3 (`#1286`) : `earnings_check` sous `current` et `current_ttm` de `/valuation-bands`, `peers.ttm.earnings_checks` de `/relative-valuation`, MÊMES payloads. `earningsCheckText` et `peerEarningsView` (`utils/valuation.js`), `earningsCheckReasonLabel` (`valuation/labels.js`). Règles : `true` = une phrase avec les deux montants servis, aucun écart calculé, aucun mot de jugement ni teinte ; `false` = rien ; **`null` = « Origine du bénéfice non vérifiée » et sa raison**, jamais « rien à signaler » (JPM n'a pas de résultat d'exploitation) ; sans P/E servi, rien (une perte a déjà sa raison). Côté pairs, seuls ceux que la médiane du P/E a gardés sont nommés, et ils y restent. Serveur d'avant D228-3 : rien. Fixture des vraies routes `gen_benefice_hors_exploitation_2026_12_20.py`, `tests/beneficeHorsExploitation.test.jsx`.

### Fonds › Livre — le net et le brut côte à côte (F162)

Back D241 (`#1329`, demandé par Daoudi au ticket `#1317`) : `hit_rate`, `hit_rate_vs_benchmark` et `mean_realized_return_pct` du `fund_scorecard` sont NETS de frais, le brut est servi sous `<clé>_gross`, et `convention.fees` dit le taux, les ordres frais, le montant, la liste des grandeurs nettes et le suffixe. `scoreMetricView` et `feesSentence` (`utils/fundBook.js`) : une grandeur n'est dite « après frais » que si `convention.fees.net_of_fees` la nomme (payload d'avant D241 : libellé inchangé, aucun brut) ; le brut s'écrit « avant frais » sous le net, avec ses `observations` ; sous le seuil, une seule phrase de seuil (celle du net). La phrase de convention est écrite depuis les champs servis, et une combinaison inconnue n'est pas paraphrasée. Le rendement du livre reste brut tant que `book_returns` commence par `gross` (D241-2) : la phrase le dit. La production n'a aucune proposition au 25/12/2026 : la fixture `fund_scorecard_brut_2026_12_25.json` sort de la vraie route sur une base d'exemple de 26 lignes soldées (`gen_fund_scorecard_brut_2026_12_25.py`), dont quatre gagnantes avant frais et perdantes après. `check:fund`.

### Fonds › Livre — d'où vient la variation de valeur (F172)

`GET /fund/attribution` (back S3-1, `pnl_attribution.py`), servie depuis le gel du 25/12 et lue par aucun écran, se lit sous « Lignes du livre », dans le MÊME sous-onglet : elle décompose ces lignes-là. `PENDING_ROUTES` est vide depuis. `useFundAttribution` (son propre hook, 30 min, une panne du tableau de bord ne la fait pas tomber), `attributionView` (`utils/fundAttribution.js`), libellés `FUND_ATTRIBUTION_*` de `fundLabels.js`. Règles : par ligne, effet du cours + effet du change = variation, trois champs SERVIS (rien recalculé), ordre servi, aucune teinte ; un effet de change servi à `0.0` (ligne en euros) s'affiche « 0,00 € », c'est une mesure ; les séances non décomposées sont comptées par raison (`no_previous_session` = la première séance de chaque ligne, toujours là ; raison inconnue = son code) ; le contrôle de fermeture (`all_close`) se dit, et un `false` se dit sur la ligne ET au total comme un défaut de calcul ou de données, jamais un effet de marché ; `null` (rien décomposé) n'affirme aucun contrôle. La phrase de convention (terme croisé rangé dans le change) n'apparaît que si `convention.cross_term_belongs_to === 'fx_effect'`. La production n'a aucune ligne fictive au 29/12/2026 (`fund_book` : `lines: []`) : la fixture `fund_attribution_2026_12_29.json` sort de la vraie route sur une base d'exemple (`EXA` en dollars, `EXE.PA` en euros, fixing BCE simulé qui bouge), `gen_fund_attribution_2026_12_29.py` ; son double de cours porte une colonne `Stock Splits` à 0, sans laquelle le job du soir refuse de valoriser depuis D239. `tests/attributionFonds.test.jsx`.

### Macro — des écarts en points, deux PIB, des dates à leur période (F166)

Audit d'affichage du 2026-12-25, constats Z4-1, Z4-3, Z1-4, Z4-4, Z4-10, Z1-13, Z1-14, Z6-7. `tests/macroUnitesF166.test.jsx` (21 tests, corps gelés des vraies routes). Règles :
- **Un écart de taux est en points.** Le back sert encore `unit: "percent"` sur les dix séries d'écart de `/macro/us/extended` (10-2, 10-3 mois, six OAS, Baa et Aaa contre 10 ans) : `DIFFERENCE_SERIES` et `displayUnit` (`macro/extendedLabels.js`) ne requalifient QUE ce `percent` en `percentage_points` ; toute autre unité servie passe, et la table devient inerte quand le back servira la bonne. Un taux n'y entre pas.
- **Une variation absolue garde l'unité de la série** (`changeView`) : « pt » seulement sur `percent`, `percentage_points` ou une unité absente (tableaux de bord) ; ON RRP sans pourcentage (référence à 0) s'écrit en Md$ ; une série `binary` en nombre nu.
- **La date suit la fréquence servie** (`observationDateText`) : mois pour `monthly` (« août 2026 »), trimestre pour `quarterly` (« T3 2026 »), jour sinon ; une fréquence absente garde le jour.
- **Les deux PIB portent leur mesure** (`gdpView`, `labels.js`) : zone euro « sur un an », États-Unis « trimestre annualisé », lues sur le `series_id` (la série BCE par sa FORME `MNA.Q….GY`, l'identifiant est passé de `I9` à `I10` entre septembre et décembre) ; une série inconnue montre son `label` servi. La carte dit qu'ils ne se comparent pas directement ; le libellé servi reste en infobulle.
- Bandeau Situation : « Fed Funds, moyenne du mois » (`FEDFUNDS`, moyenne mensuelle). Valorisation du marché : `valuationValueText` affiche l'unité servie, « % » pour les rendements, « × » pour CAPE et P/E, nombre nu pour une unité inconnue.

### Macro › Inflation et activité — Europe par pays (Eurostat, back #1448)

Section `eurostat-pays`, juste après « Activité économique », sur `GET /macro/eurostat/{inflation|unemployment|gdp|industrial_production}` (lue en base par le back, jamais Eurostat à la requête). Logique pure dans `utils/macroEurostat.js`, rendu dans `EurostatSection.jsx`, hook `useMacroEurostat.js`, `tests/eurostatPays.test.jsx` (13 tests). Fixture : `macro_eurostat_2026_12_28.json`, sortie de la **vraie route** de la PR back sur une base remplie par le vrai job à partir des réponses RÉELLES d'Eurostat du 28/12 (`gen_macro_eurostat_2026_12_28.py`). Le gel `back_routes_2026_12_25.json` reçoit cette seule route (motif dans `_provenance`). Règles :
- **Quatre tuiles, une requête chacune** (`geo=EA21&start=` 36 mois) : la même réponse sert la tuile (zone euro `EA21`, seul code présent dans les quatre jeux) et le tableau de toutes les zones. Le clic sur une zone ouvre son historique (1 an, 3 ans, 10 ans, tout ; une requête de plus) avec ses statistiques.
- **Chaque zone garde SA période** : colonne à part, « antérieure » quand elle est derrière la plus récente du jeu. **`EA20` et `EA21` sont deux zones**, code et libellé servis côte à côte, jamais fusionnés.
- **Un taux varie en points, l'indice de production en %**, seulement entre deux périodes CONSÉCUTIVES ; sinon la période manquante est nommée. Aucune couleur de sens.
- **Absences en clair** : `no_rows` (« le premier chargement Eurostat n'a pas tourné »), `store_unreachable`, `unknown_geos` nommées, `stale` / `period_stale` annoncés ; jamais un zéro.

### Petits libellés de l'audit, lot 1 (F171-1)

Audit d'affichage du 2026-12-25, constats Z1-7 à Z1-11 (F171 se livre par lots de cinq). `tests/affichageF171Lot1.test.jsx` (12 tests, 10 rouges avant), corps de production lus au MCP le 28/12 (`affichage_f171_1_2026_12_28.json`, extraits dits dans `_provenance`). Règles :
- **Dates clés** : `pair_consistent === false` (NESN.SW : payé le 24/04/2025, détaché le 20/04/2026) met sous le paiement la phrase du calendrier du portefeuille (`PAIR_INVERTED_SENTENCE`) ; `true` ou `null` n'en met aucune.
- **Alertes de dépôt** : le refus `out_of_coverage` passe par `refusalView` et `CoverageRefusal`. Le back refuse sur la FORME du symbole, pas sur l'absence de dépôts (NOVO-B.CO dépose des 20-F) : « il ne dépose pas auprès d'elle » n'est plus écrit.
- **Volatilité implicite** : le back choisit les jambes call et put à la monnaie séparément ; EOG sert deux strikes différents sur ses quinze échéances (17/12/2027 : call 150, put 135). `strikeCellText` écrit « call 150,00 · put 135,00 » quand ils diffèrent, un seul nombre sinon.
- **Exclusions** : « sur N liste(s) » compte `sources_hit` (dédoublonné par le back), jamais les entrées `memberships` ; le nombre d'entrées est dit à part s'il est plus grand. Aucun doublon réel trouvé sur vingt symboles : le cas est construit sur la ligne BA servie.
- **Fonds islamiques** : `netAssetsShareText` garde le premier chiffre significatif sous 0,01 % (« 0,004 % », jamais « 0,00 % » sur une ligne détenue) ; au-dessus, deux décimales (EOG : « 0,20 % »).

### Petits libellés de l'audit, lot 5 (F171-5)

Constats Z2-7, Z2-11, Z2-12, Z3-7, Z6-10. `tests/affichageF171Lot5.test.jsx` (12 tests, 11 rouges avant). Règles :
- **TTM** : `last_annual_end` s'écrit par `frenchDate` (« 28 février 2026 »), jamais en ISO brut ; sans date, la phrase « identique » reste sans parenthèse, « Dernier exercice clos » n'est pas écrite. Le second défaut de Z2-7 (détachement du jour) était déjà réglé par F165. `check:ttm` réépinglé sur la date française.
- **Liste suivie, raisons** : `METRIC_UNAVAILABLE_REASONS` porte aussi `quote_and_financial_currency_differ` (back D264 : NVO, cours USD et comptes DKK, PER retiré, vraie route le 29/12) et les trois échecs de `fit_garch` (`fit_not_converged`, `degenerate_fit`, `fit_failed`). `metricWhy` : un code servi hors table se dit « raison servie, non traduite ici », jamais « raison non servie » ni le code brut ; `metricReasonLabel` rend toujours `null` sur un inconnu (`check:watchlist-metrics`). Fixture `watchlist_metrics_raisons_2026_12_29.json` : vraie route (NVO, EOG) + lignes du vrai `build_row` sur le vrai `fit_garch` de rendements construits (`gen_…_2026_12_29.py`).
- **Liste suivie, tri** : la colonne Clôture n'est plus triable (devises différentes, aucune servie par `/watchlist`), comme la Bande 52 sem.
- **Signaux publiés** : `RS_UNFILLED` (« (non renseigné) », la clé du décompte du back) sort des choix des quatre filtres, que le back refuse sur un champ vide ; son compte est une option grisée « Non renseigné : N signaux (non filtrable) ». Absente du jeu servi le 29/12 : le test l'ajoute à un corps réel.
- **Rail Univers** : `railPositionTitle` (`unvaluedLine.js`) met « non valorisée : … » (court de `UNVALUED_REASONS`) dans l'infobulle d'une position sans valorisation ; le « — » reste.

### Petits libellés de l'audit, lot 6 (F171-6)

Constat Z6-6. `tests/affichageF171Lot6.test.js` (4 tests). Règles :
- **Rapport de division** : `splitRatioLabel` (`tickerData.js`) écrit « 3:2 », « 1,5:1 », jamais « 0.1:1 » ; un facteur sous 1 (chemin yfinance, regroupement servi `0.1`) se lit « 1:10 ». Valeur absente ou nulle = « — ». Corps FMP de NVDA gelé dans `scripts/fixtures/splits_nvda_2026_12_29.json` ; le chemin yfinance n'a aucun titre du panel servi ce jour-là, ses valeurs sont celles du test.
- **EPS estimé de la frise** : `formatNumber(…, 2)`, plus de `toFixed`. Le troisième point du constat (prix d'introduction de l'agenda) était déjà réglé par F171-2 (Z1-17). Z6-9 (« Bn ») reste laissé : notation du dépôt entier, une décision de convention.

### Macro › Taux — taux directeurs et crédit de la BRI (back #1450)

Deux sections après « Crédit », une route chacune, émise à l'affichage : `taux-directeurs` (`BisPolicyRatesSection.jsx`, `/macro/bis/policy-rates`) et `credit-pib` (`BisCreditSection.jsx`, `/macro/bis/credit`). Logique pure dans `utils/macroBis.js`, pièces communes dans `BisParts.jsx`, hooks `useMacroBis.js` (6 h : le back relit le fichier BRI une fois par jour). Fixture `macro_bis_2026_12_28.json` : sortie de la VRAIE route de la PR back sur les extraits réels des fichiers BRI de ses tests (`gen_macro_bis_2026_12_28.py`) — la route n'était pas en production. `tests/tauxBri.test.jsx`. Règles :
- **Un taux directeur est une suite de CHANGEMENTS** : la valeur vaut jusqu'au suivant, et jusqu'au dernier point du fichier (`last_value_date`), pas au-delà. Une période garde le taux en vigueur à son début ; elle se compte depuis le dernier point servi, jamais depuis l'horloge du poste. L'historique entier est lu une fois par zone (≤ 70 Ko mesurés au back), `since` n'est pas envoyé.
- **États-Unis et zone euro : `reference_elsewhere` est rendu tel quel**, sous la ligne et dans le détail : FRED et la BCE restent la référence (le fichier BRI du 22/12 n'avait pas la hausse BCE du 23/12).
- **Écarts en points** (« +0,25 pt »), décimales lues dans la valeur (4,125 %) ; un seul taux servi = « — », pas d'écart. Une mesure de crédit non publiée pour une zone est nommée (`missing_measures`), jamais 0 ; les agrégats sont marqués.
- `no_rows`, `store_unreachable`, `area_not_in_dataset` ont chacun leur phrase ; `stale: true` est dit en tête du pied. Aucune teinte, aucun seuil.
- Le gel `back_routes_2026_12_25.json` reçoit À LA MAIN les deux routes (`_provenance.added_by_hand`) : régénéré depuis la branche back, il apportait sept autres routes non branchées.

### Screener › Présélection mondiale — écarter les activités exclues (F175, back 3-3c)

Une case et un choix de méthodologie (MSCI Islamic ou S&P Shariah, jamais les deux) sous le tri : `exclude_activities` part sur la MÊME route `/screener/global`, aucune requête de plus. `activityExclusionView` et `exclusionPaginationLine` (`utils/activityExclusion.js`, pur), `ActivityExclusionBlock.jsx`, libellés `activityExclusionLabels.js` (dix activités MSCI, neuf S&P ; code inconnu = son code). Fixture de la vraie route, application entière montée dans le back, vrais services (`gen_screener_activites_2026_12_29.py`) : `region=sa` retire 9 lignes sur 25, dont Al Rajhi (1120.SR), Alinma et Albilad ; `region=fr` retire 4 banques et assureurs, garde « en partie » Airbus, Safran, Thales, Dassault (défense), et 6 lignes sans industrie. `tests/activitesExclues.test.jsx`. Règles :
- **Chaque ligne retirée est NOMMÉE** (nom, industrie, activité en français) : une banque islamique tombe avec les autres, l'exception publiée ne se lisant pas sur un libellé — montrée, pas cachée. Aucune teinte.
- **Une ligne gardée n'est jamais dite conforme** : gardées « en partie », sans industrie, au libellé inconnu ou à la fiche illisible ont leur liste. Les quatre réserves `not_served` sont dites en français ; une clé inconnue ne s'affiche pas.
- **La pagination compte les lignes de la SOURCE** (« Lignes 1 à 25 de la source sur 382 (avant vérification) · 16 affichée(s) ») : `offset` avance des lignes lues, retirées comprises. Une page entièrement retirée le dit et garde « Suivant ».
- **Le plafond de 100 lignes avec la case n'est pas recopié** : le 422 du back est rendu tel quel. Délai porté à 60 s pour ce seul cas (10 lignes en 17 s par le relais MCP de production, 25 en 25 s sur le poste à froid, le 29/12).

### Portefeuille › Synthèse — cours vérifiés (F176, back 20-2)

Sous les positions ouvertes, HORS de la garde de `/summary` (son propre hook `useCloseCheck`, monté au défilement par `LazySection`) : `GET /portfolio/close-check` confronte les clôtures qui valorisent chaque ligne (Yahoo, la série de `/history`) à Twelve Data sur les 60 dernières séances closes. `closeCheckView` (`utils/closeCheck.js`, pur), `CloseCheckCard.jsx`, libellés `closeCheckLabels.js`. Production lue au MCP le 29/12 : 4 lignes recoupées sur 5, 60 séances sur 60 chacune, écart maximal 0,00036 à 0,00054 pb ; AIXA.DE `second_source_not_covered`. Fixtures : `cours_verifies_production_2026_12_29.json` (ce corps) et `cours_verifies_2026_12_29.json`, vraie route sur base d'exemple dont le SECOND AVIS EST FABRIQUÉ depuis la référence (pas de clé Twelve Data sur le poste ; RIO +25 pb sur une séance et une séance retirée, AIXA.DE en 404), dit dans sa provenance. `tests/coursVerifies.test.jsx`. Règles :
- **Contrôle, jamais verdict** : une ligne sans séance signalée dit « aucune séance au-delà de 10 points de base », jamais que le cours est bon ; aucune teinte. Laquelle des deux sources a raison ne se déduit pas de l'écart.
- **Une ligne `checked: false` n'a ni écart ni compte (« — »)** : le back sert `max_abs_bps: null`, un zéro se lirait « rien à signaler ». Sa raison en français ; une raison inconnue ne s'écrit pas, la ligne reste « Non vérifiée ».
- **Un écart sous 0,01 pb s'écrit « moins de 0,01 pb »**, pas « 0,00 pb » (toute la production du 29/12). Écart d'une séance signalée signé sur la valeur arrondie, en pb. Les cours sont NUS : la réponse ne porte pas leur devise.
- Séances d'un seul côté (`only_reference`, `only_second`) et cours de référence figé (`frozen_reference_sessions`) nommés par date sous le tableau. La `note` du back n'est pas rendue : elle porte une clé brute.
- Le gel `back_routes_2026_12_25.json` reçoit la route À LA MAIN (`_provenance.ajout_manuel_cours_verifies`) ; délai 60 s (deux sources lues en série à froid).

### Portefeuille › Transactions — brut et retenue d'un dividende (F177, back 22-3b)

Deux cases sous le montant, sur `DIVIDEND` seulement : « Dividende brut (devise) » et « Retenue à la source (devise) », lues sur le relevé, en devise native. Aucune route de plus : `POST`/`PUT /portfolio/transactions` les acceptent, `GET` les sert. `transactionPayload` et `baseRuleRefusal` (`utils/transactionForm.js`, pur). Fixture de la vraie route sur une base SQLite d'exemple, montants d'exemple (`gen_dividende_brut_retenue_2026_12_29.py`) : création, modification, `PUT` sans les clés (gardées), `PUT` à `null` (vidées), quatre refus. `tests/dividendeBrutRetenue.test.jsx` (14 tests, 11 rouges avant), `check:transaction`. Règles :
- **Les deux clés partent TOUJOURS sur un dividende, vides comprises** : le `PUT` du back CONSERVE les valeurs quand la clé manque au corps et ne les vide que sur un `null` envoyé ; ne pas les envoyer rendrait une case vidée sans effet. Aucun autre type ne les porte (la base les y refuse).
- **Vide = `null`, jamais 0** (placeholder « — ») : une retenue de 0 est une mesure (RIO, ADR britannique), une case vide dit « pas encore saisi ». Aucun calcul entre brut, retenue et reçu : la base ne l'impose pas (EOG tronque le centime, RIO paie des frais de dépositaire).
- **Les règles de la base se disent en français** : le back sert « Refusée par la base : règle ck_transactions_… » ; `BASE_RULES` traduit les six règles de 22-3a (ensemble, retenue ≤ brut, reçu ≤ brut, positifs, réservés au dividende). Une règle inconnue garde le message servi tel quel, jamais avalé. Aucune règle n'est rejouée côté front : la base reste seule juge.

### Financiers › À une date — les comptes tels que connus à une date passée (F188, back R121-1)

Sixième vue de Financiers (`/actions/:s/financiers/a-une-date?date=AAAA-MM-JJ`), seule à lire `GET /ticker/{s}/fundamentals/as-of?date=` (back `#1525`), une requête par date choisie, aucune sans date. La date vit dans l'adresse ; le sélecteur est borné à aujourd'hui, le serveur reste juge (422 rendu avec sa phrase). `utils/fundamentalsAsOf.js` (pur), `components/fundamentals/AsOfSection.jsx`, hook `useTickerFundamentalsAsOf.js` (24 h, 422 non retenté), `npm run check:fundamentals-as-of`, `tests/fondamentauxAUneDate.test.jsx`. Fixture de la vraie route, application entière, vrai `EDGARService`, SEC réelle : `fundamentals_as_of_2026_12_30.json` (`gen_fundamentals_as_of_2026_12_30.py` : RIO au 15/03/2022, EOG au 15/03/2024, TTAN au 15/03/2024, RIO au 01/06/2018, RIO.L en 404, date future en 422), recoupée au MCP le 30/12. Le gel `back_routes_2026_12_25.json` reçoit la route À LA MAIN (`_provenance.ajout_manuel_fondamentaux_a_une_date`). Règles :
- **L'exercice est écrit sur CHAQUE ligne**, jamais supposé commun : RIO au 15/03/2022 sert le passif courant de 2017, EOG au 15/03/2024 les actions de fin d'exercice 2012.
- **`revised` : la valeur d'alors, et celle d'aujourd'hui à côté avec son dépôt** (« corrigé depuis : 21 115 M $ aujourd'hui (20-F du 23/02/2024) ») ; aucune flèche, aucun écart calculé, aucune teinte. `absent_today` dit ; statut inconnu = son code. Le pied compte les chiffres connus et corrigés, sans rien en conclure.
- **Montants en millions sans arrondi perdu** (« 21 094 M $ », jamais « 21,09 Md ») : sinon 8 258 contre 8 236 M $ d'impôt se liraient presque pareil. BPA en « $ par action » à quatre décimales au plus, actions comptées, unité inconnue écrite après le nombre.
- **Rien de connu** (`annual_reports_known: 0`) : la raison servie en français (`not_yet_public`, `before_xbrl`, `index_does_not_reach_date`, `index_unavailable`, code inconnu dit comme tel) et le premier rapport déposé après, jamais un tableau vide. Un poste vide : `not_reported_by_date` = « non déposé à cette date », jamais 0.

### Synthèse — ratios des filtres charia MSCI et S&P (F191, back lot 3-1b)

Décision de Daoudi, ticket back `#1557` : « afficher les ratios, les seuils et les données manquantes, sans aucun verdict halal, c'est moi qui tranche ». Carte pleine largeur `ShariahRatiosCard` dans `OverviewTab`, juste SOUS le `BlockGroup` (donc sous « Statut halal ») et avant la fiche synthèse ; aucun seuil n'entre dans le bloc halal lui-même. Sur `GET /ticker/{s}/shariah-ratios` (famille `SHARIAH_RATIOS`), hook `useTickerShariahRatios.js` (6 h, 404 non retenté), vue pure `utils/shariahRatios.js`, libellés `components/halal/shariahRatiosLabels.js`, `npm run check:shariah-ratios`, `tests/ratiosCharia.test.jsx`. La route quitte `PENDING_ROUTES` et entre aux `backRoutes` de Synthèse (affichées 171 → 172). Fixture de la vraie route, application entière, vrai `YFinanceService` : `shariah_ratios_2026_12_31.json` (`gen_shariah_ratios_2026_12_31.py` : EOG, TMDX, NVO, CRWV, ZZZZQ en 404 ; Yahoo muet SIMULÉ pour le 503), recoupée au MCP de production le 31/12 (EOG 16,23 % / 12,03 %, TMDX 48,60 % / 14,84 %). Règles :
- **Deux blocs côte à côte, jamais mêlés** : MSCI (actif total, trois ratios) et S&P (capitalisation moyenne de 36 mois, deux ratios, fenêtre et mois comptés dits).
- **`value_pct` est déjà en pour cent** : aucune multiplication (le check la cherche). Seuils écrits tels que servis (marge d'entrée, seuil, zone de sortie ou « sans zone de sortie » ; maximum et marge en points), page citée ; aucun écart au seuil calculé.
- **La position face au seuil est le libellé SERVI de `readings`**, jamais traduit en statut ; un code inconnu reste son code. Aucun statut d'ensemble, aucune teinte (une seule couleur neutre), aucun mot de verdict (le check et le test les cherchent).
- **Un `null` montre sa raison**, jamais « non conforme » : ADR (NVO) « comptes en DKK, capitalisation en USD : aucune conversion n'est faite » (les deux devises servies) ; cotée depuis moins de 36 mois (CRWV) avec sa première clôture et la note servie ; ligne du bilan absente nommée (`missing_inputs`) avec la règle MSCI servie. Un `null` sans raison servie reste un « — » seul, aucune raison inventée.
- Notes servies rendues telles quelles : loyers capitalisés dans la dette, créances absentes chez S&P, part des produits d'intérêts (« minorant, pas la tolérance de 5 % »), et `not_served` sous « Ce que ce bloc ne calcule pas ». Pointes de cours écartées nommées par date.
- Yahoo muet (503) : « aucun ratio n'est calculé sur une lecture partielle », jamais lu comme une non-conformité ; symbole inconnu (404 nu) a sa phrase.

### Marchés › Indices — un indice sur tout son historique (F192, back R89-1c)

Décision de Daoudi, ticket back `#1557` (A, deuxième écran). Dans le sous-onglet Indices SEULEMENT (`<IndicesTab detail />` dans `IndicesPanel` ; l'Aperçu monte `IndicesTab` sans la fiche et ne lit pas la route), un clic sur le nom d'un indice du tableau ouvre `IndexDetail` dessous, sur `GET /markets/indices/{symbol}`, une requête au clic ; l'indice ouvert vit dans l'adresse (`/marches/indices?indice=GSPC`, code SANS accent circonflexe, la route l'accepte), et seul un des douze indices de cours part au back (`indexCode`, `INDEX_DETAIL_CODES`, confrontés par le check à `valid_symbols` du 422 réel). **Le VIX n'a pas de fiche** (une volatilité, pas le prix d'un panier : le back le refuse) : son nom reste un texte et une phrase sous le tableau le dit. `utils/indexDetail.js` (pur) reprend `sectorDetailView` (même moteur, `app/services/market_detail.py`) et n'ajoute que le nom servi, le nombre de séances, l'échantillonnage des rendements glissants et les jours jusqu'au niveau retrouvé ; les blocs sont ceux de `SectorDetail.jsx` (`Level`, `Drawdown`, `Rolling`, `Months`, `Distribution`). Règles : **la base servie s'écrit sous la courbe**, « cours de l'indice, dividendes non réinvestis » (jamais la phrase des ETF sectoriels, qui réinvestissent) ; la séance du jour encore ouverte est dite écartée (`excluded_partial`) ; la note de saisonnalité servie (six indices sur douze, essais non indépendants) est rendue telle quelle ; les fenêtres glissantes se chevauchent, et c'est écrit ; aucune prévision, aucune teinte. Sans Yahoo : la raison servie (`INDEX_DETAIL_REASON_LABELS`), un code inconnu reste son code. Fixture de la vraie route `index_detail_2027_01_01.json` (vrai `YFinanceService` : ^GSPC depuis 1928, pire baisse -86,19 % du 16/09/1929 au 01/06/1932 ; ^FCHI ; ^N225 ; sans Yahoo SIMULÉ ; 422 réel sur ^VIX ; `gen_index_detail_2027_01_01.py`), recoupée au MCP de production le 01/01/2027 (^FCHI : 9 356 séances depuis le 01/03/1990). `npm run check:index-detail`, `tests/indiceDetail.test.jsx`. La route quitte `PENDING_ROUTES` (affichées 172 → 173, en attente 2 → 1).
