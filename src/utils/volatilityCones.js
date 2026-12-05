/**
 * Lecture de `GET /ticker/{symbol}/volatility-cones` (back #157).
 *
 * Logique PURE, comme `riskMetrics.js` : le dépôt n'a pas de lanceur de tests
 * (cf. `CLAUDE.md`), `scripts/check-cones-iv.mjs` rejoue ces fonctions sur les
 * payloads produits par le service du back lui-même, et les composants ne sont
 * qu'un rendu au-dessus.
 *
 * ## CE QU'UN CÔNE EST, ET LE SEUL MOT QUI COMPTE
 *
 * Pour huit longueurs de fenêtre (10 à 252 séances), la distribution de la
 * volatilité réalisée glissante sur TOUT l'historique disponible — min, p25,
 * médiane, p75, max — la valeur **courante** de cette même fenêtre, et son
 * **percentile** dans sa propre distribution.
 *
 * **UN PERCENTILE EST UNE COORDONNÉE.** Il ne dit NI ce que la volatilité va
 * faire ensuite, NI si son niveau est souhaitable pour qui que ce soit. Le back
 * sert `params.is_forecast: false` et sa définition du percentile en clair ;
 * l'écran relaie les deux et n'ajoute aucune lecture. C'est la raison pour
 * laquelle il n'y a ici aucune zone nommée, aucune teinte qui change avec le
 * chiffre, et aucune flèche : `check:cones-iv` les grep.
 *
 * ## LE REFUS PARTIEL EST LE CAS LE PLUS INSTRUCTIF, ET IL S'AFFICHE
 *
 * Le seuil des 1 000 séances de `/volatility` n'est PAS hérité : un cône
 * n'estime aucun paramètre. Chaque fenêtre porte le sien — cinq fenêtres NON
 * CHEVAUCHANTES, servi dans l'unité du payload par `observations_required`.
 *
 * Mesuré sur TTAN (457 séances, dont le GARCH est entièrement vide) :
 * **cinq fenêtres servies sur huit, trois refusées**, chacune avec ses DEUX
 * comptes — W=252 sort `observations: 205` contre `observations_required: 1009`,
 * et `independent_windows: 1` contre `5` requises. L'écran montre les cinq ET
 * nomme les trois : un refus partiel informe, un refus global non. Le compteur
 * remplace le chiffre, exactement comme sur `/portfolio/performance` — d'où la
 * réutilisation de son `observationsText` plutôt qu'une seconde copie.
 *
 * ## CE QUI EST BORNÉ, CE QUI NE L'EST PAS, ET POURQUOI ON LE VÉRIFIE
 *
 * Une volatilité annualisée n'est pas bornée : mesuré sur les quatre séries,
 * `distribution.max_pct` monte à **1 114,08 %** (TTAN, fenêtre de 10). Aucune
 * jauge dont la largeur serait cette grandeur, et aucun plafonnement — garde de
 * front #67, où 6,35 avait été mesuré sur la rotation d'ISDW. D'où un tableau
 * de nombres, et pas un ruban.
 *
 * Un percentile, lui, EST borné par construction (`below_or_equal / total`).
 * Mais on le **vérifie dans le payload** au lieu de le supposer :
 * `percentileInRange` est posé par comparaison aux bornes servies, et un
 * percentile hors bornes serait rendu SANS repère de position plutôt que ramené
 * dans l'intervalle. Un `Math.min` dirait 100 là où la donnée dirait autre
 * chose ; `check:cones-iv` grep les deux. Mesuré sur les 29 fenêtres servies
 * des quatre séries : toutes dans l'intervalle, de 5,79 % à 99,50 %.
 *
 * ## LA DEVISE EST CELLE DE COTATION, ET CE CHIFFRE NE SE RAPPROCHE DE RIEN
 *
 * `params.fx_converted: false`, `params.measured_in: "quotation_currency"`,
 * `currency` portant la devise réelle (`GBp` sur RIO.L, `EUR` sur AIXA.DE).
 * **Ce n'est donc pas comparable à `volatility_annualized_pct.eur` de
 * `/portfolio/risk`**, qui convertit pour que ses lignes soient combinables en
 * une covariance. Deux chiffres justes, deux questions, à ne pas réconcilier —
 * et `currencyNotice` le dit à l'écran plutôt que dans un commentaire.
 */

