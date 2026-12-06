/**
 * Logique pure du screener de DÉCOUVERTE et des achats groupés d'initiés.
 *
 * Adossé à `docs/screener-discovery.md` du back. Deux familles, un seul
 * module parce qu'elles partagent leur table (`discovery_metrics`) et leurs
 * quatre dates de snapshot :
 *
 *   - les huit filtres neufs de `/screener` (capitalisation en MONTANT,
 *     rendement, Piotroski, Altman Z″, ROIC, dette/capitalisation, SIC) ;
 *   - `/screener/insider-cluster-buys`.
 *
 * Aucun rendu ici : `check-discovery.mjs` rejoue ces fonctions sur les
 * payloads réels figés dans `scripts/fixtures/`.
 */

import { formatLargeNumber, formatNumber, formatPercent } from './format.js';

// ---------------------------------------------------------------------------
// Les métriques de découverte, et leur unité — LUE SUR LE BACK, pas supposée
// ---------------------------------------------------------------------------
//
// Trois unités cohabitent dans une même ligne de screener, et les confondre
// est le défaut que ce dépôt combat partout :
//
//   `market_cap_usd`      un MONTANT en dollars (5 327 532 133 483,89 sur NVDA)
//   `dividend_yield`      déjà en POURCENT (borne haute mesurée : 883,73)
//   `roic`                déjà en POURCENT — le back convertit la fraction que
//                         `/quality` sert, précisément pour que « ROIC ≥ 10 »
//                         ne soit pas ambigu dans une ligne de screener
//   `debt_to_market_cap`  une FRACTION (0,0263 sur MSGS), jamais un pourcent :
//                         c'est un quotient SQL brut, `dette / capitalisation`
//   `piotroski`           un SCORE sur 9, sans unité
//   `altman_z2`           un SCORE sans unité
//   `insider_buyers`      un COMPTE
//
// `debt_to_market_cap` est le piège : son nom ressemble à celui d'un ratio
// affiché en pourcent, et la question du propriétaire du produit se pose bien
// en pourcent (« dette < 30 % »). Le champ vaut 0,3 pour 30 %. La saisie se
// fait donc en pourcent à l'écran et le multiplicateur est appliqué à
// l'envoi — jamais l'inverse, sinon un filtre à 30 rendrait « dette au plus
// 3 000 % de la capitalisation », c'est-à-dire aucun filtre du tout.
export const DISCOVERY_METRICS = {
  market_cap_usd: { label: 'Capitalisation', unit: 'amount', signed: false },
  dividend_yield: { label: 'Rendement', unit: 'percent', signed: false },
  debt_to_market_cap: { label: 'Dette / capi.', unit: 'fraction', signed: false },
  piotroski: { label: 'Piotroski', unit: 'score9', signed: false },
  altman_z2: { label: 'Altman Z″', unit: 'score', signed: false },
  roic: { label: 'ROIC', unit: 'percent', signed: false },
  insider_buyers: { label: 'Initiés acheteurs', unit: 'count', signed: false },
};

/** Facteur d'échelle entre la saisie à l'écran et le paramètre envoyé. */
export const SCREEN_TO_PARAM = {
  // `max_debt_to_market_cap=0.3` pour « au plus 30 % ».
  max_debt_to_market_cap: 0.01,
  // Les capitalisations se saisissent en MILLIARDS de dollars : personne ne
  // tape « 2000000000 » à la main, et `2e9` n'est pas une saisie d'écran.
  min_market_cap: 1e9,
  max_market_cap: 1e9,
  min_insider_buy_value: 1e6,
};

/**
 * Valeur saisie à l'écran → valeur du paramètre d'API.
 *
 * Rend `null` pour une saisie vide : une chaîne vide n'est pas un seuil de 0,
 * et `min_market_cap=0` est un filtre ACTIF qui écarterait les 3 081
 * émetteurs sans capitalisation calculable.
 */
