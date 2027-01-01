import axios from 'axios';
import {
  EN_TETE_PROPRIETAIRE,
  effacerJeton,
  lireJeton,
  poserJeton,
} from './ownerSession';
import { coverageRefusalFromError } from '../utils/nonUsCoverage';

const baseURL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';

// Clé partagée d'accès à l'API, lue à la compilation par Vite.
//
// CE QU'ELLE EST, ET CE QU'ELLE N'EST PAS. Ce front est un SPA statique :
// tout ce que Vite injecte finit dans le bundle servi au navigateur, donc
// cette valeur est lisible par quiconque ouvre les devtools. Elle fait passer
// l'API de « ouverte à qui connaît l'URL » à « ouverte à qui regarde » — elle
// arrête le balayage opportuniste et l'indexation, pas quelqu'un qui veut
// entrer. Ne jamais la présenter comme une authentification, et ne jamais
// mettre ici un secret dont la fuite coûterait quelque chose.
//
// Le back mesurait avant ce chantier : un `curl` sans aucun en-tête servait
// `/api/v1/portfolio/transactions`, c'est-à-dire le portefeuille nominatif.
const apiKey = import.meta.env.VITE_API_KEY;

// En-tête omis plutôt qu'envoyé vide quand la variable n'est pas posée : un
// `X-FinTerminal-Key: ""` déclencherait quand même le préflight CORS, pour
// une valeur que le back compterait de toute façon comme absente.
//
// À SAVOIR — un en-tête personnalisé n'est pas dans la liste blanche CORS,
// donc chaque appel devient préflighté : le navigateur émet un `OPTIONS`
// avant le `GET`. Le back annonce `access-control-max-age: 600`, donc un
// préflight par URL distincte et par tranche de 10 minutes. Mesuré à 60-200 ms
// contre une API dont les appels vont de 70 ms à 10 s. C'est le prix du
// mécanisme, il est connu et accepté.
const headers = {
  'Content-Type': 'application/json',
  ...(apiKey ? { 'X-FinTerminal-Key': apiKey } : {}),
};

export const apiClient = axios.create({
  baseURL,
  timeout: 20000,
  headers,
});

// --- Identifiant PROPRIÉTAIRE (D244, étape 2) -------------------------------
//
// La clé partagée ci-dessus n'est pas une authentification, et le dépôt le dit
// partout. Les routes personnelles — portefeuille, watchlist, fonds, halal —
// se ferment par un identifiant que Daoudi saisit à l'exécution, jamais par
// une valeur compilée dans le bundle.
//
// Deux intercepteurs, et c'est tout ce que le front a à faire :
//
//   REQUÊTE — l'en-tête part sur CHAQUE appel dès qu'un jeton est détenu, pas
//   seulement sur les routes personnelles. Le back décide ce qui est personnel
//   (`app/owner_access.py` dérive les motifs depuis ses propres routes) ; une
//   liste recopiée ici divergerait à la première route ajoutée, et c'est
//   exactement le défaut que ce dépôt a déjà payé quatre fois avec les
//   compteurs d'outils MCP. Le coût est nul : l'appel est déjà préflighté par
//   `X-FinTerminal-Key`, et un en-tête de plus ne rajoute pas de préflight.
//
//   RÉPONSE — un 401 efface le jeton. C'est le SEUL statut qui l'efface : un
//   403 n'est pas un défaut d'identifiant, un 503 est une panne, et effacer
//   sur l'un ou l'autre déconnecterait l'écran pour une raison qui n'a rien à
//   voir. L'erreur remonte telle quelle ensuite — l'intercepteur n'avale
//   jamais rien.
apiClient.interceptors.request.use((requete) => {
  const jeton = lireJeton();
  if (jeton) {
    requete.headers = requete.headers ?? {};
    requete.headers[EN_TETE_PROPRIETAIRE] = jeton;
  }
  return requete;
});

apiClient.interceptors.response.use(
  (reponse) => reponse,
  (error) => {
    if (error.response?.status === 401) effacerJeton();
    return Promise.reject(error);
  }
);

/**
 * Ouvre la session du propriétaire. Le mot de passe N'EST JAMAIS stocké :
 * il part dans le corps, le back rend un jeton signé, et seul le jeton est
 * gardé.
 *
 * Trois sorties, et un refus n'est pas une panne :
 *   - `{ ok: true, expiresIn }` ;
 *   - `{ ok: false, refus: 'mot_de_passe' }` sur 401 ;
 *   - `{ ok: false, refus: 'trop_de_tentatives', detail }` sur 429 ;
 *   - `{ ok: false, refus: 'non_configure', detail }` sur 503 — le back n'a
 *     pas de mot de passe posé, ce qui est un état de configuration et pas
 *     une faute de saisie.
 * Tout autre statut remonte en exception.
 */
export async function connecterProprietaire(motDePasse) {
  try {
    const { data } = await apiClient.post('/api/v1/auth/login', {
      password: motDePasse,
    });
    const pose = poserJeton(data?.token, data?.expires_in);
    if (!pose) return { ok: false, refus: 'jeton_absent', detail: null };
    return { ok: true, expiresIn: data?.expires_in ?? null };
  } catch (error) {
    const statut = error.response?.status;
    const detail = error.response?.data?.detail ?? null;
    if (statut === 401) return { ok: false, refus: 'mot_de_passe', detail };
    if (statut === 429) return { ok: false, refus: 'trop_de_tentatives', detail };
    if (statut === 503) return { ok: false, refus: 'non_configure', detail };
    throw error;
  }
}

/**
 * Ferme la session. Le jeton local est effacé MÊME si l'appel échoue : le but
 * est que ce navigateur n'en porte plus, et une panne réseau ne doit pas
 * laisser l'écran connecté. Le `logout` du back ne sert qu'à retirer le
 * cookie posé en local.
 */
export async function deconnecterProprietaire() {
  try {
    await apiClient.post('/api/v1/auth/logout');
  } catch {
    /* sans effet sur l'effacement local, qui suit */
  } finally {
    effacerJeton();
  }
}

// Le 404 `out_of_coverage` est le contrat back UNIFIÉ des familles adossées à
// EDGAR/13F (holders, insiders, filings, filings/search, fundamentals/long,
// ownership-filings, governance, quality, short-interest, filing-alerts,
// shareholder-returns, valuation-bands, relative-valuation, cost-of-capital,
// dcf) :
// le ticker existe, mais la SEC ne couvre pas les émetteurs non-US. La donnée
// est absente par nature et le restera — ce n'est pas une panne. On la traduit
// en valeur pour que le composant rende <DataUnavailable/> avec le message du
// back, au lieu d'un état d'erreur qui annonce à tort un incident.
//
// L'interception est volontairement étroite : SEUL un 404 dont le corps porte
// `error: "out_of_coverage"`. Tout autre statut, et tout 404 sans ce marqueur
// (« Ticker introuvable » par exemple), remonte tel quel.
//
// `params` est optionnel : `filings/search` (`q`), `analyst-actions`,
// `estimate-revisions` et `quality` (`years`) portent une chaîne de requête. Passé à axios, il
// est encodé par lui — une recherche contenant `&` ou `#` ne casse pas l'URL.
export async function fetchTickerData(symbol, family, params) {
  try {
    const { data } = await apiClient.get(
      `/api/v1/ticker/${symbol}/${family}`,
      params ? { params } : undefined
    );
    return data;
  } catch (error) {
    const body = error.response?.data;
    const refusal = coverageRefusalFromError(error.response?.status, body, symbol);
    if (refusal) return refusal;
    throw error;
  }
}

// Le texte d'UN document de résultats, en parties. Le back lit la SEC jusqu'à
// 18 s avant son 503 : le délai d'axios (20 s) serait trop juste.
export async function fetchTickerEarningsDocument(symbol, params) {
  const { data } = await apiClient.get(`/api/v1/ticker/${symbol}/earnings-documents`, {
    params,
    timeout: 30000,
  });
  return data;
}

export async function fetchPortfolioSummary() {
  const { data } = await apiClient.get('/api/v1/portfolio/summary');
  return data;
}

// Voyant de la barre d'état (F1-d). Sans `deep` : la version profonde
// interroge réellement chaque source amont, ce qu'un voyant relu chaque minute
// n'a pas à faire. Délai court : un back qui ne répond pas en 8 s se lit
// « injoignable » sans attendre les 20 s des autres appels.
export async function fetchHealth() {
  const { data } = await apiClient.get('/api/v1/health', { timeout: 8000 });
  return data;
}

// Portefeuille vide => le back rend 404 `out_of_coverage` : il n'y a aucune
// position à mesurer, et il n'y en aura pas tant qu'aucune transaction n'est
// saisie. Même interception étroite que `fetchTickerData` — SEUL un 404 dont le
// corps porte le marqueur. Un 503 (source de prix en panne) reste une erreur et
// remonte tel quel, parce que celui-là se retente.
export async function fetchPortfolioRisk() {
  try {
    const { data } = await apiClient.get('/api/v1/portfolio/risk');
    return data;
  } catch (error) {
    const body = error.response?.data;
    if (error.response?.status === 404 && body?.error === 'out_of_coverage') {
      return { unavailable: true, detail: body.detail ?? null };
    }
    throw error;
  }
}

// `/history` et `/benchmark` n'ont AUCUN marqueur à intercepter, à l'inverse
// des deux fetchers ci-dessus. Le back y répond `200` avec `points: []` et un
// `unavailable_reason` quand il n'a rien à tracer — jamais 404, jamais 503.
// Une absence de courbe est donc une VALEUR que le composant lit dans le
// payload, pas une exception à traduire ici. Leur envelopper une interception
// « par symétrie » inventerait un cas que le back ne produit pas.
export async function fetchPortfolioHistory() {
  const { data } = await apiClient.get('/api/v1/portfolio/history');
  return data;
}

export async function fetchPortfolioBenchmark() {
  const { data } = await apiClient.get('/api/v1/portfolio/benchmark');
  return data;
}

// LES DEUX PANNEAUX DU SOUS-ONGLET BENCHMARK. Rien à intercepter ici non
// plus, et pour une raison écrite dans le contrat du back
// (`docs/benchmark-isdw-composition.md` §1) : les deux rendent TOUJOURS 200,
// jamais 404 ni 503, précisément pour que le front n'ait qu'UN chemin à gérer
// — lire `unavailable_reason`, dont les six valeurs sont disjointes.
//
// Les enveloppant « par symétrie » avec l'interception `out_of_coverage`
// inventerait un cas que ces routes ne produisent pas.
//
// `/composition` ne touche pas la base : elle ne décrit que le FONDS, donc
// elle répond même `DATABASE_URL` absente. `/sector-gaps` lit `/summary`.
//
// **Objet métier NU** : pas d'enveloppe `{source, data}`. C'est la forme des
// endpoints *ticker*, et tous les `/portfolio/*` servent à plat.
export async function fetchBenchmarkComposition() {
  const { data } = await apiClient.get(
    '/api/v1/portfolio/benchmark/composition'
  );
  return data;
}