import { formatNumber, formatPercent } from './format.js';
import { observationsText } from './riskMetrics.js';
import { sessionCloseLines } from './sessionClose.js';

const isMissing = (v) => v === null || v === undefined || Number.isNaN(v);

const NB = ' ';

/** Les bornes d'un percentile, telles que la définition servie les implique. */
export const PERCENTILE_FLOOR = 0;
export const PERCENTILE_CEILING = 100;

export const CONE_STATUS_COMPUTED = 'computed';

/**
 * LA SEULE RAISON DE REFUS DE CETTE CASE, et elle ne se confond pas avec celle
 * du GARCH. `insufficient_history` porte ici sur la longueur de l'historique
 * relativement à UNE fenêtre, pas sur l'estimation d'un modèle : les deux
 * vocabulaires restent séparés, comme `riskLabels.js` le fait déjà pour les
 * raisons de dégradation de `/volatility`.
 */
export const CONE_REASONS = {
  insufficient_history:
    'historique trop court pour cette fenêtre : le jeu de comparaison serait ' +
    'fait de fenêtres qui se recouvrent presque entièrement',
};

export function coneReasonLabel(reason) {
  if (!reason) return null;
  return CONE_REASONS[reason] ?? reason;
}

/** « 1 ligne de 5 fenêtres disjointes » — le seuil RÉEL, dans son unité. */
export function independentWindowsText(available, required) {
  if (isMissing(available) || isMissing(required)) return null;
  return `${formatNumber(available, 0)} / ${formatNumber(required, 0)} fenêtres disjointes`;
}

/** Une volatilité annualisée servie en POURCENTAGE par le back. Jamais convertie. */
export function conePctText(value, { decimals = 2 } = {}) {
  if (isMissing(value)) return '—';
  return formatPercent(value, { alreadyPercent: true, decimals, withSign: false });
}

/**
 * LE PERCENTILE, et la VÉRIFICATION de ses bornes plutôt que leur supposition.
 *
 * `inRange: false` n'est pas un cas observé — c'est le cas qu'on refuse de
 * plafonner s'il arrive. Le composant rend alors le nombre sans repère de
 * position : un repère hors de sa piste serait illisible, un repère ramené dans
 * la piste serait faux.
 */
export function percentileView(percentile) {
  if (isMissing(percentile)) {
    return { value: null, text: '—', inRange: false };
  }
  const inRange = percentile >= PERCENTILE_FLOOR && percentile <= PERCENTILE_CEILING;
  return {
    value: percentile,
    text: formatPercent(percentile, { alreadyPercent: true, withSign: false }),
    inRange,
  };
}

/** Une ligne de cône → ce que la table affiche. Forme COMPLÈTE, refus compris. */
function coneRow(raw) {
  if (!raw) return null;
  const refused = raw.status !== CONE_STATUS_COMPUTED;
  const current = raw.current ?? {};
  const dist = raw.distribution ?? {};
  const mm = raw.min_max_sessions ?? {};
  return {
    window: raw.window_sessions ?? null,
    status: raw.status ?? null,
    refused,
    reason: raw.reason ?? null,
    reasonLabel: coneReasonLabel(raw.reason),
    observations: raw.observations ?? null,
    observationsRequired: raw.observations_required ?? null,
    // Le compteur montré À LA PLACE du chiffre : même fonction que
    // `/portfolio/performance` et `/risk-metrics`, pas une seconde copie.
    observationsText: observationsText(raw.observations, raw.observations_required),
    independentWindows: raw.independent_windows ?? null,
    independentWindowsRequired: raw.independent_windows_required ?? null,
    independentWindowsText: independentWindowsText(
      raw.independent_windows,
      raw.independent_windows_required
    ),
    current: {
      pct: current.annualized_pct ?? null,
      percentile: percentileView(current.percentile),
      windowFirstSession: current.window_first_session ?? null,
      windowLastSession: current.window_last_session ?? null,
    },
    distribution: {
      minPct: dist.min_pct ?? null,
      p25Pct: dist.p25_pct ?? null,
      medianPct: dist.median_pct ?? null,
      p75Pct: dist.p75_pct ?? null,
      maxPct: dist.max_pct ?? null,
    },
    // Min et max ne sont PAS des quantiles : ce sont deux séances réelles, et
    // leur date est la seule chose qui empêche de les lire comme des bornes de
    // la distribution. Le back les sert à part pour cette raison.
    minSession: mm.min_window_last_session ?? null,
    maxSession: mm.max_window_last_session ?? null,
    firstWindowLastSession: raw.first_window_last_session ?? null,
  };
}

