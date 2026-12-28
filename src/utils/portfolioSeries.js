/**
 * Mise en forme des deux courbes du portefeuille — AUCUN calcul.
 *
 * Ce module renomme des clés et joint deux listes par leur date. Il n'additionne
 * rien, ne convertit rien, ne dérive aucun taux : chaque nombre qui sort d'ici
 * est un nombre que le back a servi. C'est la règle du chantier, et elle est
 * plus stricte ici qu'ailleurs parce que la tentation est grande — une courbe
 * de valeur invite à calculer des variations que personne n'a mesurées.
 *
 * ## `??` partout, jamais `||`, aucun test de vérité
 *
 * `value_eur` peut valoir `null` : le back le sert ainsi quand aucune ligne
 * n'est valorisable ce jour-là, parce qu'un portefeuille sans prix ne vaut pas
 * zéro — on ignore ce qu'il vaut. Un `|| 0` ferait plonger la courbe au fond du
 * graphique, et `!value` confondrait un portefeuille vide avec un portefeuille
 * inconnu. Recharts casse la ligne tout seul sur un `null`, ce qui est
 * exactement ce qu'il faut.
 *
 * ## Les deux courbes sont JOINTES PAR DATE, pas par index
 *
 * Le back garantit le même calendrier des deux côtés — `/benchmark` LIT celui
 * de `/history` au lieu de le reconstruire (back #74, §9.3). La jointure par
 * date n'en est pas moins ce qui rend cette garantie vérifiable au lieu de
 * l'exiger : si un jour les deux listes divergeaient d'une date, l'appariement
 * par index décalerait silencieusement toute une courbe contre l'autre, et le
 * lecteur comparerait deux dates différentes sans rien voir. Joint par date,
 * l'écart produit un trou visible.
 */

const isMissing = (value) =>
  value === null || value === undefined || Number.isNaN(value);

/**
 * `/portfolio/history` — forme v1.
 *
 * `carried_forward` n'existe PAS par point : le seul signal est
 * `stale_lines.length > 0`, et `carried_forward_points` en est le compte
 * agrégé. Les deux ne sont donc pas deux informations, c'en est une seule vue
 * de deux façons — et le compte vient du back, il n'est pas recompté ici.
 */
export function normalizePortfolioHistory(payload) {
  if (!payload) return null;

  const points = Array.isArray(payload.points) ? payload.points : [];

  return {
    unavailableReason: payload.unavailable_reason ?? null,
    baseCurrency: payload.base_currency ?? null,
    calendarRule: payload.calendar_rule ?? null,
    stalePricePolicy: payload.stale_price_policy ?? null,
    maxCarryForwardDays: payload.max_carry_forward_days ?? null,
    priceSeries: payload.price_series ?? null,
    fxSource: payload.fx_source ?? null,
    fxRule: payload.fx_rule ?? null,
    // `0` et `null` ne disent pas la même chose : `0` affirme qu'un taux a
    // servi et qu'il était du jour même, `null` qu'aucun taux n'a servi.
    fxMaxStalenessDays: payload.fx_max_staleness_days ?? null,
    note: payload.note ?? null,
    from: payload.from ?? null,
    to: payload.to ?? null,
    sessions: payload.sessions ?? null,
    completePoints: payload.complete_points ?? null,
    carriedForwardPoints: payload.carried_forward_points ?? null,
    periodRequested: payload.period_requested ?? null,
    tickers: payload.tickers ?? [],
    tickersPriced: payload.tickers_priced ?? [],
    silentSources: payload.silent_sources ?? [],
    points: points.map((point) => ({
      date: point.date ?? null,
      valueEur: point.value_eur ?? null,
      linesHeld: point.lines_held ?? null,
      linesPriced: point.lines_priced ?? null,
      staleLines: point.stale_lines ?? [],
      unpricedLines: point.unpriced_lines ?? [],
      complete: point.complete ?? null,
    })),
  };
}