export async function fetchBenchmarkSectorGaps() {
  const { data } = await apiClient.get(
    '/api/v1/portfolio/benchmark/sector-gaps'
  );
  return data;
}

// Performance HORS FLUX (TWR) du portefeuille, contre ISDW.L. Toujours un 200 :
// une absence (`no_valuation`, `incomplete_valuation`…) arrive dans
// `unavailable_reason`, comme sur `/history` et `/benchmark`. Rien à
// intercepter ici.
export async function fetchPortfolioPerformance() {
  const { data } = await apiClient.get('/api/v1/portfolio/performance');
  return data;
}

// Stress tests historiques 2008 / 2020 / 2022 sur l'exposition d'AUJOURD'HUI.
//
// MÊME interception que `/risk`, et pour la même raison écrite dans le
// contrat du back : 404 `out_of_coverage` quand le portefeuille est vide — il
// n'y a aucune exposition à stresser, et il n'y en aura pas tant qu'aucune
// transaction n'est saisie. Un 503 (série de référence ou historiques de prix
// manquants) reste une erreur et remonte tel quel : celui-là se retente, et
// sans référence aucun épisode ne peut être daté.
//
// **Objet métier NU**, comme tous les `/portfolio/*` : pas d'enveloppe
// `{source, data}`. Rien à déballer.
export async function fetchPortfolioHistoricalStress() {
  try {
    const { data } = await apiClient.get('/api/v1/portfolio/stress/historical');
    return data;
  } catch (error) {
    const body = error.response?.data;
    if (error.response?.status === 404 && body?.error === 'out_of_coverage') {
      return { unavailable: true, detail: body.detail ?? null };
    }
    throw error;
  }
}

// LIVRE FICTIF DE L'ÉQUIPE DU FONDS — lecture seule, et il n'existe AUCUNE
// route d'écriture sous `/fund` (le back le vérifie par un test). Enveloppe
// `{source, data, family}` ; toujours 200 : une base muette arrive en
// `source: "none"` + `unavailable_reason`, que `utils/fundBook.js` distingue
// d'un livre vide. Rien à intercepter ici.
export async function fetchFundBook() {
  const { data } = await apiClient.get('/api/v1/fund/book');
  return data;
}

export async function fetchFundScorecard() {
  const { data } = await apiClient.get('/api/v1/fund/scorecard');
  return data;
}

// D'où vient la variation de valeur du livre (F172) : effet du cours et effet
// du change, ligne par ligne. Même enveloppe de refus, toujours 200.
export async function fetchFundAttribution() {
  const { data } = await apiClient.get('/api/v1/fund/attribution');
  return data;
}

// Le journal des propositions, du plus récent au plus ancien. Aucun paramètre :
// le `limit` par défaut du back (100) est celui qu'on veut, et `window.truncated`
// dit la coupe s'il y en a une.
export async function fetchFundProposals() {
  const { data } = await apiClient.get('/api/v1/fund/proposals');
  return data;
}

// COMITÉ NOTÉ — trois lectures, toujours 200, même enveloppe de refus que le
// livre. Aucun paramètre : les `limit` par défaut du back (50 affirmations,
// 100 agents) sont mesurés sous le plafond de transport, et chaque réponse dit
// sa coupe (`window.truncated`).
export async function fetchFundCommittee() {
  const { data } = await apiClient.get('/api/v1/fund/committee');
  return data;
}

export async function fetchFundCommitteeScores() {
  const { data } = await apiClient.get('/api/v1/fund/committee/scores');
  return data;
}

export async function fetchFundCommitteeRanking() {
  const { data } = await apiClient.get('/api/v1/fund/committee/ranking');
  return data;
}

// LISTES D'EXCLUSION PUBLIÉES — trois lectures, aucune route d'écriture (le
// back le garantit : la clé partagée part dans le bundle). Toujours 200 : une
// base fermée arrive en `source: "none"` + `unavailable_reason`, que
// `utils/exclusions.js` distingue d'une liste vide et d'un « non ».
export async function fetchExclusionsCheck(symbols) {
  const { data } = await apiClient.get('/api/v1/exclusions/check', {
    params: { symbols: symbols.join(',') },
  });
  return data;
}

export async function fetchExclusionSources() {
  const { data } = await apiClient.get('/api/v1/exclusions/sources');
  return data;
}

// Un filtre absent n'est pas transmis : `source=` vide serait une source inconnue.
// Le `limit` par défaut du back (100) suffit, `window.truncated` dit la coupe.
export async function fetchExclusions({ source, q } = {}) {
  const params = {};
  if (source) params.source = source;
  if (q) params.q = q;
  const { data } = await apiClient.get('/api/v1/exclusions', { params });
  return data;
}

export async function fetchMarketsIndices() {
  const { data } = await apiClient.get('/api/v1/markets/indices');
  return data;
}

// Un indice de cours en détail (F192, back R89-1c) : `code` sans accent
// circonflexe (« GSPC »), la route l'accepte ainsi. Un indice hors des douze —
// le VIX compris — répond 422 : ce n'est pas un état vide.
export async function fetchMarketsIndexDetail(code) {
  const { data } = await apiClient.get(`/api/v1/markets/indices/${encodeURIComponent(code)}`);
  return data;
}

export async function fetchMarketsForex() {
  const { data } = await apiClient.get('/api/v1/markets/forex');
  return data;
}

// Une paire en détail sur les fixings BCE (F179, back R89-2d) : `pair` en
// « EURUSD ». Une paire hors des dix répond 422 : ce n'est pas un état vide.
export async function fetchMarketsForexDetail(pair) {
  const { data } = await apiClient.get(`/api/v1/markets/forex/${encodeURIComponent(pair)}`);
  return data;
}

export async function fetchMarketsCommodities() {
  const { data } = await apiClient.get('/api/v1/markets/commodities');
  return data;
}

// Les neuf matières premières par catégorie : séance, semaine, mois, un an
// (badges de catégorie). Série du DÉTAIL (contrat le plus proche, changements
// d'échéance sans raccord), pas le contrat coté des cartes. Toujours 200.
export async function fetchMarketsCommoditiesPerformance() {
  const { data } = await apiClient.get('/api/v1/markets/commodities-performance');
  return data;
}

// Une matière première en détail (F180, back R89-3b) : `code` en « BRENT ».
// Hors des neuf, la route répond 422 : ce n'est pas un état vide.
export async function fetchMarketsCommodityDetail(code) {
  const { data } = await apiClient.get(`/api/v1/markets/commodities/${encodeURIComponent(code)}`);
  return data;
}

// Cours mensuels de la Banque mondiale (« Pink Sheet »). Les trois routes
// répondent toujours 200 : `source: "none"` porte la raison. Le catalogue est
// sans les points ; les notes ne sont rattachées à aucune série.
export async function fetchPinkSheetCatalogue() {
  const { data } = await apiClient.get('/api/v1/macro/commodities/pink-sheet');
  return data;
}

export async function fetchPinkSheetSeries(key, months) {
  const { data } = await apiClient.get('/api/v1/macro/commodities/pink-sheet/series', { params: { keys: key, months } });
  return data;
}

export async function fetchPinkSheetDefinitions() {
  const { data } = await apiClient.get('/api/v1/macro/commodities/pink-sheet/definitions');
  return data;
}

// Catalogue des signaux de la littérature (back P18). Toujours 200 :
// `source: "none"` porte la raison. La fiche d'un acronyme inconnu sort en 404,
// une réponse, rendue en valeur.
export async function fetchResearchSignals(params) {
  const { data } = await apiClient.get('/api/v1/research/signals', { params });
  return data;
}

export async function fetchResearchSignal(acronym) {
  try {
    const { data } = await apiClient.get(`/api/v1/research/signals/${encodeURIComponent(acronym)}`);
    return data;
  } catch (err) {
    if (err?.response?.status === 404) return { notFound: true };
    throw err;
  }
}

// Calendrier des IPO, 30 jours glissants, Finnhub seul.
//
// Aucune interception : le back ne lève jamais sur ce chemin. Finnhub muet ou
// non configuré → `200` avec `source: "none"` et `data: []` ; Finnhub joint
// sans IPO annoncée → `source: "finnhub"` et `data: []`. Les deux se
// distinguent par `source`, dans le composant — pas par une exception ici.
export async function fetchMarketsIpoCalendar() {
  const { data } = await apiClient.get('/api/v1/markets/ipo-calendar');
  return data;
}

// Futures VIX, sept indices Cboe, un an de SKEW (back #307, R23-2).
//
// Aucune interception : la route rend toujours 200. Cboe muet → `source:
// "none"` et un `status` par bloc ; client absent → `data: null`. Un bloc muet
// n'est donc jamais traduit ici en liste vide.
export async function fetchMarketsVolatility() {
  const { data } = await apiClient.get('/api/v1/markets/volatility');
  return data;
}

// Part du volume hors bourse déclarée vendue à découvert, S&P 500, une entrée
// par séance (back R72-2b #1507, F182). Lue dans le jeu du soir : toujours 200.
export async function fetchMarketsOffExchangeShortShare() {
  const { data } = await apiClient.get('/api/v1/markets/offexchange-short-share');
  return data;
}

// Séances des places : ouverte, en pause ou fermée (back #399, F13).
//
// Aucune interception : sans `at`, la route rend toujours 200 (calcul local,
// sans réseau). Seul un `at` sans fuseau rend 422, et le front n'en envoie pas.
export async function fetchMarketsSessions() {
  const { data } = await apiClient.get('/api/v1/markets/sessions');
  return data;
}

// Performances des onze secteurs, lues sur les ETF SPDR (back #401, F14).
//
// Aucune interception : la route rend toujours 200. Service de cours absent ou
// aucune série lue → `source: "none"` et `unavailable_reason` ; un fonds muet
// reste une ligne `served: false` avec sa raison.
//
// P30 étape 1 : `market` (`world`, `europe`) lit les secteurs d'un autre marché
// sur la même route. États-Unis (absent ou `us`) n'envoie AUCUN paramètre : la
// requête US reste celle d'avant, octet pour octet.
const sectorMarketParams = (market) =>
  typeof market === 'string' && market !== 'us' ? { params: { market } } : undefined;