export function toParamValue(param, screenValue) {
  if (screenValue === '' || screenValue === null || screenValue === undefined) {
    return null;
  }
  const parsed = Number(screenValue);
  if (!Number.isFinite(parsed)) return null;
  const factor = SCREEN_TO_PARAM[param];
  return factor ? parsed * factor : parsed;
}

/** Valeur d'une métrique de découverte → texte FR. `null` → « — », jamais 0. */
export function formatDiscoveryValue(key, value) {
  const meta = DISCOVERY_METRICS[key];
  if (!meta || value === null || value === undefined) return '—';
  switch (meta.unit) {
    case 'amount':
      // Le dollar est nommé : la capitalisation est calculée depuis un cours
      // yfinance et un nombre d'actions XBRL, tous deux en dollars, sur un
      // périmètre que le back borne aux déposants SEC.
      return formatLargeNumber(value, '$');
    case 'percent':
      return formatPercent(value, { alreadyPercent: true, decimals: 2, withSign: meta.signed });
    case 'fraction':
      return formatPercent(value, { alreadyPercent: false, decimals: 1, withSign: false });
    case 'score9':
      return `${formatNumber(value, 0)} / 9`;
    case 'count':
      return formatNumber(value, 0);
    default:
      return formatNumber(value, 2);
  }
}

/**
 * Piotroski : le score ET le nombre de critères réellement évalués.
 *
 * **6 sur 7 n'est pas 6 sur 9.** Le back sert
 * `piotroski_criteria_evaluated` à côté du score précisément pour que compter
 * un critère non calculable comme un échec ne transforme pas un trou de
 * données en jugement défavorable. Le dénominateur affiché est donc celui des
 * critères ÉVALUÉS, et le « sur 9 » ne s'écrit que quand les neuf le sont.
 */
export function piotroskiLabel(score, evaluated) {
  if (score === null || score === undefined) return '—';
  const total = evaluated ?? null;
  if (total === null) return formatNumber(score, 0);
  return `${formatNumber(score, 0)} / ${formatNumber(total, 0)}`;
}

/** `true` quand le score ne porte pas sur les neuf critères. */
export function piotroskiIsPartial(score, evaluated) {
  if (score === null || score === undefined) return false;
  return typeof evaluated === 'number' && evaluated < 9;
}

// ---------------------------------------------------------------------------
// Le statut de capitalisation — une ABSENCE NOMMÉE, jamais un trou muet
// ---------------------------------------------------------------------------
//
// Le back a refusé quatre familles de calculs parce qu'ils produisaient un
// chiffre FAUX ET PLAUSIBLE : VIK à 37 561 Md$ ne ressemblait pas à une panne,
// il ressemblait à une grosse société, et il arrivait en tête de chaque tri.
// Le statut est servi par ligne ; l'afficher est ce qui évite d'envoyer
// chercher la panne au mauvais endroit.
export const MARKET_CAP_STATUS = {
  computed: null, // le cas normal : rien à dire
  foreign_private_issuer_adr_ratio_unknown:
    "déposant privé étranger : les comptes portent des actions ordinaires, le cours est celui d'un ADR, et le ratio n'est nulle part dans les données",
  secondary_ticker_of_the_same_cik:
    "seconde cotation du même émetteur : la capitalisation est portée par la ligne que la SEC cite en premier",
  primary_ticker_undetermined:
    "émetteur coté sous plusieurs symboles : l'ordre publié par la SEC, qui désigne l'action, n'a pas pu être lu, donc aucune ligne ne reçoit de capitalisation",
  share_count_unavailable: "nombre d'actions absent des dépôts XBRL",
  non_common_share_ticker:
    "ce symbole n'est pas une action ordinaire (préférentielle, bon de souscription, unit)",
  share_basis_unverified:
    "base d'actions non qualifiée : sans les companyfacts, un 10-K ne se distingue pas d'un 20-F",
  price_unavailable: 'aucun cours de clôture servi pour ce symbole',
  // D110 : le back ne sert plus de capitalisation sur un cours de plus de 7
  // jours (le symbole ne cote peut-être plus) ni sur un nombre d'actions de
  // plus de 200 jours.
  price_stale:
    "cours de plus de 7 jours : le symbole ne cote peut-être plus, donc aucune capitalisation n'est calculée",
  share_count_stale:
    "nombre d'actions de plus de 200 jours : trop ancien pour une capitalisation d'aujourd'hui",
};

