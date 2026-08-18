# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm install
npm run dev        # Vite dev server on :5173 (host: true)
npm run build      # production build to dist/
npm run preview    # serve dist/ on :5173
```

There is no test runner, linter, formatter, or TypeScript in this project. Verification is done by running `npm run dev` and looking at the page. `npm start` is the Railway production entrypoint (`vite preview` on `$PORT`); `vite.config.js` whitelists `*.up.railway.app` for preview.

Requires `.env` with `VITE_API_BASE_URL` (see `.env.example`); defaults to `http://localhost:8000`. `VITE_WM_URL` optionally overrides the WorldMonitor iframe host.

## Stack

React 18 + Vite, plain JSX (no TS), React Router v6, TanStack Query v5, axios, Tailwind, `lightweight-charts` (price charts) and `recharts` (macro/fundamentals charts), `lucide-react` icons.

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

Routes are declared inline in `src/main.jsx`. `/ticker/:symbol` is a layout route: `TickerPage` renders `Sidebar + TopBar + TickerHeader + TickerTabs` and an `<Outlet/>`, and the eight tabs under `src/pages/ticker-tabs/` are child routes (`overview`, `prices`, `fundamentals`, `valuation`, `smart-money`, `analysts`, `calendar`, `news`). Adding a tab means: route in `main.jsx`, entry in `TickerTabs`, file in `ticker-tabs/`.

Top-level pages (`DashboardHome`, `PortfolioPage`, `MarketsPage`, `MacroPage`, `Monde`) each repeat the shell manually — `<div className="min-h-screen bg-bg text-text-primary flex"><Sidebar/><div className="flex-1 flex flex-col min-w-0"><TopBar/><main .../></div></div>`. There is no shared layout component; match the existing markup when adding a page, and register it in `NAV_ITEMS` in `Sidebar.jsx`.

`MarketsPage` uses local `useState` sub-tabs (not routes) for indices/forex/commodities. `Monde` is just an iframe onto an external WorldMonitor app, configured in `src/config/worldMonitor.js`.

## Conventions

**Language.** The UI is French. All labels, empty states, error strings, and row labels are French; numbers and dates are formatted with `fr-FR` / `date-fns` `fr` locale via `src/utils/format.js` and `src/utils/date.js`. Code identifiers and comments stay English-ish, but user-facing strings must be French.

**Missing data never throws.** Formatters return `'—'` for null/undefined/NaN. Normalizers return `null` or `[]`, never partial garbage. Components handle **four** states explicitly, in this order:

1. `isLoading` → `<LoadingSkeleton/>`
2. `data.unavailable` → `<DataUnavailable reason={data.detail}/>` — see the coverage contract below
3. `isError` or no data → `<DataUnavailable reason="…" />`
4. content

`SmartMoneyTab` is the reference implementation (both `InsidersPane` and `HoldersPane`). The `unavailable` check must come **before** `isError`: a coverage limit is not a failure, and reporting it as one tells the user to retry something that will never change.

**Out-of-coverage is a value, not an error.** The five back families backed by EDGAR/13F (`holders`, `insiders`, `filings`, `filings/search`, `fundamentals/long`) answer `404` with a flat body `{error: "out_of_coverage", detail, symbol}` when the ticker is outside SEC coverage — a non-US issuer, typically. The ticker exists; the resource does not, and never will.

`fetchTickerData` intercepts exactly that case — a 404 **and** `error === "out_of_coverage"` — and returns `{unavailable: true, detail, symbol}` instead of throwing. Every other status, and any 404 without that marker (`"Ticker X introuvable"`), still throws. `fetchTickerPeers` does the same for its own `data_unavailable` marker.

The marker then has to survive the pipeline: **`extract*` normalizers must pass it through** rather than collapsing it to `null` (`extractHolders` and `extractInsiderTransactions` both do), so the component can render the back's own `detail` rather than a generic reason.

Only `holders` and `insiders` consume an EDGAR family today. `filings` and `fundamentals/long` are declared in `TICKER_FAMILIES` but no hook calls them yet — the Fondamentaux tab uses `fundamentals`, not `fundamentals/long`. They inherit this handling for free when they get wired; the state branch is what needs adding in their component, not the fetch logic.

**Two styling systems coexist, deliberately.** Most of the app uses Tailwind semantic tokens defined in `tailwind.config.js` — `bg-bg-card`, `border-border`, `text-text-secondary`, `text-semantic-positive`, `rounded-card`, `text-xxs`. Use the tokens, not raw hex or default Tailwind grays. The `src/components/markets/**` subtree instead uses inline `style` objects driven by `markets/colors.js` (`SEMANTIC_COLORS`, `pnlTextHex`, `heatmapColors`), which is a saturated palette tuned for heatmaps. Chart components carry their own local `COLORS` constant because charting libs need hex, not classes. Follow whichever system the surrounding subtree uses.

**Numeric display.** Financial figures use `font-mono font-tabular` (the `font-tabular` utility is defined in `index.css`) so columns align.

**Shared primitives** live in `src/components/ui/` and are re-exported from `src/components/ui/index.js` — import from `'../../components/ui'`, and add new primitives to that barrel.

**Display labels are table-driven**, not inline: `markets/labels.js`, `macro/labels.js` and `smart-money/labels.js` map backend keys (`SP500`, `HANG_SENG`, `GOLD`, `routine_selling`, `BREADTH_UP`) to French display names and grouping. Backend keys should never reach the screen raw — an unknown key renders nothing rather than leaking. Verdict vocabularies stay separate on purpose: `ACCUMULATION`/`DISTRIBUTION`/`NEUTRE` is the insider flow, `BREADTH_UP`/`BREADTH_DOWN`/`BREADTH_STABLE` is 13F breadth, and the two must never be mapped onto each other.

**lightweight-charts** requires splitting chart creation and data injection into two separate `useEffect`s — creating and populating in one effect breaks on first load (fixed in `0eda8ac`). Preserve that split in `PricesChart.jsx` / `PriceChart.jsx`.

## Git

Work happens on `feat/<slug>` or `fix/<slug>` branches merged into `main` via PR. Commit subjects are lowercase conventional-commit style with a descriptive tail, e.g. `fix: smart money tab consumes edgar shape, renders signal block, 4 distinct states`.