export async function fetchMarketsSectorPerformance(market) {
  const { data } = await apiClient.get('/api/v1/markets/sector-performance', sectorMarketParams(market));
  return data;
}

// Un secteur depuis la cotation de son ETF (back #1082, F128). Toujours 200 pour
// les onze fonds (`source: "none"` sans série) ; le front n'en demande pas d'autre.
// Hors États-Unis, `market` dit au back dans quel panneau chercher le fonds.
//
// `page` ({ offset, limit }) : une page de sociétés (`companies_offset`,
// `companies_limit`, back #1473), pour un pays dont un secteur compte des
// centaines de sociétés (Japon). Sans `page`, la requête est celle d'avant.
export async function fetchMarketsSectorDetail(symbol, market, page) {
  const base = sectorMarketParams(market);
  const config = page && base
    ? { params: { ...base.params, companies_offset: page.offset, companies_limit: page.limit } }
    : base;
  const { data } = await apiClient.get(`/api/v1/markets/sector-performance/${symbol}`, config);
  return data;
}

// Douze industries pendant les récessions (back #1089, F130). Toujours 200 :
// source muette → `source: "none"` et `unavailable_reason`.
export async function fetchMarketsIndustryRecessions() {
  const { data } = await apiClient.get('/api/v1/markets/industry-recessions');
  return data;
}

// Hausses, baisses, plus actifs, plus shortés (back #114, R56-2).
//
// Aucune interception : sur les quatre écrans acceptés, la route rend toujours
// 200. Yahoo muet ou service absent → `source: "none"`, `data: null` et
// `unavailable_reason`. Seul un écran hors liste rend 422, et le front n'en
// envoie aucun.
export async function fetchMarketsMovers(screen, limit = 25) {
  const { data } = await apiClient.get('/api/v1/markets/movers', { params: { screen, limit } });
  return data;
}

// Splits et regroupements à venir, toutes places (back #369, R57-2).
//
// Aucune interception : la route rend toujours 200 sur 7 à 31 jours. Yahoo muet,
// forme changée ou client absent → `source: "none"`, `data: null` et
// `unavailable_reason`. Seul `days` hors bornes rend 422, et le front n'en envoie
// aucun.
export async function fetchMarketsSplitsCalendar(days = 31) {
  const { data } = await apiClient.get('/api/v1/markets/splits-calendar', { params: { days } });
  return data;
}

export async function fetchMacroEu() {
  const { data } = await apiClient.get('/api/v1/macro/eu/dashboard');
  return data;
}

export async function fetchMacroUs() {
  const { data } = await apiClient.get('/api/v1/macro/us/dashboard');
  return data;
}

// LA CONTRAINTE QUI DESSINE CES CINQ FETCHERS EST UN BUDGET, PAS UN GOÛT.
//
// Mesuré côté back : demander les SEPT groupes de `/macro/us/extended` à froid
// coûte 63 appels FRED et 28,7 s d'attente du limiteur (1,5 req/s, rafale 20,
// dimensionné sur le plafond réel de 120 requêtes par minute). L'instance axios
// ci-dessus abandonne à 20 s : un appel « tout » à froid ne rend donc RIEN,
// jamais — pas lentement, pas partiellement.
//
// D'où l'unique signature possible : UN groupe par appel. Un groupe coûte 4 à
// 18 appels et zéro attente ; à chaud, zéro appel. La page enchaîne les
// sections au défilement, une requête chacune, jamais les sept en parallèle.
// `fetchMacroExtendedGroup` prend donc un groupe et pas une liste, pour que
// l'erreur ne soit pas exprimable.
export async function fetchMacroExtendedGroup(group) {
  const { data } = await apiClient.get('/api/v1/macro/us/extended', { params: { groups: group } });
  return data;
}

// Un taux, un taux réel ou un écart de crédit en détail (F183, back R89-4b) :
// `key` en « TREASURY_10Y », une des 37 clés des groupes `rates`, `real_rates`
// et `credit`. Une autre clé répond 422 : ce n'est pas un état vide.
export async function fetchMacroSeriesDetail(key) {
  const { data } = await apiClient.get(`/api/v1/macro/us/series/${encodeURIComponent(key)}/detail`);
  return data;
}

// Une maturité (ou un écart) de la courbe zone euro en détail (F186, back
// R89-5c) : `variant` `aaa` ou `all_ratings`, jamais l'une pour l'autre ;
// `key` `3M` à `30Y`, `10Y_2Y` ou `10Y_3M`. Une autre valeur répond 422.
export async function fetchMacroEuCurveDetail(variant, key) {
  const { data } = await apiClient.get(
    `/api/v1/macro/eu/curve/${encodeURIComponent(variant)}/${encodeURIComponent(key)}/detail`
  );
  return data;
}

// Courbe nominale et réelle à une séance, plus les comparaisons à un mois et à
// un an. 14 appels à froid, ZÉRO quand le groupe `rates` est déjà chaud — les
// deux partagent leurs entrées d'observations. Sans `date`, la séance est lue
// sur le 10 ans (continu depuis 1962).
export async function fetchMacroCurve(date) {
  const { data } = await apiClient.get('/api/v1/macro/us/curve', date ? { params: { date } } : undefined);
  return data;
}

// Courbe zone euro (BCE, back #174) : deux variantes de notation, Bund 10 ans
// à part. Répond 200 avec `data: null` et sa raison quand rien n'est servi —
// rien à intercepter ici. Une date avant le 2004-09-06 ou future est un 422,
// mais l'écran ne demande que la dernière séance.
export async function fetchMacroEuCurve() {
  const { data } = await apiClient.get('/api/v1/macro/eu/curve');
  return data;
}

// GDPNow (Fed d'Atlanta, back #315) : une ESTIMATION DE MODÈLE, deux blocs
// avec leur `status`. Répond toujours 200 (`source: none` quand rien n'a
// répondu) — rien à intercepter ici.
export async function fetchMacroGdpnow() {
  const { data } = await apiClient.get('/api/v1/macro/us/gdpnow');
  return data;
}

// Positions nettes des primary dealers (NY Fed, back #365) : 19 lignes en
// millions de dollars, chacune son `status`. Répond toujours 200 (`source:
// none` et sa raison quand rien n'a répondu) — rien à intercepter ici.
export async function fetchMacroPrimaryDealers() {
  const { data } = await apiClient.get('/api/v1/macro/primary-dealers/positions');
  return data;
}

// Positions vendeuses déclarées au Royaume-Uni et au Danemark (back #1010).
// Répond toujours 200 (`source: none` et sa raison quand aucun registre n'a
// répondu) — rien à intercepter ici.
export async function fetchShortPositionsEurope(params) {
  const { data } = await apiClient.get('/api/v1/short-positions/aggregated', { params });
  return data;
}

// Portefeuille de titres détenus par la Fed (SOMA, NY Fed, back #386) : total,
// sept postes et profil d'échéances du Trésor, en dollars. Répond toujours 200
// (`source: none` et sa raison quand rien n'a répondu) — rien à intercepter ici.
export async function fetchMacroFedHoldings() {
  const { data } = await apiClient.get('/api/v1/macro/soma/holdings');
  return data;
}

// Trésor américain, Fiscal Data (back #1449, P25/R127) : `dataset` vaut `debt`
// (dette quotidienne) ou `interest` (charge d'intérêts mensuelle). Toujours 200
// (`source: none` et sa raison quand la table est vide ou la base injoignable).
// `start` ISO ou absent (défaut du back : 365 j pour la dette, 731 pour les intérêts).
export async function fetchMacroTreasury(dataset, start) {
  const params = start ? { start } : undefined;
  const { data } = await apiClient.get(`/api/v1/macro/us/treasury/${dataset}`, { params });
  return data;
}

// Noyau OFR (back #1452, R128) : FSI, repo par segment, fonds monétaires, levier
// des hedge funds. `series` absent = les 18 séries ; `points` par série.
export async function fetchMacroOfr(series, points) {
  const params = { points };
  if (series) params.series = series;
  const { data } = await apiClient.get('/api/v1/macro/ofr/series', { params });
  return data;
}

// Note du matin (back R66). Elle compose six panneaux, dont onze lectures de
// secteurs en série : les 20 s des autres appels ne suffisent pas à froid.
export async function fetchMorningNote() {
  const { data } = await apiClient.get('/api/v1/morning-note', { timeout: 60000 });
  return data;
}

// Agenda unifié (back R71) : six calendriers lus à la suite, même délai que la
// note du matin.
export async function fetchAgenda() {
  const { data } = await apiClient.get('/api/v1/agenda', { timeout: 60000 });
  return data;
}

// Réunions du FOMC et leurs liens (site du Board, back #391). Répond toujours
// 200 (`source: none` et sa raison quand la page n'a pas été lue) — rien à
// intercepter ici.
export async function fetchFomcMeetings() {
  const { data } = await apiClient.get('/api/v1/macro/fomc/meetings');
  return data;
}

// Texte du communiqué et des minutes d'UNE réunion (son dernier jour). Le 404
// `data_unavailable` dit qu'aucune réunion ne finit ce jour-là sur la page de
// la Fed : c'est une réponse, rendue en valeur `{notFound, detail}`. Tout autre
// statut (422 compris, la section n'envoie que des dates servies) remonte.
export async function fetchFomcDocuments(meetingDate) {
  try {
    const { data } = await apiClient.get(`/api/v1/macro/fomc/meetings/${encodeURIComponent(meetingDate)}`);
    return data;
  } catch (error) {
    const body = error.response?.data;
    if (error.response?.status === 404 && body?.error === 'data_unavailable') {
      return { notFound: true, detail: body.detail ?? null };
    }
    throw error;
  }
}

// Première publication, dernière valeur et révision d'une série (millésimes
// ALFRED via FRED, back #382). Répond 200 (`source: none` et sa raison quand
// rien n'a été lu) ; une clé hors des six du panel est un 422, jamais envoyée
// par la section — rien à intercepter ici.
export async function fetchMacroRevisions(seriesKey) {
  const { data } = await apiClient.get(`/api/v1/macro/us/revisions/${encodeURIComponent(seriesKey)}`);
  return data;
}