/**
 * `/portfolio/benchmark` — forme v4 (la v3 reste lue : v4 n'ajoute que la
 * datation du cours de l'indice).
 *
 * Ici `carried_forward` EST un booléen par point, là où `/history` sert une
 * liste. La différence de forme dit la différence de fond : la courbe de valeur
 * suit sept lignes et doit nommer lesquelles sont reportées, le benchmark n'en
 * a qu'une. Ne pas les uniformiser.
 *
 * `xirr_window_days` est lu à la RACINE pour les deux taux : le bloc
 * `benchmark` n'en porte pas, et le bloc `portfolio` en a un qui vaut le même.
 * Inventer une fenêtre propre au benchmark reviendrait à lire un champ absent.
 */
export function normalizePortfolioBenchmark(payload) {
  if (!payload) return null;

  const points = Array.isArray(payload.points) ? payload.points : [];
  const portfolio = payload.portfolio ?? {};
  const benchmark = payload.benchmark ?? {};

  return {
    unavailableReason: payload.unavailable_reason ?? null,
    shapeVersion: payload.shape_version ?? null,
    method: payload.method ?? null,
    priceSeries: payload.price_series ?? null,
    symbol: payload.benchmark_symbol ?? null,
    currency: payload.benchmark_currency ?? null,
    name: payload.benchmark_name ?? null,
    rationale: payload.benchmark_rationale ?? null,
    valuationDate: payload.valuation_date ?? null,
    cashFlows: payload.cash_flows ?? null,
    annualized: payload.annualized ?? null,
    // LA fenêtre, à la racine. Elle vaut pour les deux taux et pour l'écart.
    xirrWindowDays: payload.xirr_window_days ?? null,
    horizonWarning: payload.horizon_warning ?? null,
    horizonWarningBelowDays: payload.horizon_warning_below_days ?? null,
    amountsWithoutNetCashFlow: payload.amounts_without_net_cash_flow ?? null,
    calendarRule: payload.calendar_rule ?? null,
    fxSource: payload.fx_source ?? null,
    fxRule: payload.fx_rule ?? null,
    fxMaxStalenessDays: payload.fx_max_staleness_days ?? null,
    carriedForwardPoints: payload.carried_forward_points ?? null,
    sessions: payload.sessions ?? null,
    caveats: Array.isArray(payload.caveats) ? payload.caveats : [],
    portfolio: {
      xirr: portfolio.xirr ?? null,
      xirrUnavailableReason: portfolio.xirr_unavailable_reason ?? null,
      finalValueEur: portfolio.final_value_eur ?? null,
      // Servi aussi dans ce bloc, et identique à celui de la racine. On garde
      // les deux plutôt que d'en déduire l'un de l'autre : le jour où ils
      // divergeraient, on veut le voir, pas le masquer.
      xirrWindowDays: portfolio.xirr_window_days ?? null,
      firstCashFlow: portfolio.first_cash_flow ?? null,
    },
    benchmark: {
      xirr: benchmark.xirr ?? null,
      xirrUnavailableReason: benchmark.xirr_unavailable_reason ?? null,
      finalValueEur: benchmark.final_value_eur ?? null,
      units: benchmark.units ?? null,
      firstPriceNative: benchmark.first_price_native ?? null,
      lastPriceNative: benchmark.last_price_native ?? null,
      // v4 (back D91-1) : de quel jour date ce cours, et d'où il vient.
      lastPriceDate: benchmark.last_price_date ?? null,
      lastPriceSource: benchmark.last_price_source ?? null,
      lastPricePricedAt: benchmark.last_price_priced_at ?? null,
    },
    // Bloc absent avant la v4 ; `closeBehind: null` = non jugé, jamais « à jour ».
    sessionCheck: payload.session_check
      ? {
          session: payload.session_check.session ?? null,
          exchangeCalendar: payload.session_check.exchange_calendar ?? null,
          closeBehind: payload.session_check.close_behind ?? null,
        }
      : null,
    // EN POINTS de pourcentage, pas en pourcentage. Le champ est déjà multiplié
    // par 100 côté back : 0,4770 - 0,3857 = 0,0913 sert 9,1310. Le passer à
    // `formatPercent` afficherait « +913,10 % ». Le composant le rend avec
    // `formatNumber` et l'unité « pt » — le formateur se choisit sur l'unité,
    // pas sur le voisin. Même leçon que `PayVsPerformanceChart`.
    deltaAnnualizedPt: payload.delta_annualized_pt ?? null,
    deltaValueEur: payload.delta_value_eur ?? null,
    points: points.map((point) => ({
      date: point.date ?? null,
      valueEur: point.value_eur ?? null,
      units: point.units ?? null,
      carriedForward: point.carried_forward ?? null,
    })),
  };
}

