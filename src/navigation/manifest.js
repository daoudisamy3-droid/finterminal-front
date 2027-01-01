// Manifeste de navigation (F1-b) : l'UNIQUE description de l'arborescence à
// neuf onglets que la coquille terminal affichera (F1-c à F1-f). Porté de la
// tâche 4 du labo (lot 1), adapté au front d'aujourd'hui. Module pur. Depuis
// F1-c, la table de routes en est DÉDUITE (`routes.jsx`) : chaque adresse monte
// les `screens` de sa place, et rien d'autre.
//
// Neuf onglets et non six : arbitrage `#442` du back, tranché par Daoudi le
// 2026-11-21 (« 7: fonds, 8: exclusions, 9: équipes »). Aucune page « Équipes »
// n'existe ; la troisième page sans place est Outils (simulateur d'objectif,
// fourchette de versements), d'où le libellé OUTILS — une chaîne à changer ici
// si c'était autre chose.
//
// Chaque sous-onglet dit QUEL ÉCRAN D'AUJOURD'HUI il montera (`screens` : le
// chemin tel qu'écrit dans `main.jsx`, et le sous-onglet local de la page quand
// il y en a un), et QUELLES ROUTES DU BACK cet écran lit (`backRoutes`, chemin
// complet, préfixe /api/v1 compris : le retirer ferait entrer `/api/v1/health`
// en collision avec la sonde `/health`). `npm run check:route-coverage` relance
// la mesure de F0 sur le code et refuse une route déclarée qu'aucun de ces
// écrans n'atteint : la déclaration ne peut pas mentir. Depuis F2-k il tourne en
// `--strict` : une route atteinte mais pas déclarée (« non placée ») fait
// échouer, et chaque route du back est affichée, exclue (`EXCLUDED_ROUTES`) ou
// en attente d'une ligne de file nommée (`PENDING_ROUTES`) — aucune orpheline.
// `npm run check:route-calls` vérifie en plus que chaque route déclarée est
// réellement APPELÉE (sa fonction de `lib/api.js` nommée hors commentaire et
// hors import dans un hook, un composant ou une page).
//
// Limite assumée : la mesure est par PAGE. Deux sous-onglets montés sur la même
// page (les huit de `/portfolio`, les sept de `/macro`) ne sont pas départagés
// par elle : la répartition entre eux est lue dans le code, à la main.
//
// Clés d'adresse en minuscules, sans accents (`/^[a-z0-9-]+$/`).

const T = '/api/v1/ticker/{symbol}';
const P = '/api/v1/portfolio';
const M = '/api/v1/markets';
const MA = '/api/v1/macro';

const get = (path) => `GET ${path}`;
const tick = (tab) => ({ path: `/ticker/:symbol/${tab}` });