// Eurostat par pays (back #1448) : inflation, chômage, PIB ou production
// industrielle, lus dans la base du back (jamais Eurostat à la requête). Sans
// `geo`, la dernière valeur de chaque zone ; avec `geo` (10 codes au plus) et
// `start` (AAAA-MM ou AAAA-Qn), l'historique de ces zones en plus. 200 avec
// `source: "none"` et `unavailable_reason` (`no_rows`, `store_unreachable`)
// quand rien n'est lisible ; un indicateur inconnu est un 400, jamais envoyé.
export async function fetchMacroEurostat(indicator, { geo = null, start = null } = {}) {
  const params = {};
  if (geo) params.geo = geo;
  if (start) params.start = start;
  const { data } = await apiClient.get(`/api/v1/macro/eurostat/${encodeURIComponent(indicator)}`, { params });
  return data;
}

// Une série FRED (`/macro/us/series/{clé}`) ou BCE (`/macro/eu/series/{clé}`),
// explorateur de Macro › Séries (F2-e). 200 avec `source: "none"` quand rien
// n'a répondu ; une clé inconnue est un 400, un paramètre refusé un 422 : les
// deux remontent et l'écran rend leur `detail` tel quel. Seuls les paramètres
// fournis partent (FRED : bornes, `units`, `frequency`, `aggregation_method` ;
// BCE : `start_period`).
export async function fetchMacroUsSeries(seriesKey, params = {}) {
  const { data } = await apiClient.get(`/api/v1/macro/us/series/${encodeURIComponent(seriesKey)}`, { params });
  return data;
}

// Recherche de séries FRED par mots (F59, back R27-1) : métadonnées seules.
// 200 avec `source: "none"` quand FRED n'a rien lu ; une question refusée est
// un 422 dont l'écran rend le `detail`.
export async function fetchMacroSeriesSearch(q) {
  const { data } = await apiClient.get('/api/v1/macro/us/series/search', { params: { q } });
  return data;
}

export async function fetchMacroEuSeries(seriesKey, params = {}) {
  const { data } = await apiClient.get(`/api/v1/macro/eu/series/${encodeURIComponent(seriesKey)}`, { params });
  return data;
}

// Passages des 28 détroits et canaux (FMI PortWatch, back #378). Répond
// toujours 200 (`source: none` et sa raison quand rien n'a répondu) — rien à
// intercepter ici. La route d'un port (`/macro/portwatch/ports/{id}`) n'est
// pas branchée : aucune liste de ports n'est servie pour en choisir un.
export async function fetchMacroChokepoints() {
  const { data } = await apiClient.get('/api/v1/macro/portwatch/chokepoints');
  return data;
}

// Risque géopolitique (Caldara et Iacoviello, back #1029). Toujours 200
// (`source: none` et sa raison quand le site des auteurs ne répond pas).
export async function fetchMacroGeopolitical(frequency, points) {
  const { data } = await apiClient.get('/api/v1/macro/geopolitical-risk', { params: { frequency, points } });
  return data;
}

// Banque mondiale, WDI (back #1451, R131 / P24) : croissance du PIB, inflation,
// population, 1960 →. Les deux routes LISENT une table écrite par un job ;
// toujours 200 (`source: none` et `unavailable_reason` quand rien n'est lu) —
// rien à intercepter ici. Un 422 (indicateur hors périmètre, plus de 10
// entités) n'est pas exprimable depuis l'écran, qui borne ses choix.
export async function fetchWorldBankCountry(code) {
  const { data } = await apiClient.get(`/api/v1/macro/world-bank/country/${encodeURIComponent(code)}`);
  return data;
}

// Réserves de pétrole et de gaz d'un pays (back R149-5d `#1600`) : une photo
// de 2021 du Factbook de la CIA, servie depuis un fichier statique. La route
// n'a qu'une cause de 404 — un pays hors de son panel de 40 — et la dit dans
// `detail` : c'est une limite de couverture, pas une panne. Un 404 « Not Found »
// (un back d'avant la route) reste une erreur.
export async function fetchStatePetroleumGas(code) {
  try {
    const { data } = await apiClient.get(`/api/v1/macro/states/petroleum-gas/${encodeURIComponent(code)}`);
    return data;
  } catch (err) {
    const detail = err?.response?.data?.detail;
    if (err?.response?.status === 404 && typeof detail === 'string' && detail !== 'Not Found') {
      return { outOfPanel: true, detail };
    }
    throw err;
  }
}

export async function fetchWorldBankCompare(indicator, countries) {
  const { data } = await apiClient.get('/api/v1/macro/world-bank/compare', {
    params: { indicator, countries: countries.join(',') },
  });
  return data;
}

// BRI (back #1450) : taux directeurs et crédit privé / écart crédit-PIB, lus
// dans notre base (job quotidien), jamais à la BRI. Toujours 200 : `source:
// none` et `unavailable_reason` (`no_rows`, `store_unreachable`,
// `area_not_in_dataset`) quand rien n'est servi. Sans `area`, la dernière
// valeur de chaque zone ; avec, tout l'historique (≤ 70 Ko mesurés) — la
// période se choisit à l'écran, donc `since` n'est pas envoyé.
export async function fetchMacroBisPolicyRates(area) {
  const { data } = await apiClient.get('/api/v1/macro/bis/policy-rates', area ? { params: { area } } : undefined);
  return data;
}

export async function fetchMacroBisCredit(area) {
  const { data } = await apiClient.get('/api/v1/macro/bis/credit', area ? { params: { area } } : undefined);
  return data;
}

// Série longue de la liquidité nette. Bornée au 2014-01-01 côté back (422
// avant) : sans la facilité ON RRP permanente, `RRPONTSYD` est vide les jours
// sans opération et `null ≠ 0` interdit d'y lire zéro. Défaut : deux ans.
export async function fetchMacroNetLiquidity(observationStart) {
  const { data } = await apiClient.get(
    '/api/v1/macro/us/net-liquidity',
    observationStart ? { params: { observation_start: observationStart } } : undefined
  );
  return data;
}

// Prochaines publications des onze releases FRED suivies. `days` : 1 à 90,
// défaut 30 ; hors bornes → 422 avant tout appel.
export async function fetchMacroCalendar(days = 30) {
  const { data } = await apiClient.get('/api/v1/macro/us/calendar', { params: { days } });
  return data;
}

// Positionnement COT de la CFTC. Aucune clé, source Socrata, 2 requêtes pour
// les neuf contrats côté back. Un rapport en panne met ses seuls contrats en
// `status: "unavailable"` — jamais une exception, d'où l'absence
// d'interception ici.
export async function fetchCftcPositioning(contracts) {
  const { data } = await apiClient.get(
    '/api/v1/macro/cftc/positioning',
    contracts ? { params: { contracts } } : undefined
  );
  return data;
}

// Les rapports COT d'UN contrat, ~3 ans, du plus récent au plus ancien. Même
// requête et même cache que le positionnement côté back. Toujours 200 ; hors
// des neuf contrats, 422.
export async function fetchCftcHistory(contract) {
  const { data } = await apiClient.get(
    `/api/v1/macro/cftc/positioning/${encodeURIComponent(contract)}/history`
  );
  return data;
}

// Énergie EIA — DEUX ROUTES, ET ELLES RESTENT DEUX.
//
// Le rapport pétrole et le rapport gaz sont deux publications distinctes, à
// deux jours différents (mercredi et jeudi), avec deux régimes de fraîcheur :
// le gaz écrit sa propre date de parution et la suivante, le pétrole n'a qu'un
// en-tête HTTP. Les fusionner derrière un seul fetcher obligerait la page à
// émettre deux requêtes pour une section, ce qui casse l'invariant « une
// section, une requête » que le budget FRED a imposé à cette page.
//
// Aucune clé n'est requise côté back pour l'essentiel : `ir.eia.gov` répond
// sans authentification. Seul l'écart à la moyenne 5 ans du PÉTROLE exige
// `EIA_API_KEY`, et son absence sort en `status: "unavailable"` dans le seul
// bloc `seasonal` — un 200, jamais une exception, d'où l'absence
// d'interception ici.
export async function fetchEnergyPetroleum() {
  const { data } = await apiClient.get('/api/v1/macro/energy/petroleum');
  return data;
}

export async function fetchEnergyGasStorage() {
  const { data } = await apiClient.get('/api/v1/macro/energy/gas-storage');
  return data;
}

// Les deux axes du régime macro US. Les deux routes répondent TOUJOURS 200 :
// une absence (`no_rows`, `store_unreachable`, `fred_key_missing`) arrive dans
// le corps avec sa raison, donc rien à intercepter ici. Deux fetchers et non
// un : deux sections, une requête chacune (invariant de la page Macro).
export async function fetchMacroRegimeStress(weeks = 52) {
  const { data } = await apiClient.get('/api/v1/macro/us/regime/stress', { params: { weeks } });
  return data;
}

export async function fetchMacroRegimeInflationLiquidity() {
  const { data } = await apiClient.get('/api/v1/macro/us/regime/inflation-liquidity');
  return data;
}

// Fiche d'ordre (back lots 8b-1 à 8c-1). 200 dans tous les cas servis, sauf
// une place hors des cinq recoupées : 422 avec une phrase du back. Ce 422 est
// une RÉPONSE (le choix de place est refusé), pas une panne : il revient comme
// valeur `{refused, detail}`, et toute autre erreur lève toujours.
export async function fetchOrderTicket(params = {}) {
  try {
    const { data } = await apiClient.get('/api/v1/portfolio/order-ticket', { params });
    return data;
  } catch (err) {
    const detail = err?.response?.data?.detail;
    if (err?.response?.status === 422 && typeof detail === 'string') {
      return { refused: true, detail };
    }
    throw err;
  }
}

// Simulateur d'objectif (back #394). Calcul pur, toujours 200 sur une saisie
// recevable. Le 422 est une RÉPONSE (paramètre manquant ou hors borne) et
// revient comme valeur `{refused, detail}` sous ses DEUX formes : chaîne quand
// le module refuse, liste quand FastAPI valide (`months=1201`). Toute autre
// erreur lève.
export async function fetchGoalSimulation(params) {
  try {
    const { data } = await apiClient.get('/api/v1/goal/simulate', { params });
    return data;
  } catch (err) {
    const detail = err?.response?.data?.detail;
    if (err?.response?.status === 422 && (typeof detail === 'string' || Array.isArray(detail))) {
      return { refused: true, detail };
    }
    throw err;
  }
}