/** Phrase FR du statut, ou `null` quand il n'y a rien à signaler. */
export function marketCapStatusLabel(status) {
  if (!status) return null;
  return MARKET_CAP_STATUS[status] ?? null;
}

// ---------------------------------------------------------------------------
// LA DOUBLE RESTRICTION — le point que l'écran doit dire
// ---------------------------------------------------------------------------
//
// Un filtre de découverte actif restreint DEUX FOIS :
//
//   1. par son critère — « Piotroski ≥ 7 » écarte ceux qui sont à 6 ;
//   2. par sa COUVERTURE — `null >= 7` vaut UNKNOWN, donc il écarte aussi les
//      2 087 émetteurs sans Piotroski du tout.
//
// Les couvertures mesurées le 2026-09-18 vont de 3 904 (capitalisation) à
// 890 (ROIC) sur un univers de 6 985. Activer le ROIC seul retire donc 87 %
// de l'univers AVANT d'avoir comparé quoi que ce soit — et l'appelant lirait
// ce vide comme une rareté du critère plutôt que comme un trou de données.
//
// `/screener/options` sert le compte par métrique : on s'en sert, on
// n'invente rien. Pas de dénominateur affiché : le `total` de la réponse est
// le total APRÈS filtrage, et le nombre d'émetteurs de l'univers de base
// n'est pas exposé par l'API. Un compte absolu est exact ; un ratio inventé
// ne le serait pas.

/**
 * Rapport de couverture des filtres actifs, du moins couvert au plus couvert.
 *
 * `paramToMetric` mappe chaque paramètre d'API vers sa métrique ; deux
 * paramètres qui visent la même métrique (min et max) ne la comptent qu'une
 * fois — sinon « ROIC entre 5 et 40 » afficherait deux fois la même
 * couverture et laisserait croire à deux restrictions distinctes.
 */
export function coverageReport(activeParams, bounds, paramToMetric, labels = {}) {
  if (!bounds || !Array.isArray(activeParams) || activeParams.length === 0) {
    return { rows: [], weakest: null };
  }
  const seen = new Map();
  activeParams.forEach((param) => {
    const metric = paramToMetric[param];
    if (!metric) return;
    const count = bounds[metric]?.count;
    if (typeof count !== 'number') return;
    seen.set(metric, count);
  });
  const rows = [...seen.entries()]
    .map(([metric, count]) => ({
      metric,
      count,
      label: labels[metric] ?? DISCOVERY_METRICS[metric]?.label ?? metric,
    }))
    .sort((a, b) => a.count - b.count);
  return { rows, weakest: rows[0] ?? null };
}

/**
 * Bornes réellement observées, en indication sous le champ.
 *
 * Le back les sert par métrique (`/screener/options`) : un curseur calibré
 * sur des bornes inventées proposerait des seuils que rien ne peut
 * satisfaire. `count: 0` rend `null` — annoncer une plage sur une colonne
 * vide serait pire que de ne rien annoncer.
 */
export function discoveryBoundsHint(metric, bounds) {
  if (!bounds || !bounds.count) return null;
  const meta = DISCOVERY_METRICS[metric];
  const unit = meta?.unit;
  if (unit === 'amount') {
    return `observé : ${formatLargeNumber(bounds.min, '$')} à ${formatLargeNumber(bounds.max, '$')}`;
  }
  if (unit === 'fraction') {
    return `observé : ${formatPercent(bounds.min, { alreadyPercent: false, decimals: 1, withSign: false })} à ${formatPercent(bounds.max, { alreadyPercent: false, decimals: 1, withSign: false })}`;
  }
  const decimals = (value) => (Math.abs(value) < 10 ? 2 : 0);
  return `observé : ${formatNumber(bounds.min, decimals(bounds.min))} à ${formatNumber(
    bounds.max,
    decimals(bounds.max)
  )}`;
}