/**
 * LE PAYLOAD → CE QUE L'ÉCRAN LIT.
 *
 * Trois états hors payload, et aucun n'est confondu avec un autre :
 *
 *   `unavailable`  404 `out_of_coverage` — AUCUNE fenêtre n'atteint son seuil,
 *                  et le `detail` du back porte les deux comptes de la plus
 *                  courte. Intercepté par `fetchTickerData`.
 *   `not_found`    404 SANS le marqueur `out_of_coverage`. Re-mesuré le
 *                  2026-10-10 APRÈS la fusion de la PR back #157 (`main` back
 *                  = `841d641`) : la route sert, et son unique 404 nu est
 *                  `TickerNotFoundError` →
 *                  `{"detail":"Ticker ZZZZNOPE introuvable"}`. La lecture
 *                  précédente — « la route n'est pas encore déployée » — était
 *                  un artefact de déploiement capturé AVANT la fusion, pas un
 *                  terme du contrat. L'écran ne dit donc plus rien d'un
 *                  déploiement : il dit ce qui est mesurable ici, à savoir que
 *                  ce refus ne porte pas le marqueur d'un historique
 *                  insuffisant, et il rend le `detail` servi tel quel.
 *   `null`         rien n'est encore arrivé.
 */
export function volatilityConesView(response) {
  if (!response) return null;
  if (response.unavailable) {
    return { state: 'unavailable', detail: response.detail ?? null };
  }
  if (response.notFound) {
    return { state: 'not_found', detail: response.detail ?? null };
  }
  const d = response.data;
  if (!d) return null;

  const rows = (d.cones ?? []).map(coneRow);

  return {
    state: 'served',
    symbol: d.symbol ?? null,
    asOf: d.as_of ?? null,
    sessionLines: sessionCloseLines(d.session_check, 'Cônes calculés'),
    computedAt: d.computed_at ?? null,
    currency: d.currency ?? null,
    exchangeTimezone: d.exchange_timezone ?? null,
    shapeVersion: d.shape_version ?? null,
    rows,
    served: rows.filter((r) => !r.refused),
    refusedRows: rows.filter((r) => r.refused),
    coverage: {
      sessions: d.coverage?.sessions ?? null,
      returnsUsed: d.coverage?.returns_used ?? null,
      firstSession: d.coverage?.first_session ?? null,
      lastSession: d.coverage?.last_session ?? null,
      windowsRequested: d.coverage?.windows_requested ?? null,
      windowsServed: d.coverage?.windows_served ?? null,
      windowsRefused: d.coverage?.windows_refused ?? null,
    },
    params: {
      lookbackPeriod: d.params?.lookback_period ?? null,
      interval: d.params?.interval ?? null,
      intervalReason: d.params?.interval_reason ?? null,
      estimator: d.params?.estimator ?? null,
      returnType: d.params?.return_type ?? null,
      annualizationFactor: d.params?.annualization_factor ?? null,
      windows: d.params?.windows ?? [],
      quantiles: d.params?.quantiles ?? [],
      quantileMethod: d.params?.quantile_method ?? null,
      percentileDefinition: d.params?.percentile_definition ?? null,
      minIndependentWindows: d.params?.min_independent_windows ?? null,
      fxConverted: d.params?.fx_converted ?? null,
      measuredIn: d.params?.measured_in ?? null,
      isForecast: d.params?.is_forecast ?? null,
      dividendAdjustment: d.params?.dividend_adjustment ?? null,
    },
    // Servie VERBATIM, comme les hypothèses de `/risk-metrics` : deux
    // descriptions du même compromis divergeraient au premier ajustement.
    note: d.note ?? null,
  };
}

/**
 * CE QUE L'HISTORIQUE CONTIENT, en une phrase, avec ses deux dates.
 *
 * `lookback_period` vaut `max` et ce n'est pas un détail : c'est ce qui fait la
 * différence avec le `5y` du GARCH et le `10y` de `/risk-metrics`, qui vivent
 * tous deux sur le même onglet. Mesuré : AAPL part du 1980-12-12.
 */