// Fourchette d'un plan de versements (back #427, R50-2). Deux réponses qui ne
// sont pas des pannes et reviennent comme valeurs : le 422 d'une saisie hors
// borne (`{refused, detail}`, chaîne du module ou liste de FastAPI) et le 404
// `out_of_coverage` d'un portefeuille vide, hérité de `/risk`
// (`{unavailable, detail}`). Le 503 d'une source de prix remonte : il se retente.
export async function fetchDcaProjection(params) {
  try {
    const { data } = await apiClient.get('/api/v1/portfolio/dca/projection', { params });
    return data;
  } catch (err) {
    const status = err?.response?.status;
    const body = err?.response?.data;
    if (status === 422 && (typeof body?.detail === 'string' || Array.isArray(body?.detail))) {
      return { refused: true, detail: body.detail };
    }
    if (status === 404 && body?.error === 'out_of_coverage') {
      return { unavailable: true, detail: body.detail ?? null };
    }
    throw err;
  }
}

// Portefeuille › DCA (F2-c). `/dca` et `/dividends/calendar` répondent
// TOUJOURS 200 (une cible absente, aucun versement, un portefeuille vide sont
// des états nommés dans le corps) : rien à intercepter. Le PUT de l'objectif
// est une ÉCRITURE : son 422 remonte tel quel jusqu'au formulaire, comme ceux
// des transactions — l'avaler afficherait une saisie qui a l'air d'avoir marché.
export async function fetchPortfolioDca() {
  const { data } = await apiClient.get('/api/v1/portfolio/dca');
  return data;
}

export async function putDcaTarget({ min_eur, max_eur }) {
  const { data } = await apiClient.put('/api/v1/portfolio/dca/target', { min_eur, max_eur });
  return data;
}

export async function fetchDividendsCalendar() {
  const { data } = await apiClient.get('/api/v1/portfolio/dividends/calendar');
  return data;
}

// Dividendes versés mais pas saisis (F51). 200 toujours, carnet vide compris.
export async function fetchUnrecordedDividends() {
  const { data } = await apiClient.get('/api/v1/portfolio/dividends/unrecorded');
  return data;
}

// Dividendes par pays, lignes 2047 (F53). 200 toujours, aucun dividende compris.
export async function fetchDividendsByCountry() {
  const { data } = await apiClient.get('/api/v1/portfolio/dividends/by-country');
  return data;
}

// Fiche fiscale du compte et dates 2778-DIV (F54). 200 toujours.
export async function fetchTaxSheet() {
  const { data } = await apiClient.get('/api/v1/portfolio/tax-sheet');
  return data;
}

// Cours vérifiés (F176, back 20-2) : les clôtures de chaque ligne ouverte
// recoupées par une seconde source. 200 toujours, portefeuille vide compris.
// 60 s : à froid la route lit les deux sources ligne par ligne, EN SÉRIE (le
// second fournisseur est borné à quelques appels par minute côté back).
export async function fetchCloseCheck() {
  const { data } = await apiClient.get('/api/v1/portfolio/close-check', { timeout: 60000 });
  return data;
}

// Plus-values au format 2074 (F52). 200 toujours, aucune vente comprise.
export async function fetchCapitalGains() {
  const { data } = await apiClient.get('/api/v1/portfolio/capital-gains');
  return data;
}

// Taille selon la volatilité (lot 9b du back). La route lit `/portfolio/risk`
// par le même appel, donc elle hérite de son contrat : 404 `out_of_coverage`
// quand le portefeuille est vide, traduit en valeur comme `fetchPortfolioRisk`
// (même interception étroite). Le 503 d'une source de prix en panne remonte
// tel quel : celui-là se retente. `amount` absent = aucun panier demandé.
export async function fetchPortfolioSizing(params = {}) {
  try {
    const { data } = await apiClient.get('/api/v1/portfolio/sizing', { params });
    return data;
  } catch (error) {
    const body = error.response?.data;
    if (error.response?.status === 404 && body?.error === 'out_of_coverage') {
      return { unavailable: true, detail: body.detail ?? null };
    }
    throw error;
  }
}

// Taux EUR/USD du jour (F2-f). Corps plat `{pair, rate, usd_to_eur}`, toujours
// 200 : une source muette rend `rate: null`, pas une erreur. Ni source ni date
// servies — l'écran le dit.
export async function fetchEurUsd() {
  const { data } = await apiClient.get('/api/v1/portfolio/fx/eurusd');
  return data;
}

// R52-2 (back #545) : frais et rendements PUBLIÉS des fonds halal US, lus sur
// leurs rapports N-CSR. Ne lit rien du portefeuille. Enveloppe
// `{source, family, data}`, toujours 200 ; SEC muette → 503, qui remonte en
// erreur : rien à intercepter.
export async function fetchHalalEtfCosts() {
  const { data } = await apiClient.get('/api/v1/portfolio/halal-etf-costs');
  return data;
}

export async function fetchPortfolioMacroContext() {
  const { data } = await apiClient.get('/api/v1/portfolio/macro-context');
  return data;
}

export async function fetchScreener(params = {}) {
  const { data } = await apiClient.get('/api/v1/screener', { params });
  return data;
}

export async function fetchScreenerOptions() {
  const { data } = await apiClient.get('/api/v1/screener/options');
  return data;
}

// --- Présélection MONDIALE (`/api/v1/screener/global`) -----------------------
//
// DEUX ROUTES, DEUX RÉFÉRENTIELS, ET ELLES NE SE FONDENT PAS. `/screener`
// est servi à 100 % depuis le Postgres du back et range une ligne par PAYS DU
// SIÈGE ; celle-ci interroge la source au runtime et range une ligne par
// RÉGION DE COTATION. Mesuré côté back : notre base met 4 474 lignes sous
// « Germany » quand la source en met 72 587 sous `region=de`, parce qu'elle y
// range Francfort, Stuttgart, Munich et Xetra, cross-cotations américaines
// comprises. D'où un fetcher à part, et un `referential` servi sur chaque
// réponse pour que les deux totaux ne soient jamais additionnés.
//
// LE 422 EST UNE VALEUR, PAS UNE PANNE — et c'est la seule interception de ce
// chantier. Cette route refuse par NOM : une borne monétaire, une place
// déclarée-mais-muette, un paramètre inconnu, une taille de page au-delà du
// plafond. Le refus porte sa raison, et la laisser remonter en exception
// afficherait « le screener n'a pas pu être chargé » à la place de la phrase
// qui dit exactement quoi corriger. Même forme que l'interception
// `out_of_coverage` : étroite, sur le SEUL statut 422.
//
// `detail` arrive sous DEUX formes mesurées — une chaîne quand c'est la route
// qui refuse, une liste d'erreurs pydantic quand c'est la validation de
// FastAPI (`limit=251`) — et `refusalView` lit les deux.
//
// F175 : avec `exclude_activities`, le back lit la fiche de CHAQUE ligne de la
// page après la recherche. Mesuré le 2026-12-29 : 10 lignes en 17 s par le
// relais MCP de production, 25 lignes en 25 s sur le poste à froid — au-delà
// du délai de 20 s du client. D'où 60 s pour ce cas seulement.
const GLOBAL_SCREENER_EXCLUSION_TIMEOUT_MS = 60000;

export async function fetchGlobalScreener(params = {}) {
  try {
    const { data } = await apiClient.get('/api/v1/screener/global', {
      params,
      ...(params.exclude_activities ? { timeout: GLOBAL_SCREENER_EXCLUSION_TIMEOUT_MS } : {}),
    });
    return data;
  } catch (error) {
    if (error.response?.status === 422) {
      return { refused: true, refusedDetail: error.response.data?.detail ?? null };
    }
    throw error;
  }
}

export async function fetchGlobalScreenerOptions() {
  const { data } = await apiClient.get('/api/v1/screener/global/options');
  return data;
}

// --- Découverte -------------------------------------------------------------
//
// Six routes neuves, et AUCUNE interception d'erreur ici — délibérément.
// `fetchTickerData` traduit un 404 `out_of_coverage` en valeur parce que le
// back en produit un ; ces routes-ci n'en produisent aucun. Elles rendent
// TOUJOURS 200 : une source muette sort en `source: "none"` avec un
// `unavailable_reason` machine-lisible, parce qu'un 503 pousserait React Query
// à retenter trois fois une API interne déjà en train de refuser. Les seuls
// codes non-200 sont des 422 émis AVANT tout appel sortant, sur une clé ou une
// borne invalide — une faute de frappe ne doit pas se lire « source
// indisponible ».
//
// Envelopper ces fetchers « par symétrie » inventerait donc un cas que le back
// ne produit pas. C'est `envelope()` dans `utils/marketDiscovery.js` qui lit
// le statut, et les composants branchent dessus avant de toucher à `data`.

export async function fetchInsiderClusterBuys(params = {}) {
  const { data } = await apiClient.get('/api/v1/screener/insider-cluster-buys', {
    params,
  });
  return data;
}

export async function fetchSectors() {
  const { data } = await apiClient.get('/api/v1/markets/sectors');
  return data;
}

export async function fetchSector(key) {
  const { data } = await apiClient.get(`/api/v1/markets/sectors/${key}`);
  return data;
}

export async function fetchIndustry(key) {
  const { data } = await apiClient.get(`/api/v1/markets/industries/${key}`);
  return data;
}

/**
 * Quatre séries mensuelles depuis 1871 — 551 Ko et 4,3 s à froid, mesurés.
 *
 * `start_year` est donc un paramètre de PAGE, pas une commodité : la courbe
 * affichée n'a pas besoin des 1 868 points pour être lisible, et le back
 * calcule de toute façon sa distribution et son percentile sur l'histoire
 * COMPLÈTE avant de couper à la sortie. Réduire la fenêtre ne déplace donc
 * aucun percentile — c'est ce qui rend la coupe sans conséquence.
 */
export async function fetchMarketValuationHistory({ startYear = null } = {}) {
  const params = {};
  if (startYear) params.start_year = startYear;
  const { data } = await apiClient.get('/api/v1/markets/valuation-history', { params });
  return data;
}

/**
 * Recherche par NOM, chez la source qui connaît les cotations hors univers.
 *
 * `/screener?q=` lit `universe`, qui est un inventaire et non une autorité
 * d'existence : `AIXA` en est absent alors qu'AIXTRON cote bel et bien. Cette
 * route trouve `AIXA.DE` au premier rang. Les deux voies coexistent — celle-ci
 * pour découvrir une société, `/screener?q=` pour retrouver une ligne dont on
 * sait déjà qu'elle est dans l'univers.
 */