/** Couverture d'une métrique, texte court sous le champ. */
export function coverageHint(metric, bounds) {
  const count = bounds?.[metric]?.count;
  if (typeof count !== 'number' || count === 0) return null;
  return `renseigné sur ${formatNumber(count, 0)} émetteurs`;
}

// ---------------------------------------------------------------------------
// Les QUATRE dates de snapshot — une par étape, jamais fondues
// ---------------------------------------------------------------------------
//
// Les fondre ferait passer un jeu d'initiés vieux d'un trimestre pour aussi
// frais que le cours du jour. C'est exactement la faute que
// `metrics_snapshot_date` a déjà été créée pour éviter, un cran au-dessus.
//
// L'ordre est celui des étapes d'ingestion, du plus rapide au plus lent à
// bouger : un cours change chaque jour, un rapport annuel une fois par an, un
// jeu d'initiés une fois par trimestre.
export const SNAPSHOT_STEPS = [
  {
    key: 'market_snapshot_date',
    label: 'Cours et capitalisations',
    note: 'clôture yfinance et nombre d’actions XBRL, une passe par jour de marché',
  },
  {
    key: 'quality_snapshot_date',
    label: 'Scores de qualité',
    note: 'Piotroski, Altman Z″ et ROIC calculés depuis les companyfacts SEC',
  },
  {
    key: 'classification_snapshot_date',
    label: 'Classement SIC',
    note: 'Financial Statement Data Sets de la SEC, trois trimestres unis',
  },
  {
    key: 'insider_snapshot_date',
    label: 'Achats d’initiés',
    note: 'Insider Transactions Data Sets — le jeu lui-même a un trimestre de retard, cf. sa fenêtre',
  },
];

/**
 * Les dates de snapshot réellement servies, dans leur ordre d'étape.
 *
 * Une étape jamais lancée reste absente du payload : on ne la rend pas
 * plutôt que d'écrire « — » dans une ligne qui promettrait une étape.
 */
export function snapshotSteps(payload) {
  if (!payload) return [];
  return SNAPSHOT_STEPS.filter((step) => payload[step.key]).map((step) => ({
    ...step,
    date: payload[step.key],
  }));
}

// ---------------------------------------------------------------------------
// Origine de `snapshot_date` — une taxonomie OUVERTE, et une seule panne
// ---------------------------------------------------------------------------
//
// `snapshot_date_source` (app/models/universe.py) a déjà grossi une fois : du
// binaire `github_commit` / `ingestion_run` à quatre valeurs, avec une
// cinquième en chantier (`b3_get_detail_run`, back `feat/b3-universe`). Seule
// `ingestion_run` est un échec RÉEL de lecture (repli sur la date
// d'exécution) ; les autres sont des faits de provenance.
export const SNAPSHOT_SOURCE_RUN_FAILURE = 'ingestion_run';

// Libellé par valeur CONNUE et non-échec. `github_commit` (chemin heureux) et
// toute valeur future non cataloguée n'ont PAS d'entrée ici, et c'est
// volontaire : `snapshotSourceNote` ne rend alors AUCUN texte — jamais le
// message de panne par défaut.
export const SNAPSHOT_SOURCE_NOTES = {
  github_commit_never_updated:
    ' (date du dernier commit amont — ce fichier n’a plus été mis à jour depuis sa création)',
  b3_get_detail_run:
    ' (la source B3 ne date pas son annuaire par nature ; date d’ingestion)',
};

/**
 * Le texte à apposer après la date du screener, selon `snapshot_date_source`.
 *
 * On teste l'ÉGALITÉ à la valeur d'échec, jamais l'inégalité au chemin
 * heureux : `!== 'github_commit'` qualifierait de panne TOUTE valeur future,
 * y compris une lecture plus fine qui n'en est pas une — la faute corrigée en
 * front #64 sur un autre écran (un code d'univers inconnu pris pour une
 * erreur). Ne JAMAIS inverser ce test vers une inégalité.
 */