export function coverageLine(view) {
  const c = view?.coverage;
  if (!c) return null;
  if (isMissing(c.sessions)) return null;
  const span =
    c.firstSession && c.lastSession ? ` du ${c.firstSession} au ${c.lastSession}` : '';
  return (
    `${formatNumber(c.sessions, 0)} séances${span}, ` +
    `${formatNumber(c.returnsUsed, 0)} rendements exploités · ` +
    `${formatNumber(c.windowsServed, 0)} des ${formatNumber(c.windowsRequested, 0)} ` +
    'fenêtres atteignent leur seuil'
  );
}

/**
 * LA DEVISE, ET LE CHIFFRE AVEC LEQUEL CELUI-CI NE SE RAPPROCHE PAS.
 *
 * Phrase posée à l'écran et non reléguée en commentaire : la mesure du dépôt
 * côté GARCH donne 67,36 % contre 67,73 % sur AIXA.DE selon qu'on convertit ou
 * non — un écart assez petit pour qu'on les confonde, assez grand pour que ce
 * soit faux.
 */
export function currencyNotice(view) {
  if (!view || view.state !== 'served') return null;
  if (view.params.fxConverted !== false) return null;
  const cur = view.currency ? ` (${view.currency})` : '';
  return (
    `Mesuré dans la devise de cotation${cur}, sans aucune conversion de change. ` +
    'Ce chiffre ne se rapproche donc pas de la volatilité en euros du ' +
    'portefeuille, qui convertit pour que ses lignes se combinent : deux ' +
    'mesures justes, deux questions différentes.'
  );
}

/**
 * CE QUE LE CÔNE N'EST PAS, dit avec le champ qui le dit.
 *
 * `is_forecast: false` est servi même dans un payload entièrement refusé. Le
 * GARCH est juste à côté sur le même onglet et sert, lui, une variance
 * conditionnelle à H+1 : les deux ne se remplacent pas et ne se réconcilient
 * pas — sur AAPL, la fenêtre de 252 séances vaut 24,69 % et n'a aucune raison
 * d'égaler le H+1 du modèle.
 */
export function forecastNotice(view) {
  if (!view || view.state !== 'served') return null;
  if (view.params.isForecast !== false) return null;
  return (
    'Aucune projection : chaque chiffre est une volatilité déjà réalisée sur des ' +
    'clôtures observées, et le percentile situe la fenêtre courante parmi les ' +
    'autres fenêtres du même historique. La carte voisine, elle, ajuste un ' +
    'modèle et porte sur la séance suivante — les deux ne se remplacent pas.'
  );
}

/**
 * LA DÉFINITION DU PERCENTILE, SERVIE — et le compte de fenêtres disjointes qui
 * va avec.
 *
 * `independent_windows` est servi À CÔTÉ du chiffre parce que le seuil est un
 * plancher, pas un confort : TTAN sert sa fenêtre de 90 avec un percentile de
 * 95,91 % sur exactement **cinq** fenêtres disjointes, et un lecteur qui veut
 * une barre plus haute l'applique lui-même. On sert la position, l'appelant
 * décide.
 */
export function percentileDefinitionLine(view) {
  const p = view?.params;
  if (!p?.percentileDefinition) return null;
  const floor = isMissing(p.minIndependentWindows)
    ? ''
    : ` Seuil appliqué par fenêtre : ${formatNumber(p.minIndependentWindows, 0)} fenêtres` +
      ' disjointes au minimum, et le compte réel reste affiché à côté de chaque ligne.';
  return `${p.percentileDefinition}.${floor}`;
}

/** L'estimateur et l'intervalle, nommés parce qu'il en existe d'autres. */
export function methodLine(view) {
  const p = view?.params;
  if (!p) return null;
  const parts = [];
  if (p.estimator) parts.push(`estimateur ${p.estimator}`);
  if (p.returnType) parts.push(`rendements ${p.returnType}`);
  if (p.interval) parts.push(`intervalle ${p.interval}`);
  if (!isMissing(p.annualizationFactor)) {
    parts.push(`annualisation sur ${formatNumber(p.annualizationFactor, 0)}${NB}séances`);
  }
  if (p.quantileMethod) parts.push(`quantiles par ${p.quantileMethod}`);
  if (p.lookbackPeriod) parts.push(`historique ${p.lookbackPeriod}`);
  return parts.length ? parts.join(' · ') : null;
}