export async function fetchSymbolSearch(q, { limit = 10, includeLookup = false } = {}) {
  const term = (q ?? '').trim();
  if (!term) return null;
  const { data } = await apiClient.get('/api/v1/search', {
    params: { q: term, limit, include_lookup: includeLookup },
  });
  return data;
}

/**
 * LA ROUTE LA PLUS CHÈRE À FROID du chantier : jusqu'à douze cadres SEC pour
 * l'année demandée ET la précédente. Mesurée à 7,8 s le 2026-09-18.
 *
 * Le back les cache 7 jours et les partage avec `/relative-valuation`, mais le
 * premier appelant après expiration paie tout. D'où le chargement au
 * défilement côté écran et une seule requête à la fois : `metric` n'entre pas
 * dans la requête, on charge les trois indicateurs d'un coup et on choisit
 * côté client — un sélecteur qui rappellerait la route paierait trois fois le
 * même cadre.
 */
export async function fetchSectorFundamentals({ year = null } = {}) {
  const params = {};
  if (year) params.year = year;
  const { data } = await apiClient.get('/api/v1/markets/sector-fundamentals', { params });
  return data;
}

// L'univers ne couvre pas tous les tickers. Un 404 `data_unavailable` fait
// partie du contrat de l'endpoint : c'est une donnée absente, pas une panne.
// On la traduit en valeur pour que le composant rende <DataUnavailable/> au
// lieu d'un état d'erreur. Toute autre erreur remonte telle quelle.
export async function fetchTickerPeers(symbol) {
  try {
    const { data } = await apiClient.get(
      `/api/v1/ticker/${symbol}/${TICKER_FAMILIES.PEERS}`
    );
    return data;
  } catch (error) {
    const body = error.response?.data;
    if (error.response?.status === 404 && body?.error === 'data_unavailable') {
      return { unavailable: true, detail: body.detail ?? null };
    }
    throw error;
  }
}

// `/analyst-estimates` sert des prévisions de chiffres en forme FMP, avec DEUX
// sources depuis le back `feat/analysts-yfinance` : FMP puis yfinance aux
// États-Unis, yfinance seul ailleurs. La réponse nomme la source qui a servi
// (`source`), et le chemin yfinance ajoute cinq clés (`periodLabel`,
// `sourcePeriodEnd`, `yearAgoEps`, `yearAgoRevenue`, `reportedCurrency`).
//
// Deux réponses signifient « pas d'estimations à montrer », et aucune des deux
// n'est un incident à peindre en rouge ni à retenter :
//
//   404 `data_unavailable` — AUCUNE des sources du plan ne couvre le titre. Le
//   `detail` du back nomme les sources essayées et /recommendations comme
//   alternative.
//
//   503 — au moins une source est en PANNE (ou refuse : FMP rend 402 sur une
//   partie du plan souscrit) et aucune n'a répondu. Mesuré le 2026-09-17 sur
//   `AIXA`, forme portefeuille que yfinance ne connaît pas et que FMP refuse.
//   Le back le distingue du 404 pour ne pas annoncer une absence définitive.
//   Laisser remonter l'erreur ferait clignoter un bandeau d'incident à chaque
//   visite, plus des retries pour rien.
//
// Les deux cas sont traduits en valeur, mais PAS avec le même message :
// `degraded: true` distingue « une source n'a pas répondu » de « aucune source
// ne couvre ce titre ». Le `detail` du back est gardé dans les deux cas.
//
// Interception limitée à CETTE famille — ailleurs, un 503 reste une erreur qui
// se retente, conformément au commentaire de `fetchPortfolioRisk`.
export async function fetchTickerAnalystEstimates(symbol) {
  try {
    const { data } = await apiClient.get(
      `/api/v1/ticker/${symbol}/${TICKER_FAMILIES.ANALYST_ESTIMATES}`
    );
    return data;
  } catch (error) {
    const status = error.response?.status;
    const body = error.response?.data;
    if (status === 404 && body?.error === 'data_unavailable') {
      return { unavailable: true, degraded: false, detail: body.detail ?? null };
    }
    if (status === 503) {
      return { unavailable: true, degraded: true, detail: body?.detail ?? null };
    }
    throw error;
  }
}

export const TICKER_FAMILIES = {
  PROFILE: 'profile',
  QUOTE: 'quote',
  OHLCV: 'ohlcv',
  FUNDAMENTALS: 'fundamentals',
  RATIOS: 'ratios',
  ANALYST_ESTIMATES: 'analyst-estimates',
  RECOMMENDATIONS: 'recommendations',
  PRICE_TARGET: 'price-target',
  EARNINGS_SURPRISES: 'earnings-surprises',
  INSIDERS: 'insiders',
  HOLDERS: 'holders',
  DIVIDENDS_SPLITS: 'dividends-splits',
  EARNINGS_CALENDAR: 'earnings-calendar',
  // Dates clés yfinance (F2-d) : détachement, paiement, résultats, chacune
  // avec `is_upcoming` et `days_until` servis. Source unique, aucun repli.
  CALENDAR_DATES: 'calendar-dates',
  NEWS: 'news',
  FILINGS: 'filings',
  FILINGS_SEARCH: 'filings/search',
  FUNDAMENTALS_LONG: 'fundamentals/long',
  // Agrégat glissant (TTM) du back PR #152. Famille yfinance dans LES DEUX
  // univers — il n'existe aucun agrégat glissant dans les companyfacts XBRL de
  // la SEC, donc aucune gate US ici et aucun 404 `out_of_coverage` à
  // intercepter. Son refus est un 404 NU (« Ticker X introuvable »), cf.
  // `fetchTickerFundamentalsTtm`.
  FUNDAMENTALS_TTM: 'fundamentals/ttm',
  // Témoin trimestriel 10-Q du back `#495` (R2-2) : cinq postes lus dans les
  // 10-Q de la SEC, à lire À CÔTÉ des trimestres Yahoo. US seulement : une
  // cotation non US sort en 404 `out_of_coverage`, intercepté par
  // `fetchTickerData` comme les autres familles SEC.
  FUNDAMENTALS_QUARTERS: 'fundamentals/quarters',
  // Back `#1525` (R121-1). Comptes annuels tels que connus à `date` (passée),
  // lus dans les companyfacts de la SEC. Hors US : 404 `out_of_coverage`
  // intercepté ; date future ou illisible : 422, qui remonte en erreur.
  FUNDAMENTALS_AS_OF: 'fundamentals/as-of',
  // Back `#517` (R34-1b). États tels que l'émetteur les présente. Hors SEC :
  // 404 `out_of_coverage` ; titre hors du jeu ou base injoignable : 200 nommé.
  PRESENTED_STATEMENTS: 'presented-statements',
  // Back R35-1b. Chiffre d'affaires par segment et par zone, un exercice par
  // appel. Hors SEC : 404 `out_of_coverage` ; titre hors du jeu ou base
  // injoignable : 200 nommé.
  REVENUE_SEGMENTS: 'revenue-segments',
  OWNERSHIP_FILINGS: 'ownership-filings',
  GOVERNANCE: 'governance',
  SHORT_INTEREST: 'short-interest',
  VOLATILITY: 'volatility',
  PEERS: 'peers',
  // Saisie manuelle du product owner, lue en base par le back. Pas une famille
  // EDGAR : aucun 404 `out_of_coverage` ici, le back rend 200 dans les trois
  // états (`never_verified`, `verified`, `expired`) et quand sa base ne répond
  // pas (`unavailable_reason: "store_unreachable"`).
  HALAL: 'halal',
  // Back #507 (R14-1), corrigé par #510. Présence dans les fonds islamiques US,
  // lue sur leurs N-PORT. Toujours 200 pour un symbole (aucune gate US, un ISIN
  // absent est une raison servie) ; SEC muette → 503, qui remonte en erreur.
  ISLAMIC_FUNDS: 'islamic-funds',
  // Back lot 3-1b (F191). Ratios des filtres MSCI et S&P, sans statut
  // d'ensemble. 200 pour un symbole connu ; inconnu → 404 nu ; Yahoo muet → 503.
  SHARIAH_RATIOS: 'shariah-ratios',
  // Familles analystes du back `feat/analysts-yfinance`. Aucune ne lève sur une
  // absence : 200 dans tous les cas, `source: "none"` quand personne n'a servi
  // (`analyst-actions`, `growth-estimates`), `unavailable_reason` dans le
  // payload pour `estimate-revisions` (lecture de NOTRE base, sans cache).
  ESTIMATE_REVISIONS: 'estimate-revisions',
  ANALYST_ACTIONS: 'analyst-actions',
  GROWTH_ESTIMATES: 'growth-estimates',
  // Back PR #102. 404 `out_of_coverage` sous deux séances (intercepté par
  // `fetchTickerData`), 503 si la source de prix tombe, 200 avec la
  // régression suspendue si seul l'indice est muet.
  RISK_METRICS: 'risk-metrics',
  // Back #1087 (R82-1). `type` obligatoire côté écran ; 404 `out_of_coverage`
  // pour un marché sans indice ou des dépôts hors SEC.
  EVENT_STUDY: 'event-study',
  // Back PR #103, adossée à EDGAR : 404 `out_of_coverage` hors US, avant tout
  // réseau. `years` (1-40) borne les exercices servis.
  QUALITY: 'quality',
  // Back #350 (R39-1). Lettres de commentaires de la SEC, lues dans l'index
  // `submissions` déjà caché par `/filings` : aucun appel SEC de plus. 404
  // `out_of_coverage` hors US (intercepté), 404 nu sur un symbole inconnu.
  COMMENT_LETTERS: 'comment-letters',
  // Volume des sections du 10-K (back #543), lu dans un jeu hebdomadaire.
  TENK_SECTIONS: 'tenk-sections',
  // Documents de résultats SEC : la liste des 10-Q / 10-K et leurs communiqués
  // (F63), plus `foreign_reports`, les 6-K du jeu relu le mardi (R45-2). Le
  // texte d'un document : `fetchTickerEarningsDocument`. Hors US : 404
  // `out_of_coverage`.
  EARNINGS_DOCUMENTS: 'earnings-documents',
  // Alertes de dépôt SEC (`docs/filing-alerts.md`). Dixième famille derrière
  // `_require_us_coverage` : 404 `out_of_coverage` hors US, avant tout réseau.
  // `months` (1-120) et `limit` (1-400) sont refusés en 422 hors bornes, et
  // n'entrent PAS dans la clé de cache du back — élargir la fenêtre ne relit
  // rien.
  FILING_ALERTS: 'filing-alerts',
  // Les trois familles de `docs/relative-valuation.md`. Même gate que
  // `fundamentals/long`, dont elles lisent le payload sans rien recalculer.
  // `years` coupe l'historique à la sortie et ne touche JAMAIS la
  // distribution : un percentile qui changerait avec un paramètre d'affichage
  // ne voudrait plus rien dire.
  SHAREHOLDER_RETURNS: 'shareholder-returns',
  VALUATION_BANDS: 'valuation-bands',
  RELATIVE_VALUATION: 'relative-valuation',
  // `docs/reverse-dcf-wacc.md`. DEUX routes côté back, UNE seule appelée ici.
  //
  // `/dcf` embarque le payload COMPLET de `/cost-of-capital` sous
  // `data.cost_of_capital` — vérifié champ par champ en production le
  // 2026-09-18 sur les six émetteurs du jeu d'essai. Appeler les deux ferait
  // donc deux requêtes pour un seul contenu, et pire : les deux réponses
  // portent leur propre `price_date`, donc deux appels à cheval sur la
  // frontière du TTL de 15 minutes afficheraient un WACC calculé sur un cours
  // et une valeur par action calculée sur un autre, sans rien pour le dire.
  // `COST_OF_CAPITAL` est déclarée parce qu'elle est servie, pas parce qu'un
  // hook l'appelle.
  COST_OF_CAPITAL: 'cost-of-capital',
  DCF: 'dcf',
  // Back #156. TROIS sorties, et deux d'entre elles sont INDISCERNABLES chez la
  // source : une cotation connue sans options listées et un symbole qui
  // n'existe pas rendent tous deux un tuple d'échéances vide chez yfinance, et
  // aucun des deux ne lève. Le back les sépare, et le front garde la
  // séparation :
  //
  //   200 + `classification: "options_served"`               la chaîne est là
  //   200 + `classification: "known_without_listed_options"` tout à `null`,
  //         raison nommée. Mesuré le 2026-10-10 : `SAP` sert 15 échéances sur
  //         sa cotation de New York quand `SAP.DE` n'en sert AUCUNE. Ce n'est
  //         donc pas une propriété du titre mais de la cotation.
  //   404 NU                                                 symbole inconnu
  //
  // Le 404 ne porte PAS `error: "out_of_coverage"` (mesuré : corps
  // `{"detail":"Ticker ZZZZNOPE introuvable"}`), donc `fetchTickerData` le
  // laisserait remonter en erreur — d'où `fetchTickerImpliedVolatility`.
  IMPLIED_VOLATILITY: 'implied-volatility',
  // Back #157. 404 `out_of_coverage` quand AUCUNE des huit fenêtres n'atteint
  // son seuil — intercepté par `fetchTickerData`, le `detail` du back portant
  // les deux comptes de la plus courte. Le seuil des 1 000 séances de
  // `/volatility` n'est PAS hérité : chaque fenêtre porte le sien, et un refus
  // PARTIEL arrive en 200 avec ses lignes vides et leurs comptes.
  VOLATILITY_CONES: 'volatility-cones',
  // Back #331 (R31-1). Fiche synthèse : 26 chiffres relus dans huit routes,
  // sans recalcul. Toujours 200 pour un symbole connu (un outil muet ne fait
  // tomber que ses chiffres, avec leur raison) ; symbole inconnu → 404 NU,
  // qui remonte en erreur — il n'y a pas d'`out_of_coverage` ici.
  TEAR_SHEET: 'tear-sheet',
  // Back #334 (R32-1). Indicateurs calculés sur la série `1day` ENTIÈRE.
  // Toujours 200 pour un symbole connu ; symbole inconnu → 404 NU, qui
  // remonte en erreur ; 503 si yfinance tombe (pas de repli côté back).
  TECHNICALS: 'technicals',
  // Back #345 (R37-1). « Consultés aussi par les lecteurs de Yahoo » — PAS des
  // pairs. Lu par `fetchTickerAlsoViewed`, qui traduit son 404 propre.
  ALSO_VIEWED: 'also-viewed',
  // Back #352 (R41-1). Volumes hors bourse publiés par FINRA. Toujours 200 sur
  // un ticker US (`status: "no_rows"` ou `source: "none"` nommés) ; hors US
  // 404 `out_of_coverage`, intercepté par `fetchTickerData`.
  OFF_EXCHANGE: 'off-exchange',
  // Back #361 (R48-1). Amplitude moyenne par heure locale de séance, jamais un
  // sens. 404 `out_of_coverage` quand aucune case n'atteint 40 observations
  // (intercepté par `fetchTickerData`) ; 404 nu = titre inconnu, 503 = source
  // de prix muette : deux erreurs qui remontent.
  INTRADAY_VOLATILITY: 'intraday-volatility',
  // Back #342 (R36-1). DDM et résultat résiduel. US seulement : hors US
  // 404 `out_of_coverage`, intercepté par `fetchTickerData`.
  EQUITY_VALUATION: 'equity-valuation',
  // Back R40-1b. Défauts de livraison de la SEC, lus dans un jeu hebdomadaire
  // (watchlist et positions). Hors US : 404 `out_of_coverage`, intercepté.
  FAILS_TO_DELIVER: 'fails-to-deliver',
  // Back P7. Volume vendu à découvert de chaque séance (FINRA Reg SHO), 30
  // séances par défaut. Hors US : 404 `out_of_coverage`, intercepté.
  SHORT_VOLUME: 'short-volume',
  // Back #1196 (R87). Moyennes de secteur et prime de pays (Damodaran), jeu
  // figé. Toujours 200 ; titre hors liste → blocs `null` et leur raison.
  INDUSTRY_REFERENCE: 'industry-reference',
};