export const NAV = [
  {
    key: 'actions',
    num: 1,
    label: 'ACTIONS',
    path: '/actions',
    ticker: true,
    // Accueil Recherche. F1-c : il monte l'accueil d'aujourd'hui (`/`) tel quel,
    // comme le labo (`ActionsHome`). Depuis F1-d la recherche est dans la ligne
    // de commande de la coquille ; ses cartes de positions rejoindront
    // 3 PORTEFEUILLE › Synthèse avec F1-f.
    subs: [
      { key: 'recherche', label: 'Recherche', screens: [{ path: '/' }], backRoutes: [get(`${P}/summary`)] },
    ],
    // Sous-onglets d'une fiche `/actions/<SYMBOLE>/<sous-onglet>[/<vue>]`. Les
    // douze onglets d'aujourd'hui y ont chacun une place (cf. legacyRedirects).
    // Vues : Financiers, Détention et Événements depuis le lot 1 du labo (F1-e),
    // Valorisation, Risque et Analystes depuis le lot 2 (F2-a).
    // Une vue nomme l'écran qu'elle monte (`screen`, un des `screens` de son
    // sous-onglet) ; un sous-onglet sans vue les monte tous, l'un sous l'autre.
    tickerSubs: [
      {
        key: 'synthese',
        label: 'Synthèse',
        // Vue d'ensemble puis la carte halal (labo : `SyntheseView`).
        screens: [tick('overview'), tick('halal')],
        backRoutes: [
          get(`${T}/tear-sheet`),
          get(`${T}/ohlcv`),
          get(`${T}/fundamentals`),
          get(`${T}/price-target`),
          get(`${T}/earnings-calendar`),
          // F36 : lue seulement quand le calendrier ne donne aucune date à venir.
          get(`${T}/earnings-surprises`),
          get(`${T}/calendar-dates`),
          get(`${T}/dividends-splits`),
          get(`${T}/news`),
          get(`${T}/peers`),
          get(`${T}/filing-alerts`),
          get(`${T}/halal`),
          // F191 : ratios MSCI et S&P sous la carte halal, sans verdict (ticket #1557).
          get(`${T}/shariah-ratios`),
          get(`${T}/islamic-funds`),
        ],
      },
      {
        key: 'cours',
        label: 'Cours',
        screens: [tick('prices')],
        backRoutes: [get(`${T}/ohlcv`), get(`${T}/technicals`)],
      },
      {
        key: 'financiers',
        label: 'Financiers',
        // `etats` et `historique-long` montent tous deux l'écran Fondamentaux,
        // qui n'en rend que la part de la vue (F1-e) : états annuels et
        // agrégat glissant, ou la section longue seule.
        views: [
          { key: 'etats', label: 'États', screen: tick('fundamentals').path },
          { key: 'historique-long', label: 'Historique long', screen: tick('fundamentals').path },
          // R2-3 : le témoin 10-Q de la SEC à côté des trimestres Yahoo.
          { key: 'trimestres', label: 'Trimestres 10-Q', screen: tick('fundamentals').path },
          // R34-2 : les états annuels tels que l'émetteur les présente.
          { key: 'publies', label: 'Tels que publiés', screen: tick('fundamentals').path },
          // R35-2 : d'où vient le chiffre d'affaires, tel que publié.
          { key: 'segments', label: 'Segments et zones', screen: tick('fundamentals').path },
          // F188 : les comptes tels que connus à une date passée.
          { key: 'a-une-date', label: 'À une date', screen: tick('fundamentals').path },
          { key: 'qualite', label: 'Qualité', screen: tick('quality').path },
        ],
        screens: [tick('fundamentals'), tick('quality')],
        backRoutes: [
          get(`${T}/fundamentals`),
          get(`${T}/fundamentals/ttm`),
          get(`${T}/fundamentals/long`),
          get(`${T}/fundamentals/quarters`),
          get(`${T}/presented-statements`),
          get(`${T}/revenue-segments`),
          get(`${T}/fundamentals/as-of`),
          get(`${T}/quality`),
          // R39-2 : lettres de commentaires de la SEC, dernier bloc de Qualité.
          get(`${T}/comment-letters`),
        ],
      },
      {
        key: 'valorisation',
        label: 'Valorisation',
        // F2-a (tâche 1 du lot 2 du labo) : cinq vues sur le même écran, qui
        // n'en rend que la part de la vue. Les quatre cartes, les montants et
        // la solidité vont avec les multiples ; les « consultés aussi » restent
        // juste après les pairs, jamais dedans (R37-2).
        views: [
          { key: 'multiples', label: 'Multiples', screen: tick('valuation').path },
          { key: 'intrinseque', label: 'Intrinsèque', screen: tick('valuation').path },
          { key: 'bandes', label: 'Bandes', screen: tick('valuation').path },
          { key: 'pairs', label: 'Pairs', screen: tick('valuation').path },
          { key: 'rendement-actionnaire', label: 'Rendement actionnaire', screen: tick('valuation').path },
        ],
        screens: [tick('valuation')],
        // `/cost-of-capital` n'est pas lue : `/dcf` l'embarque (EXCLUDED_ROUTES).
        // `/quality` sert le bloc ROIC − WACC.
        backRoutes: [
          get(`${T}/dcf`),
          // R36-2 : DDM et résultat résiduel, vue Intrinsèque, après le DCF.
          // R38-2 : la même route sert les multiples justifiés, vue Pairs.
          get(`${T}/equity-valuation`),
          // F139 : repères Damodaran, vue Intrinsèque, en dernier.
          get(`${T}/industry-reference`),
          get(`${T}/relative-valuation`),
          get(`${T}/valuation-bands`),
          get(`${T}/shareholder-returns`),
          get(`${T}/dividends-splits`),
          get(`${T}/quality`),
          get(`${T}/also-viewed`),
        ],
      },
      {
        key: 'risque',
        label: 'Risque',
        // F2-a : les mesures de `/risk-metrics` et la GARCH d'un côté, les trois
        // volatilités qui ont leur propre hook (cône, amplitude horaire,
        // implicite) de l'autre.
        views: [
          { key: 'mesures', label: 'Mesures', screen: tick('risk').path },
          { key: 'volatilite', label: 'Volatilité', screen: tick('risk').path },
        ],
        screens: [tick('risk')],
        backRoutes: [
          get(`${T}/risk-metrics`),
          get(`${T}/volatility`),
          get(`${T}/volatility-cones`),
          get(`${T}/intraday-volatility`),
          get(`${T}/implied-volatility`),
        ],
      },
      {
        key: 'analystes',
        label: 'Analystes',
        // F2-a : objectifs et recommandations, estimations, puis l'historique
        // (actions des analystes, surprises de résultats).
        views: [
          { key: 'consensus', label: 'Consensus', screen: tick('analysts').path },
          { key: 'estimations', label: 'Estimations', screen: tick('analysts').path },
          { key: 'historique', label: 'Historique', screen: tick('analysts').path },
        ],
        screens: [tick('analysts')],
        backRoutes: [
          get(`${T}/price-target`),
          get(`${T}/recommendations`),
          get(`${T}/analyst-estimates`),
          get(`${T}/analyst-grades`),
          get(`${T}/analyst-actions`),
          get(`${T}/growth-estimates`),
          get(`${T}/estimate-revisions`),
          get(`${T}/earnings-surprises`),
        ],
      },
      {
        key: 'detention',
        label: 'Détention',
        // `hors-bourse` (R41-2) est né après le labo : sa vue s'ajoute aux cinq.
        views: [
          { key: 'inities', label: 'Initiés', screen: tick('smart-money').path },
          { key: 'institutions', label: 'Institutions', screen: tick('smart-money').path },
          { key: 'vente-a-decouvert', label: 'Vente à découvert', screen: tick('smart-money').path },
          { key: 'hors-bourse', label: 'Hors bourse', screen: tick('smart-money').path },
          { key: 'blocs', label: 'Blocs', screen: tick('smart-money').path },
          { key: 'gouvernance', label: 'Gouvernance', screen: tick('governance').path },
        ],
        screens: [tick('smart-money'), tick('governance')],
        backRoutes: [
          get(`${T}/insiders`),
          get(`${T}/holders`),
          get(`${T}/short-interest`),
          get(`${T}/fails-to-deliver`),
          get(`${T}/short-volume`),
          get(`${T}/off-exchange`),
          get(`${T}/ownership-filings`),
          get(`${T}/governance`),
        ],
      },
      {
        key: 'evenements',
        label: 'Événements',
        views: [
          { key: 'calendrier', label: 'Calendrier', screen: tick('calendar').path },
          // F129 : ce que le titre a fait autour de ses événements.
          { key: 'reactions', label: 'Réactions', screen: tick('calendar').path },
          { key: 'actualites', label: 'Actualités', screen: tick('news').path },
          { key: 'alertes', label: 'Alertes', screen: tick('news').path },
          { key: 'depots-sec', label: 'Dépôts SEC', screen: tick('news').path },
        ],
        screens: [tick('calendar'), tick('news')],
        backRoutes: [
          get(`${T}/earnings-calendar`),
          get(`${T}/earnings-surprises`),
          get(`${T}/calendar-dates`),
          get(`${T}/dividends-splits`),
          get(`${T}/news`),
          get(`${T}/filing-alerts`),
          get(`${T}/filings`),
          get(`${T}/filings/search`),
          get(`${T}/tenk-sections`),
          get(`${T}/earnings-documents`),
          get(`${T}/event-study`),
        ],
      },
    ],
  },
  {
    key: 'screener',
    num: 2,
    label: 'SCREENER',
    path: '/screener',
    // Les trois vues d'aujourd'hui (`filters`, `global`, `insiders`), passées à l'adresse.
    subs: [
      {
        key: 'us',
        label: 'US',
        screens: [{ path: '/screener', panel: 'filters' }],
        backRoutes: [get('/api/v1/screener'), get('/api/v1/screener/options')],
      },
      {
        key: 'monde',
        label: 'Monde',
        screens: [{ path: '/screener', panel: 'global' }],
        backRoutes: [get('/api/v1/screener/global'), get('/api/v1/screener/global/options')],
      },
      {
        key: 'inities',
        label: 'Initiés',
        screens: [{ path: '/screener', panel: 'insiders' }],
        backRoutes: [get('/api/v1/screener/insider-cluster-buys')],
      },
    ],
  },
  {
    key: 'portefeuille',
    num: 3,
    label: 'PORTEFEUILLE',
    path: '/portefeuille',
    // L'ancien sous-onglet local « Portefeuille » (toute la page d'un bloc) est
    // découpé en cinq (labo, tâche 8 ; F1-f-2) ; Benchmark rejoint Performance ;
    // Fiche d'ordre et Taille (F9a, F9b) sont nés après le labo et gardent leur
    // place. Chaque `panel` est une clé de `PANELS` dans `PortfolioPage.jsx`, qui
    // ne monte que ce panneau-là — et donc que ses requêtes.
    subs: [
      {
        key: 'synthese',
        label: 'Synthèse',
        // L'accueil `/` d'aujourd'hui (cartes de positions) viendra ici ; en
        // attendant (F1-c), il est monté par 1 ACTIONS › Recherche.
        screens: [{ path: '/portfolio', panel: 'synthese' }],
        // F51 : les dividendes versés mais pas saisis, sous « Dividendes perçus ».
        // F176 : les clôtures recoupées par une seconde source, sous les positions.
        backRoutes: [
          get(`${P}/summary`),
          get(`${P}/history`),
          get(`${P}/benchmark`),
          get(`${P}/dividends/unrecorded`),
          get(`${P}/close-check`),
        ],
      },
      {
        key: 'performance',
        label: 'Performance',
        screens: [{ path: '/portfolio', panel: 'performance' }],
        backRoutes: [
          get(`${P}/performance`),
          get(`${P}/benchmark/composition`),
          get(`${P}/benchmark/sector-gaps`),
          // R52-2 : frais et rendements publiés des fonds halal US (back #545).
          get(`${P}/halal-etf-costs`),
        ],
      },
      {
        key: 'risque',
        label: 'Risque',
        screens: [{ path: '/portfolio', panel: 'risque' }],
        // F2-f : les indices et matières des positions, même route que Marchés.
        backRoutes: [get(`${P}/risk`), get(`${P}/stress/historical`), get(`${P}/macro-context`)],
      },
      {
        key: 'transactions',
        label: 'Transactions',
        screens: [{ path: '/portfolio', panel: 'transactions' }],
        // `GET /screener` : l'autocomplétion du symbole dans le formulaire ;
        // `/summary` : les positions clôturées, sous le registre ;
        // `/fx/eurusd` (F2-f) : le taux du jour, aide à la saisie ;
        // `POST /import` (F2-g) : l'import Excel, au clic seulement ;
        // `/isin/{isin}` (F49) : le titre rempli depuis l'ISIN à la saisie.
        backRoutes: [
          get(`${P}/fx/eurusd`),
          get(`${P}/isin/{isin}`),
          `POST ${P}/import`,
          get(`${P}/transactions`),
          `POST ${P}/transactions`,
          `PUT ${P}/transactions/{tx_id}`,
          `DELETE ${P}/transactions/{tx_id}`,
          get('/api/v1/screener'),
          get(`${P}/summary`),
        ],
      },
      {
        key: 'dca',
        label: 'DCA',
        // F2-c : l'objectif contre les versements (et son PUT), les dividendes
        // perçus (/summary), puis les dividendes à venir.
        screens: [{ path: '/portfolio', panel: 'dca' }],
        backRoutes: [
          get(`${P}/dca`),
          `PUT ${P}/dca/target`,
          get(`${P}/summary`),
          get(`${P}/dividends/calendar`),
          get(`${P}/dividends/unrecorded`),
        ],
      },
      {
        key: 'watchlist',
        label: 'Watchlist',
        screens: [{ path: '/portfolio', panel: 'watchlist' }],
        backRoutes: [
          get(`${P}/watchlist`),
          `POST ${P}/watchlist`,
          `DELETE ${P}/watchlist/{symbol}`,
          get(`${P}/watchlist/metrics`),
          get(`${P}/watchlist/chart`),
          get(`${P}/watchlist/calendar`),
          get(`${P}/watchlist/filings`),
          get('/api/v1/screener'),
        ],
      },
      {
        key: 'fiche-ordre',
        label: 'Fiche d’ordre',
        screens: [{ path: '/portfolio', panel: 'fiche-ordre' }],
        backRoutes: [get(`${P}/order-ticket`)],
      },
      {
        key: 'taille',
        label: 'Taille selon la volatilité',
        screens: [{ path: '/portfolio', panel: 'taille' }],
        backRoutes: [get(`${P}/sizing`)],
      },
      {
        key: 'fiscalite',
        label: 'Fiscalité',
        screens: [{ path: '/portfolio', panel: 'fiscalite' }],
        // F52 : les ventes au format 2074 (back 29-1). F53 : les dividendes
        // par pays pour la 2047 (back 28-1). F54 : la fiche du compte (27-1).
        backRoutes: [
          get(`${P}/capital-gains`),
          get(`${P}/dividends/by-country`),
          get(`${P}/tax-sheet`),
        ],
      },
    ],
  },
  {
    key: 'marches',
    num: 4,
    label: 'MARCHÉS',
    path: '/marches',
    // L'« Aperçu » du labo (F2-b) : les indices puis la bande hausses/baisses
    // du jour, en tête — c'est lui qu'ouvre `/marches`. Puis les neuf
    // sous-onglets d'avant, un pour un.
    subs: [
      {
        key: 'apercu',
        label: 'Aperçu',
        screens: [{ path: '/markets', panel: 'apercu' }],
        backRoutes: [get(`${M}/indices`), get(`${P}/macro-context`), get(`${M}/movers`)],
      },
      {
        key: 'indices',
        label: 'Indices',
        screens: [{ path: '/markets', panel: 'indices' }],
        // /offexchange-short-share : la part hors bourse déclarée vendue à
        // découvert du S&P 500, sous les indices (F182) — pas dans l'Aperçu.
        // /indices/{symbol} : la fiche d'un indice sur tout son historique, au
        // clic sur son nom (F192) — pas dans l'Aperçu non plus.
        backRoutes: [
          get(`${M}/indices`),
          get(`${M}/indices/{symbol}`),
          get(`${P}/macro-context`),
          get(`${M}/offexchange-short-share`),
        ],
      },
      {
        key: 'secteurs',
        label: 'Secteurs',
        screens: [{ path: '/markets', panel: 'sectors' }],
        backRoutes: [
          get(`${M}/sector-performance`),
          get(`${M}/sector-performance/{symbol}`),
          get(`${M}/sectors`),
          get(`${M}/sectors/{key}`),
          get(`${M}/industries/{key}`),
          get(`${M}/sector-fundamentals`),
          get(`${M}/industry-recessions`),
        ],
      },
      {
        key: 'valorisation',
        label: 'Valorisation',
        screens: [{ path: '/markets', panel: 'valuation' }],
        backRoutes: [get(`${M}/valuation-history`)],
      },
      {
        key: 'devises',
        label: 'Devises',
        // /summary : l'exposition du portefeuille aux devises.
        // /forex/{pair} : une paire en détail sur les fixings BCE, au clic (F179).
        screens: [{ path: '/markets', panel: 'forex' }],
        backRoutes: [get(`${M}/forex`), get(`${M}/forex/{pair}`), get(`${P}/summary`)],
      },
      {
        key: 'matieres',
        label: 'Matières premières',
        screens: [{ path: '/markets', panel: 'commodities' }],
        // /commodities/{symbol} : un contrat en détail, au clic (F180).
        // Badges : /commodities-performance (catégories) ; la vue agrandie
        // d'une matière lit, onglet ouvert seulement, la courbe Yahoo
        // (/ohlcv), l'historique CFTC et les stocks EIA (énergie).
        backRoutes: [
          get(`${M}/commodities`),
          get(`${M}/commodities-performance`),
          get(`${M}/commodities/{symbol}`),
          get(`${T}/ohlcv`),
          get(`${MA}/cftc/positioning/{contract}/history`),
          get(`${MA}/energy/petroleum`),
          get(`${MA}/energy/gas-storage`),
          get(`${P}/macro-context`),
          get(`${MA}/commodities/pink-sheet`),
          get(`${MA}/commodities/pink-sheet/series`),
          get(`${MA}/commodities/pink-sheet/definitions`),
        ],
      },
      {
        key: 'ipo',
        label: 'IPO & splits',
        screens: [{ path: '/markets', panel: 'ipo' }],
        backRoutes: [get(`${M}/ipo-calendar`), get(`${M}/splits-calendar`)],
      },
      {
        key: 'volatilite',
        label: 'Volatilité',
        screens: [{ path: '/markets', panel: 'volatility' }],
        backRoutes: [get(`${M}/volatility`)],
      },
      {
        key: 'mouvements',
        label: 'Mouvements de la séance',
        screens: [{ path: '/markets', panel: 'movers' }],
        backRoutes: [get(`${M}/movers`)],
      },
      {
        key: 'seances',
        label: 'Séances',
        screens: [{ path: '/markets', panel: 'sessions' }],
        backRoutes: [get(`${M}/sessions`)],
      },
    ],
  },
  {
    key: 'macro',
    num: 5,
    label: 'MACRO',
    path: '/macro',
    // Sept sous-onglets (labo, tâche 8), chacun avec les `id` de MACRO_SECTIONS
    // qu'il montera : les vingt-deux sections d'aujourd'hui, chacune une fois
    // (tests/manifest.test.js). Depuis F1-f-3 chaque `panel` est une clé de
    // `PANELS` dans `MacroPage.jsx`, qui ne monte que ces sections ; les deux
    // tableaux de bord ne sont lus que par les blocs qui en dépendent (bandeau
    // de situation, politique, inflation, activité).
    // L'explorateur de séries du labo (`series`) est arrivé avec F2-e, en dernier.
    subs: [
      {
        key: 'situation',
        label: 'Situation',
        sections: ['politique'],
        screens: [{ path: '/macro', panel: 'situation' }],
        backRoutes: [get(`${MA}/us/dashboard`), get(`${MA}/eu/dashboard`)],
      },
      {
        key: 'taux',
        label: 'Taux',
        sections: ['courbe', 'courbe-euro', 'taux-reels', 'credit', 'taux-directeurs', 'credit-pib'],
        screens: [{ path: '/macro', panel: 'taux' }],
        // /us/series/{series_key}/detail : un taux, un taux réel ou un écart de
        // crédit en détail, au clic sur son nom (F183, back R89-4b).
        backRoutes: [
          get(`${MA}/us/curve`),
          get(`${MA}/us/extended`),
          get(`${MA}/us/series/{series_key}/detail`),
          get(`${MA}/eu/curve`),
          // /eu/curve/{variant}/{key}/detail : une maturité de la courbe zone
          // euro, dans une variante, au clic (F186, back R89-5c).
          get(`${MA}/eu/curve/{variant}/{key}/detail`),
          get(`${MA}/bis/policy-rates`),
          get(`${MA}/bis/credit`),
        ],
      },
      {
        key: 'inflation-activite',
        label: 'Inflation et activité',
        // `profits` (F185) : les deux profits du BEA, même route étendue, et leur
        // détail au clic par la route de détail déjà déclarée ci-dessous.
        sections: ['inflation', 'activite', 'eurostat-pays', 'cycle', 'pib-temps-reel', 'revisions', 'profits'],
        screens: [{ path: '/macro', panel: 'inflation-activite' }],
        backRoutes: [
          get(`${MA}/us/dashboard`),
          get(`${MA}/eu/dashboard`),
          get(`${MA}/us/extended`),
          get(`${MA}/us/gdpnow`),
          get(`${MA}/us/revisions/{series_key}`),
          // Une série du cycle en détail, au clic sur son nom (F184, back R89-5b).
          get(`${MA}/us/series/{series_key}/detail`),
          get(`${MA}/eurostat/{indicator}`),
        ],
      },
      {
        key: 'liquidite-stress',
        label: 'Liquidité et stress',
        // `incertitude` et `incertitude-sujets` (F185) : deux groupes de la même
        // route étendue, leur détail au clic par la route de détail ci-dessous.
        sections: [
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
        screens: [{ path: '/macro', panel: 'liquidite-stress' }],
        backRoutes: [
          get(`${MA}/us/net-liquidity`),
          get(`${MA}/us/extended`),
          // Une série de liquidité ou de stress en détail, au clic (F184, back R89-5b).
          get(`${MA}/us/series/{series_key}/detail`),
          get(`${MA}/soma/holdings`),
          get(`${MA}/us/treasury/{dataset}`),
          get(`${MA}/us/regime/stress`),
          get(`${MA}/us/regime/inflation-liquidity`),
          get(`${MA}/ofr/series`),
        ],
      },
      {
        key: 'energie-matieres',
        label: 'Énergie et matières',
        sections: ['matieres', 'petrole', 'gaz', 'detroits', 'geopolitique'],
        screens: [{ path: '/macro', panel: 'energie-matieres' }],
        backRoutes: [
          get(`${MA}/us/extended`),
          get(`${MA}/energy/petroleum`),
          get(`${MA}/energy/gas-storage`),
          get(`${MA}/portwatch/chokepoints`),
          get(`${MA}/geopolitical-risk`),
        ],
      },
      {
        key: 'positionnement',
        label: 'Positionnement',
        sections: ['positionnement', 'primary-dealers', 'vendeuses-europe'],
        screens: [{ path: '/macro', panel: 'positionnement' }],
        backRoutes: [
          get(`${MA}/cftc/positioning`),
          get(`${MA}/primary-dealers/positions`),
          get('/api/v1/short-positions/aggregated'),
        ],
      },
      {
        key: 'agenda',
        label: 'Agenda',
        sections: ['publications'],
        screens: [{ path: '/macro', panel: 'agenda' }],
        backRoutes: [get(`${MA}/us/calendar`)],
      },
      {
        // R131 / P24 (back #1451) : premier pas de l'onglet Pays, sous Macro et
        // non en page de premier niveau — trois indicateurs annuels de la
        // Banque mondiale ne font pas encore un onglet. La fiche d'une entité
        // et le comparateur, choisis dans l'adresse (`?pays=FRA`).
        key: 'pays',
        label: 'Pays',
        sections: [],
        screens: [{ path: '/macro', panel: 'pays' }],
        // F200 : les réserves de pétrole et de gaz du pays choisi (photo 2021, back R149-5d).
        backRoutes: [get(`${MA}/world-bank/country/{code}`), get(`${MA}/world-bank/compare`), get(`${MA}/states/petroleum-gas/{country}`)],
      },
      {
        // F2-e (lot 2 du labo, tâche 6) : l'explorateur, une série à la fois,
        // choisie dans l'adresse (`?serie=us:CPI`). Pas une section de la page.
        key: 'series',
        label: 'Séries',
        sections: [],
        screens: [{ path: '/macro', panel: 'series' }],
        backRoutes: [get(`${MA}/us/series/{series_key}`), get(`${MA}/eu/series/{series_key}`), get(`${MA}/us/series/search`)],
      },
    ],
  },
  {
    key: 'actualites',
    num: 6,
    label: 'ACTUALITÉS',
    path: '/actualites',
    // Les deux blocs indépendants de la page `/news`, un par sous-onglet
    // depuis F1-f-3 (`PANELS` de `NewsPage.jsx`).
    subs: [
      {
        key: 'marche',
        label: 'Marché',
        screens: [{ path: '/news', panel: 'marche' }],
        backRoutes: [get(`${M}/news`)],
      },
      {
        key: 'fomc',
        label: 'Réunions du FOMC',
        screens: [{ path: '/news', panel: 'fomc' }],
        backRoutes: [get(`${MA}/fomc/meetings`), get(`${MA}/fomc/meetings/{meeting_date}`)],
      },
      // F2-i (tâche 10 du lot 2 du labo) : assemblés avec des routes qui
      // existent déjà, un appel par titre, 4 au plus à la fois. Mes titres lit
      // les positions et la liste de suivi ; Dépôts les positions seules.
      {
        key: 'mes-titres',
        label: 'Mes titres',
        screens: [{ path: '/news', panel: 'mes-titres' }],
        backRoutes: [get(`${T}/news`), get(`${P}/summary`), get(`${P}/watchlist`)],
      },
      {
        key: 'depots',
        label: 'Dépôts',
        screens: [{ path: '/news', panel: 'depots' }],
        backRoutes: [get(`${T}/filing-alerts`), get(`${P}/summary`)],
      },
      // F118 : le relevé du matin (back R66), composé par une seule route.
      {
        key: 'note',
        label: 'Note du matin',
        screens: [{ path: '/news', panel: 'note' }],
        backRoutes: [get('/api/v1/morning-note')],
      },
      // F120 : toutes les dates à venir en une liste (back R71).
      {
        key: 'agenda',
        label: 'Agenda',
        screens: [{ path: '/news', panel: 'agenda' }],
        backRoutes: [get('/api/v1/agenda')],
      },
    ],
  },
  {
    key: 'fonds',
    num: 7,
    label: 'FONDS',
    path: '/fonds',
    // Les trois blocs de la page Fonds (F6a, F6b, F6c), un par sous-onglet
    // depuis F1-f-3 (`PANELS` de `FundPage.jsx`). Le livre est fictif : il ne
    // se mélange jamais avec le vrai portefeuille.
    subs: [
      {
        key: 'livre',
        label: 'Livre fictif',
        screens: [{ path: '/fonds', panel: 'livre' }],
        // F172 : `/fund/attribution` se lit sous les lignes du livre, qu'elle
        // décompose ligne par ligne.
        backRoutes: [
          get('/api/v1/fund/book'),
          get('/api/v1/fund/scorecard'),
          get('/api/v1/fund/attribution'),
        ],
      },
      {
        key: 'propositions',
        label: 'Propositions',
        screens: [{ path: '/fonds', panel: 'propositions' }],
        backRoutes: [get('/api/v1/fund/proposals')],
      },
      {
        key: 'comite',
        label: 'Comité',
        screens: [{ path: '/fonds', panel: 'comite' }],
        backRoutes: [
          get('/api/v1/fund/committee'),
          get('/api/v1/fund/committee/scores'),
          get('/api/v1/fund/committee/ranking'),
        ],
      },
    ],
  },
  {
    key: 'exclusions',
    num: 8,
    label: 'EXCLUSIONS',
    path: '/exclusions',
    subs: [
      {
        key: 'listes',
        label: 'Listes publiées',
        screens: [{ path: '/exclusions' }],
        backRoutes: [
          get('/api/v1/exclusions'),
          get('/api/v1/exclusions/check'),
          get('/api/v1/exclusions/sources'),
        ],
      },
    ],
  },
  {
    key: 'outils',
    num: 9,
    label: 'OUTILS',
    path: '/outils',
    subs: [
      {
        key: 'objectif',
        label: 'Simulateur d’objectif',
        screens: [{ path: '/outils', panel: 'objectif' }],
        backRoutes: [get('/api/v1/goal/simulate')],
      },
      {
        key: 'versements',
        label: 'Fourchette de versements',
        screens: [{ path: '/outils', panel: 'versements' }],
        backRoutes: [get(`${P}/dca/projection`)],
      },
      {
        key: 'signaux',
        label: 'Signaux publiés',
        screens: [{ path: '/outils', panel: 'signaux' }],
        backRoutes: [get('/api/v1/research/signals'), get('/api/v1/research/signals/{acronym}')],
      },
    ],
  },
];

// La coquille terminal (F1-d), lue sur TOUS les écrans : la recherche de la
// ligne de commande, le voyant de santé de la barre d'état, et le rail
// (positions, liste de suivi). `check:route-coverage` exige que chaque page
// les atteigne : la mesure ajoute la coquille à chaque écran qu'elle englobe.
export const SHELL = {
  key: 'coquille',
  label: 'Coquille',
  backRoutes: [
    get('/api/v1/search'),
    get('/api/v1/health'),
    get(`${P}/summary`),
    get(`${P}/watchlist`),
    // Bandeau défilant (F3-e) : les trois instantanés que Marchés lit déjà.
    get('/api/v1/markets/indices'),
    get('/api/v1/markets/forex'),
    get('/api/v1/markets/commodities'),
    // Accès propriétaire (D244, étape 2) : le voyant de `StatusBar` ouvre et
    // ferme la session. Deux POST, dans la coquille parce que le panneau y
    // vit et qu'il est monté sur CHAQUE adresse, « Page introuvable » comprise.
    `POST /api/v1/auth/login`,
    `POST /api/v1/auth/logout`,
  ],
};

// L'en-tête de la fiche, lu sur chacun de ses sous-onglets (`TickerPage`).
export const TICKER_HEADER = {
  key: 'en-tete-fiche',
  label: 'En-tête de la fiche',
  screens: [{ path: '/ticker/:symbol' }],
  backRoutes: [get(`${T}/profile`), get(`${T}/quote`), get(`${T}/ratios`)],
};

// Écrans d'aujourd'hui qui n'auront pas de place, avec leur motif.
export const REMOVED_SCREENS = {
  '/monde':
    "Carte WorldMonitor dans un cadre externe : supprimée par la spec du labo (2026-10-19), suppression rappelée dans l'arbitrage #442 sans objection. Page retirée du code en F1-c ; l'adresse renvoie vers 1 ACTIONS.",
};

// Routes du back volontairement SANS écran, avec leur motif. Une route sans
// écran qui n'est ni ici ni dans `PENDING_ROUTES` est « orpheline », et
// `check:route-coverage --strict` échoue dessus.
export const EXCLUDED_ROUTES = {
  'GET /': 'Page technique du service.',
  'GET /health': 'Sonde de Railway, distincte de /api/v1/health.',
  'GET /authorize/consent': 'Écran de consentement du connecteur (OAuth), servi par le back lui-même.',
  'POST /authorize/consent': 'Écran de consentement du connecteur (OAuth), servi par le back lui-même.',
  [get(`${T}/cost-of-capital`)]:
    '/dcf en embarque le payload complet : deux appels pourraient afficher un WACC et une valeur par action calculés sur deux cours (api.js, commentaire de COST_OF_CAPITAL).',
  [get(`${MA}/portwatch/ports/{port_id}`)]:
    "Aucune liste de ports n'est servie pour en choisir un (api.js, au-dessus de fetchMacroChokepoints).",
  [get(`${P}/transactions/{tx_id}`)]:
    "Lecture unitaire : le formulaire de correction part de la ligne déjà chargée par la liste, une seconde lecture n'apporterait rien.",
  [`POST ${P}/transactions/bulk`]: "Restauration complète, qui peut écraser l'historique.",
  // Les quatre routes qui suivent sont « Claude seul » : décision de Daoudi,
  // ticket #1557 du 2026-12-31 (option B de R144). Elles restent servies et
  // lisibles par le MCP ; aucune n'est supprimée, aucune n'a d'écran.
  [get(`${M}/esef-coverage`)]:
    "Claude seul : décision de Daoudi, ticket #1557 du 2026-12-31. La couverture ESEF dit quels émetteurs publient des rapports lisibles par machine : aucune décision d'investissement ne se prend à l'écran avec ce décompte.",
  [get(`${M}/esef-filings/{lei}`)]:
    "Claude seul : décision de Daoudi, ticket #1557 du 2026-12-31. Cette lecture se fait par code LEI, et un LEI ne se connaît pas de tête ; la lecture par ticker (`ticker/{symbol}/esef-filings`) couvre le besoin.",
  [get(`${T}/esef-filings`)]:
    "Claude seul : décision de Daoudi, ticket #1557 du 2026-12-31. Les rapports ESEF d'une société se demandent à l'outil MCP quand une question l'exige ; aucun écran de fiche n'en a besoin pour décider.",
  [get(`${M}/french-industries/{division}`)]:
    "Claude seul : décision de Daoudi, ticket #1557 du 2026-12-31. Les industries de Kenneth French sont une référence de classement pour l'analyse ; aucune décision ne s'y prend à l'écran.",
};

// Routes du back qui AURONT un écran, mais dont la ligne de file est bloquée
// (F2-k, 2026-11-22). Ce n'est pas une exclusion : la décision d'afficher est
// prise, c'est la fixture qui manque. Chaque motif nomme la ligne de
// `docs/chantiers.md` du back et ce qui la débloque ; `check:route-coverage`
// refuse un motif sans ligne nommée et une route en attente déjà affichée (le
// lot qui la branche la retire d'ici). Sans cette table, `--strict` aurait
// exigé de les exclure, ce qui aurait été faux.
// Vide depuis F172 (2026-12-29) : `/fund/attribution`, dernière en attente,
// se lit sous les lignes de 7 FONDS › Livre fictif. Trois routes y reviennent
// le 2026-12-31 (F190) : Daoudi a répondu A, ticket #1557 ; chaque lot qui
// branche l'écran retire sa route d'ici.
// F191 (2026-12-31) : `/shariah-ratios` en sort, la Synthèse la lit.
// F192 (2027-01-01) : `/markets/indices/{symbol}` en sort, Marchés › Indices la lit.
export const PENDING_ROUTES = {
  [get(`${M}/universe/returns`)]:
    "Écran décidé par Daoudi (ticket #1557, 2026-12-31), ligne de file F193, priorité basse : attend l'opération Railway R119-3 (entrepôt de cours), biais du survivant affiché à l'écran.",
};

const byKey = (key) => NAV.find((t) => t.key === key) ?? null;

function cleanPath(pathname) {
  const bare = String(pathname ?? '').split(/[?#]/)[0];
  return bare.split('/').filter(Boolean);
}

/**
 * Lit une adresse : { tab, sub, view, symbol }, ou null si elle n'existe pas au
 * manifeste. Un onglet nu (`/marches`) rend sub/view à null : c'est à la
 * coquille de rediriger vers `defaultPath`. Le symbole est mis en capitales.
 */
export function resolveLocation(pathname) {
  const seg = cleanPath(pathname);
  if (seg.length === 0) return null;
  const tab = byKey(seg[0]);
  if (!tab) return null;

  let symbol = null;
  let rest = seg.slice(1);
  let subs = tab.subs;

  if (tab.ticker && rest.length > 0 && !tab.subs.some((s) => s.key === rest[0])) {
    symbol = rest[0].toUpperCase();
    rest = rest.slice(1);
    subs = tab.tickerSubs;
  }

  const [subKey, viewKey, ...extra] = rest;
  if (extra.length > 0) return null;
  if (subKey === undefined) return { tab: tab.key, sub: null, view: null, symbol };

  const sub = subs.find((s) => s.key === subKey);
  if (!sub) return null;
  if (viewKey === undefined) return { tab: tab.key, sub: sub.key, view: null, symbol };

  const view = (sub.views ?? []).find((v) => v.key === viewKey);
  if (!view) return null;
  return { tab: tab.key, sub: sub.key, view: view.key, symbol };
}

/**
 * Adresse d'arrivée d'un onglet : son premier sous-onglet. Pour ACTIONS, la
 * Synthèse de la fiche quand un symbole est donné, l'accueil sinon.
 */
export function defaultPath(tabKey, symbol) {
  const tab = byKey(tabKey);
  if (!tab) return '/';
  if (tab.ticker) {
    return symbol ? `${tab.path}/${symbol}/${tab.tickerSubs[0].key}` : tab.path;
  }
  return `${tab.path}/${tab.subs[0].key}`;
}