export function snapshotSourceNote(snapshotDateSource) {
  if (snapshotDateSource === SNAPSHOT_SOURCE_RUN_FAILURE) {
    return ' (date d’ingestion, la date du dataset amont n’a pas pu être lue)';
  }
  return SNAPSHOT_SOURCE_NOTES[snapshotDateSource] ?? '';
}

// ---------------------------------------------------------------------------
// Achats groupés d'initiés
// ---------------------------------------------------------------------------

/**
 * Vue de `/screener/insider-cluster-buys`.
 *
 * **La fenêtre est en tête du payload et doit être en tête de l'écran.** Le
 * jeu SEC le plus récent au 2026-09-18 est `2026q1`, fenêtre de dépôt
 * 2026-01-02 → 2026-03-31 : « récemment » veut dire janvier-mars 2026, pas
 * cette semaine. Servir cette famille sans dater sa fenêtre serait la seule
 * vraie façon de mentir ici — et l'erreur serait de cinq mois.
 *
 * `notice` est la phrase du back, rendue VERBATIM : elle dit déjà que c'est
 * une mesure de dépôts publics et pas une recommandation, et la réécrire
 * créerait deux descriptions divergentes d'une même décision.
 */
export function insiderClusterView(payload) {
  if (!payload) return { status: 'loading', items: [] };
  const items = Array.isArray(payload.items) ? payload.items : [];
  const flagged = items.filter(isCollectiveFiling);
  return {
    status: items.length === 0 ? 'empty' : 'ok',
    window: {
      dataset: payload.dataset ?? null,
      start: payload.window_start ?? null,
      end: payload.window_end ?? null,
      snapshotDate: payload.snapshot_date ?? null,
    },
    notice: payload.notice ?? null,
    source: payload.source ?? null,
    minBuyers: payload.min_buyers ?? null,
    total: payload.total ?? 0,
    limit: payload.limit ?? null,
    offset: payload.offset ?? 0,
    items: items.map((item) => ({
      ...item,
      collectiveFiling: isCollectiveFiling(item),
    })),
    collectiveCount: flagged.length,
  };
}

/**
 * Plus d'initiés DISTINCTS que de transactions déclarées.
 *
 * C'est une contradiction VÉRIFIABLE ENTRE DEUX CHAMPS SERVIS, le seul type
 * de signalement que la doctrine de ce dépôt autorise — jamais une impression
 * d'invraisemblance. Un initié qui achète sur le marché produit au moins une
 * transaction : 14 acheteurs pour 2 transactions (LYEL), 23 pour 9 (EIKN),
 * 17 pour 9 (AKTS) ne peuvent pas être quatorze, vingt-trois ou dix-sept
 * achats individuels. Plusieurs déclarants figurent sur un même dépôt.
 *
 * **Mesuré sur les dix premières lignes à ≥ 3 initiés du 2026-09-18 : neuf
 * sont dans ce cas.** Ce sont massivement des sociétés récemment introduites
 * en bourse, où l'« achat » est le volet d'une opération collective — un
 * placement, une souscription de fondateurs — et non un achat sur le marché
 * deux ans après l'introduction. La seule ligne au motif inverse, SSP (20
 * acheteurs pour 45 transactions), est le profil d'achats individuels répétés.
 *
 * On NOMME le fait, on ne le transforme pas en filtre : l'appelant décide.
 */
export function isCollectiveFiling(item) {
  const buyers = item?.insider_buyers;
  const transactions = item?.insider_buy_transactions;
  if (typeof buyers !== 'number' || typeof transactions !== 'number') return false;
  return buyers > transactions;
}

/** Montant moyen par initié — de l'arithmétique, pas un verdict. */
export function valuePerBuyer(item) {
  const value = item?.insider_buy_value;
  const buyers = item?.insider_buyers;
  if (typeof value !== 'number' || typeof buyers !== 'number' || buyers <= 0) return null;
  return value / buyers;
}

/** « 2 janv. 2026 → 31 mars 2026 », ou `null` si la fenêtre manque. */
export function windowIsComplete(window) {
  return Boolean(window?.start && window?.end);
}