// `/also-viewed` a son propre 404 : `data_unavailable` dit que YAHOO ne
// connaît pas le symbole (sa réponse `result: []`), pas que la route manque.
// C'est une réponse, rendue en valeur `{unknown, detail}` ; le 503 (Yahoo
// muet) reste une erreur qui se retente, comme toute autre.
export async function fetchTickerAlsoViewed(symbol) {
  try {
    const { data } = await apiClient.get(
      `/api/v1/ticker/${symbol}/${TICKER_FAMILIES.ALSO_VIEWED}`
    );
    return data;
  } catch (error) {
    const body = error.response?.data;
    if (error.response?.status === 404 && body?.error === 'data_unavailable') {
      return { unknown: true, detail: body.detail ?? null };
    }
    throw error;
  }
}

// --- Portefeuille : le PREMIER chemin d'écriture du front ---------------------
//
// Jusqu'ici ce dépôt était en lecture seule — zéro `useMutation`, zéro `<form>`,
// zéro `post`. Les quatre fonctions ci-dessous ouvrent ce chemin.
//
// Aucune ne rattrape d'erreur, contrairement aux lecteurs `fetchTickerData` et
// `fetchPortfolioRisk` qui traduisent un 404 de couverture en valeur. La raison
// est asymétrique : sur une LECTURE, une donnée absente est un fait à afficher ;
// sur une ÉCRITURE, un refus doit remonter jusqu'à l'utilisateur, qui est le
// seul à pouvoir corriger sa saisie. Avaler un 422 afficherait un formulaire
// qui a l'air d'avoir marché.

export async function fetchTransactions() {
  const { data } = await apiClient.get('/api/v1/portfolio/transactions');
  return data;
}

export async function createTransaction(payload) {
  const { data } = await apiClient.post('/api/v1/portfolio/transactions', payload);
  return data;
}

export async function updateTransaction({ id, ...payload }) {
  const { data } = await apiClient.put(
    `/api/v1/portfolio/transactions/${id}`,
    payload
  );
  return data;
}

// Le ticker d'un ISIN (F49). Le 422 d'une clé fausse est une VALEUR : la
// phrase du back s'affiche avant tout envoi.
export async function fetchIsinTicker(isin) {
  try {
    const { data } = await apiClient.get(`/api/v1/portfolio/isin/${encodeURIComponent(isin)}`);
    return data;
  } catch (error) {
    if (error?.response?.status === 422) {
      return { invalid: true, detail: error.response.data?.detail };
    }
    throw error;
  }
}

export async function deleteTransaction(id) {
  const { data } = await apiClient.delete(`/api/v1/portfolio/transactions/${id}`);
  return data;
}

// Import Excel (F2-g). Rend `{ status, body }` pour un 200, le 400
// `import_aborted` (purge annulée, une VALEUR) et le 422 de FastAPI ; tout le
// reste lève, et l'écran dit alors que l'issue est inconnue.
//
// L'en-tête `multipart/form-data` est OBLIGATOIRE : le client porte
// `application/json` par défaut, et axios 1.x convertit alors le `FormData` en
// JSON (`transformRequest`), fichier perdu. Avec lui, axios passe le
// `FormData` tel quel et retire l'en-tête dans le navigateur, qui pose la
// frontière. 120 s : chaque date d'une ligne en USD lit un taux côté back.
export const IMPORT_TIMEOUT_MS = 120000;

export async function importTransactions({ file, replace = false }) {
  const form = new FormData();
  form.append('file', file);
  try {
    const { status, data } = await apiClient.post('/api/v1/portfolio/import', form, {
      params: { replace },
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: IMPORT_TIMEOUT_MS,
    });
    return { status, body: data };
  } catch (error) {
    const res = error?.response;
    if (res && (res.status === 422 || (res.status === 400 && res.data?.error === 'import_aborted'))) {
      return { status: res.status, body: res.data };
    }
    throw error;
  }
}

/**
 * Recherche de symbole dans l'univers (back #63).
 *
 * `q` fait tomber les défauts implicites du screener (`country=United States`
 * et places US) : sans cela `AIXA` ne rendrait rien, AIXTRON étant allemande.
 * Rien à passer ici — c'est le back qui les neutralise.
 *
 * `limit` bas à dessein : un émetteur multi-coté rend jusqu'à 17 lignes, et
 * une liste déroulante de dix-sept entrées ne se lit pas. Le classement du
 * back met la cotation principale en tête.
 */
export async function searchUniverse(q, { limit = 8 } = {}) {
  const term = (q ?? '').trim();
  if (!term) return { items: [], total: 0 };
  const { data } = await apiClient.get('/api/v1/screener', {
    params: { q: term, limit },
  });
  return data;
}