/**
 * Un axe unique pour les deux courbes, joint par date.
 *
 * Rend `[{ date, portfolioValue, benchmarkValue, … }]`. Une date absente d'un
 * côté y laisse `null` : recharts brise la courbe concernée et laisse l'autre
 * intacte, ce qui est la lecture juste — une série manque, l'autre non.
 */
export function mergeValueSeries(history, benchmark) {
  const rows = new Map();

  const rowFor = (date) => {
    if (!rows.has(date)) {
      rows.set(date, {
        date,
        portfolioValue: null,
        benchmarkValue: null,
        portfolioStale: false,
        portfolioStaleLines: [],
        portfolioLinesHeld: null,
        portfolioLinesPriced: null,
        portfolioUnpricedLines: [],
        portfolioPartial: false,
        benchmarkStale: false,
        benchmarkUnits: null,
      });
    }
    return rows.get(date);
  };

  for (const point of history?.points ?? []) {
    if (!point.date) continue;
    const row = rowFor(point.date);
    row.portfolioValue = point.valueEur;
    // LE signal de report côté portefeuille : la liste, pas un drapeau servi.
    row.portfolioStale = (point.staleLines?.length ?? 0) > 0;
    row.portfolioStaleLines = point.staleLines ?? [];
    row.portfolioLinesHeld = point.linesHeld;
    row.portfolioLinesPriced = point.linesPriced;
    row.portfolioUnpricedLines = point.unpricedLines ?? [];
    // F168-2 : `complete: false` AVEC une valeur = la somme des seules lignes
    // cotées. Le point existe, mais il est bas sans que rien n'ait été vendu
    // (gel du 28/12 : 14 séances sur 149). Le drapeau est SERVI, jamais
    // déduit d'une baisse ; sans valeur, la courbe se brise déjà seule.
    row.portfolioPartial = point.complete === false && !isMissing(point.valueEur);
  }

  for (const point of benchmark?.points ?? []) {
    if (!point.date) continue;
    const row = rowFor(point.date);
    row.benchmarkValue = point.valueEur;
    // Côté benchmark, le drapeau EST servi. On le lit, on ne le déduit pas.
    row.benchmarkStale = point.carriedForward === true;
    row.benchmarkUnits = point.units;
  }

  return [...rows.values()].sort((a, b) => (a.date < b.date ? -1 : 1));
}

/**
 * F168-2 (constat Z2-4) — la phrase sous la courbe quand des séances ne
 * valorisent pas toutes les lignes détenues. Elle cite les DEUX comptes servis
 * (`complete_points` sur `sessions`) sans les soustraire. Rien quand tout est
 * complet, ni quand un compte manque (back antérieur) : on ne dit pas ce qu'on
 * ne sait pas.
 */
export function partialValueSentence(history) {
  const complete = history?.completePoints;
  const sessions = history?.sessions;
  if (isMissing(complete) || isMissing(sessions) || complete >= sessions) return null;
  return (
    `${complete} séance${complete > 1 ? 's' : ''} sur ${sessions} valorise${complete > 1 ? 'nt' : ''} ` +
    'toutes les lignes détenues. Sur les autres, la valeur ne compte que les lignes cotées ce ' +
    'jour-là : la courbe y baisse sans que rien n’ait été vendu. Ces séances sont marquées d’un point rouge.'
  );
}

export { isMissing };