// --- Watchlist ---------------------------------------------------------------
//
// Trois appels, et AUCUNE interception d'erreur ici — contrairement à
// `fetchTickerData` et `fetchPortfolioRisk`. Le back ne produit sur ce chemin
// aucun 404 `out_of_coverage` à traduire : une watchlist vide rend **200 avec
// `items: []` et `total: 0`**, parce que c'est l'état du premier jour et non
// une ressource absente. Envelopper ces fetchers « par symétrie » inventerait
// un cas que le back ne produit pas.
//
// Les deux erreurs qui EXISTENT remontent telles quelles, et le composant les
// distingue : **409** sur un doublon (le titre est déjà suivi), **404** sur le
// retrait d'un symbole absent. Ni l'une ni l'autre n'est une panne.
export async function fetchWatchlist() {
  const { data } = await apiClient.get('/api/v1/portfolio/watchlist');
  return data;
}

export async function addToWatchlist(symbol) {
  const { data } = await apiClient.post('/api/v1/portfolio/watchlist', { symbol });
  return data;
}

// Le symbole part encodé : l'univers porte des points (`AIXA.DE`) et des
// tirets (`CLAA-WT`), et 87 222 de ses 112 671 lignes ont un point. Un symbole
// non encodé casserait le chemin sur la première barre oblique venue.
export async function removeFromWatchlist(symbol) {
  const { data } = await apiClient.delete(
    `/api/v1/portfolio/watchlist/${encodeURIComponent(symbol)}`
  );
  return data;
}

// Les trois colonnes PAYANTES, sur leur propre endpoint — PER, rendement,
// volatilité, et la devise de cotation que `/watchlist` ne sert pas.
//
// **Appel SÉPARÉ, et c'est la décision du back** : mesuré, 4,11 s à froid pour
// 25 titres contre 0,85 s pour les six colonnes gratuites. Les servir ensemble
// ferait attendre le tableau entier pour trois colonnes. Ici comme là-bas, « le
// tableau n'attend jamais ces colonnes » est un fait de structure et non une
// règle : deux requêtes, deux clés, deux `staleTime`.
//
// Aucune interception d'erreur, même raison que `fetchWatchlist` : le back rend
// 200 avec `items: []` sur une watchlist vide, et ne produit aucun marqueur à
// traduire. Un échec reste un échec — et le composant le confine aux trois
// colonnes concernées.
export async function fetchWatchlistMetrics() {
  const { data } = await apiClient.get('/api/v1/portfolio/watchlist/metrics');
  return data;
}

// La courbe comparative : les titres suivis et le S&P 500, en base 100 sur un
// an, forme DENSE — les dates une fois, puis un tableau aligné par série.
//
// Troisième appel de la famille, et troisième cadence : les six colonnes sont
// des clôtures (1 h), les trois colonnes payantes bougent avec le prix (60 s),
// et cette série d'un an change une fois par séance. Mesuré côté back : 0,13 s
// pour 13,4 Ko sur trois titres, parce que les séries des titres sont déjà
// celles du tableau — seul l'indice est un appel propre au graphe.
//
// Aucune interception : le back rend 200 avec `series: []` sur une watchlist
// vide, et ne produit aucun marqueur à traduire.
export async function fetchWatchlistChart() {
  const { data } = await apiClient.get('/api/v1/portfolio/watchlist/chart');
  return data;
}

// Le panneau calendrier : prochaine publication de chaque titre suivi,
// RECOUPÉE entre `/earnings-calendar` et `/earnings-surprises`.
//
// Quatrième appel de la famille, et le plus lent à froid — mesuré côté back à
// 1,57-1,90 s pour 3 à 8 titres, 0,16-0,46 s à chaud. C'est pourquoi le
// panneau ne le lance qu'à l'ouverture (cf. `useWatchlistCalendar`).
//
// Aucune interception : 200 avec `items: []` sur une watchlist vide, et une
// ligne sans date porte son `unavailable_reason` dans le payload.
export async function fetchWatchlistCalendar() {
  const { data } = await apiClient.get('/api/v1/portfolio/watchlist/calendar');
  return data;
}

// Les nouveaux dépôts SEC des titres suivis (back `#305`). Enveloppe nue,
// toujours 200 : le statut de chaque titre est dans `symbols`, aucune
// interception. Lancée à l'ouverture du panneau (cf. `useWatchlistFilings`).
export async function fetchWatchlistFilings() {
  const { data } = await apiClient.get('/api/v1/portfolio/watchlist/filings');
  return data;
}

// Fil d'actualités générales de marché (back PR #148, Finnhub « general »).
//
// AUCUNE INTERCEPTION, et surtout aucune traduction d'un refus en liste vide :
// la route rend toujours 200, soit avec un lot, soit avec `data: null` et un
// `unavailable_reason` nommé parmi quatre. C'est `utils/marketNews.js` qui lit
// cette distinction — la confondre ici ferait lire « plafond d'appels atteint »
// comme « aucune actualité ».
//
// `limit` est omis : la route sert les 100 articles de la source par défaut, et
// le back cache le lot entier sous une clé qui ne porte pas la limite. Passer
// une limite ne ferait donc rien gagner côté réseau.
export async function fetchMarketNews() {
  const { data } = await apiClient.get('/api/v1/markets/news');
  return data;
}

// AGRÉGAT GLISSANT (TTM) — ET SON REFUS EST UN 404 **NU**, PAS UN
// `out_of_coverage`.
//
// C'est la différence de contrat avec les quinze familles adossées à EDGAR, et
// elle vient d'une mesure du back : il n'existe AUCUN agrégat glissant dans les
// companyfacts XBRL de la SEC, donc le TTM est un chemin yfinance dans les deux
// univers et la route n'a aucune gate de couverture US. Un ticker américain y
// répond exactement comme une cotation hors US.
//
// Son 404 dit donc autre chose : la source ne sert AUCUNE valeur pour cette
// cotation. Mesuré côté back sur cinq non-actions — fonds indiciel, indice,
// paire de devises, crypto, symbole inexistant : **5 sur 5** rendent un cadre
// TTM vide, et aucun ne lève. Un ETF et un symbole inexistant y sont
// indiscernables, ce qui est précisément pourquoi le back tranche son 404 sur
// `.info` et non sur les cadres.
//
// Ce n'est ni un incident à peindre en rouge ni quelque chose à retenter, d'où
// la traduction en valeur (`absent: true`) plutôt qu'une levée. Le marqueur est
// `absent` et NON `unavailable` : `unavailable` est le vocabulaire de la gate
// de couverture SEC, et le réutiliser ici ferait afficher « hors couverture »
// pour une raison qui n'a rien à voir avec une couverture.
//
// Le 503 reste une LEVÉE, délibérément : une source en panne se retente, et
// React Query le fait trois fois. Le confondre avec l'absence ferait annoncer
// « aucune donnée » sur une panne passagère.
export async function fetchTickerFundamentalsTtm(symbol) {
  try {
    const { data } = await apiClient.get(
      `/api/v1/ticker/${symbol}/${TICKER_FAMILIES.FUNDAMENTALS_TTM}`
    );
    return data;
  } catch (error) {
    const body = error.response?.data;
    if (error.response?.status === 404) {
      return { absent: true, detail: body?.detail ?? null };
    }
    throw error;
  }
}

// LE 404 DE LA VOLATILITÉ IMPLICITE EST UN SYMBOLE INCONNU, ET RIEN D'AUTRE.
//
// Mesuré en production le 2026-10-10 : `GET /ticker/ZZZZNOPE/implied-volatility`
// rend `404 {"detail":"Ticker ZZZZNOPE introuvable"}` — un corps PLAT, sans
// `error`, donc hors de l'interception étroite de `fetchTickerData`. Et c'est le
// SEUL 404 de cette route : une cotation connue qui ne liste aucune option rend
// **200** avec `unavailable_reason: "no_listed_options_on_this_quotation"`
// (vérifié sur RIO.L, SAP.DE et AIXA.DE, 7,3 Ko de payload chacun, tout à
// `null` sauf le bloc de cotation et la jambe GARCH de `comparison`).
//
// Le marqueur s'appelle `symbolUnknown` et délibérément PAS `unavailable` :
// ce mot est le vocabulaire de la gate de couverture SEC, et l'emprunter ferait
// afficher « hors couverture » pour une raison qui n'a rien à voir.
//
// Le 503 reste une LEVÉE : une chaîne d'options injoignable se retente.
export async function fetchTickerImpliedVolatility(symbol) {
  try {
    const { data } = await apiClient.get(
      `/api/v1/ticker/${symbol}/${TICKER_FAMILIES.IMPLIED_VOLATILITY}`
    );
    return data;
  } catch (error) {
    const body = error.response?.data;
    if (error.response?.status === 404) {
      return { symbolUnknown: true, detail: body?.detail ?? null };
    }
    throw error;
  }
}

// LES CÔNES ONT DEUX 404, ET ILS NE DISENT PAS LA MÊME CHOSE.
//
//   404 `out_of_coverage` — aucune des huit fenêtres n'atteint son seuil. Le
//   `detail` du back porte les deux comptes de la plus courte (« 40 séances
//   exploitables : … la plus courte en exige 41 observations glissantes et n'en
//   a que 30 »). Déjà intercepté par `fetchTickerData` : on le réutilise tel
//   quel, et le marqueur reste `unavailable`.
//
//   404 NU — le symbole est inconnu. Re-mesuré le 2026-10-10 APRÈS la fusion de
//   la PR back #157 (`main` back = `841d641`) : la route EST servie en
//   production et rend `{"detail":"Ticker ZZZZNOPE introuvable"}` — le même
//   corps plat que `/implied-volatility`, et le seul `raise` nu de la route
//   (`TickerNotFoundError`). Le `{"detail":"Not Found"}` relevé plus tôt dans
//   la journée était le 404 du ROUTEUR FastAPI sur un chemin pas encore
//   déployé : un artefact d'état de déploiement, et pas un terme du contrat —
//   il a donc disparu d'ici ET de la fixture, qui l'avait figé. La distinction
//   qui reste est celle que le corps PORTE : `out_of_coverage` ou rien.
//   Le marqueur reste `notFound`, et l'écran rend le `detail` servi sans
//   nommer de cause par-dessus.
export async function fetchTickerVolatilityCones(symbol) {
  try {
    const { data } = await apiClient.get(
      `/api/v1/ticker/${symbol}/${TICKER_FAMILIES.VOLATILITY_CONES}`
    );
    return data;
  } catch (error) {
    const body = error.response?.data;
    if (error.response?.status === 404) {
      if (body?.error === 'out_of_coverage') {
        return { unavailable: true, detail: body.detail ?? null };
      }
      return { notFound: true, detail: body?.detail ?? null };
    }
    throw error;
  }
}
