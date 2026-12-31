/**
 * Couverture hors US — vues PURES des champs que le back a ajoutés à
 * `/fundamentals/long`, `/quality` et `/screener`
 * (`finterminal-back/docs/non-us-coverage.md`, mesures dans
 * `docs/phase0/non-us-coverage.md`, 48 cotations × 33 familles).
 *
 * ## DEUX CHEMINS, DEUX PROFONDEURS, ET C'EST `source_kind` QUI LES SÉPARE
 *
 * `/fundamentals/long` et `/quality` répondent désormais sur toute cotation que
 * yfinance couvre. Un ticker US ne touche JAMAIS ce chemin — mesuré sur AAPL le
 * 2026-09-19, le payload SEC ne porte ni `source_kind`, ni `coverage.depth`,
 * ni `coverage.notes`, ni `currency_basis`, ni `shape_version`. La présence de
 * `source_kind` est donc le seul discriminant, et le front ne le DEVINE pas :
 * `hasNormalisedStatements` le lit. Corollaire tenu par `check:non-us` : sur un
 * payload SEC, toutes les vues de ce module rendent `null` ou `shown: false`,
 * donc l'écran d'un titre américain est inchangé au caractère près.
 *
 * ## PROFONDEUR : 4 À 5 EXERCICES CONTRE 20, ET CE N'EST PAS LA MÊME LECTURE
 *
 * Mesuré : ASML.AS 4 exercices (2022-2025), RIO.L 5. Le back sert la profondeur
 * dans `coverage.depth` ET la phrase qui en tire la conséquence dans
 * `coverage.notes` — « assez pour un ratio ou une croissance, pas pour un
 * percentile ni une bande de multiples ». Les notes sont rendues TELLES QUELLES
 * (règle du dépôt : réécrire une phrase du serveur crée deux descriptions
 * divergentes d'un seul compromis) ; `depthView` n'y ajoute que le régime, qui
 * est ce qui décide de l'affichage.
 *
 * ## LE REFUS DIT SA PROPRE RAISON
 *
 * Cinq familles de valorisation restent fermées hors US, mais **plus pour la
 * même raison** : le code d'erreur est resté `out_of_coverage`, le `detail` a
 * changé. Mesuré sur ASML.AS le 2026-09-19, `/dcf` sert « ces blocs exigent dix
 * exercices au moins… `/fundamentals/long` et `/quality`, eux, répondent sur
 * cette cotation » — tandis que `/governance` et `/holders` servent toujours
 * « couverture SEC limitée aux émetteurs US ». **Un seul code, trois
 * justifications** : le front rend le `detail`, jamais une phrase maison qui le
 * contredirait. `refusalView` est l'unique site de cette traduction.
 */

import {
  MIN_YEARS_FOR_DISTRIBUTION,
  coverageTaxonomyLabel,
  currencyRelationLabel,
  currencyRelationSentence,
  depthRegimeLabel,
  depthRegimeSentence,
  minorUnitName,
  screenerUniverseLabel,
  sourceKindLabel,
  sourceLabel,
} from '../components/coverage/labels.js';
import { formatNumber } from './format.js';

/** Back #1567 (D309) : le CIK existe, la SEC ne publie aucun fait XBRL sous lui. */
export const NO_XBRL_FACTS_CODE = 'no_xbrl_facts_for_cik';

/**
 * Le 404 que `fetchTickerData` transforme en valeur : `out_of_coverage` (émetteur
 * hors couverture) ou `no_xbrl_facts_for_cik` (la SEC ne publie aucun fait sous
 * ce CIK). Tout autre statut, et tout 404 sans l'un de ces deux marqueurs
 * (« Ticker introuvable »), rend `null` et remonte comme erreur.
 */
export function coverageRefusalFromError(status, body, symbol) {
  if (status !== 404) return null;
  if (body?.error !== 'out_of_coverage' && body?.error !== NO_XBRL_FACTS_CODE) return null;
  return {
    unavailable: true,
    // `code` ne sert qu'à dire POURQUOI : le second n'est ni un émetteur hors US
    // ni un symbole inconnu.
    code: body.error,
    detail: body.detail ?? null,
    symbol: body.symbol ?? symbol,
  };
}

const isMissing = (value) =>
  value === null || value === undefined || (typeof value === 'number' && Number.isNaN(value));

/** Le seul discriminant entre les deux chemins. Absent ⇒ chemin SEC. */
export function hasNormalisedStatements(data) {
  return Boolean(data?.source_kind);
}

// --- Le refus, et SA raison -------------------------------------------------------

/**
 * Un `detail` du back porte des chemins d'API entre accents graves —
 * « `/fundamentals/long` et `/quality` ». Les laisser à l'écran affiche des
 * accents graves nus ; les retirer de la chaîne modifierait une phrase qu'on
 * s'est engagé à rendre verbatim. On la DÉCOUPE donc : les mots sont
 * rigoureusement identiques, seuls les délimiteurs deviennent du style.
 *
 * Rend `[{text, code}]`, jamais `null` sur une chaîne non vide.
 */
export function detailSegments(detail) {
  if (typeof detail !== 'string' || detail.length === 0) return [];
  return detail
    .split('`')
    .map((text, index) => ({ text, code: index % 2 === 1 }))
    .filter((segment) => segment.text.length > 0);
}

/**
 * Traduction d'un 404 `out_of_coverage` déjà converti en valeur par
 * `fetchTickerData`.
 *
 * **Le `detail` du serveur EST la raison.** La phrase maison qui l'accompagnait
 * (« Cet émetteur est hors de la couverture SEC ») était vraie des huit familles
 * adossées à la SEC et FAUSSE des cinq familles de profondeur : elle
 * contredisait, deux lignes plus haut, le `detail` qui disait l'inverse. Le
 * cadre ne nomme donc plus aucune cause — il dit seulement que ce n'est pas un
 * incident — et `reason` est le `detail` lui-même. Un `detail` absent (que la
 * mesure n'a rencontré sur aucune des treize familles) retombe sur un cadre
 * générique qui, lui aussi, n'accuse personne.
 */
export function refusalView(payload) {
  if (!payload?.unavailable) return null;
  const detail = payload.detail ?? null;
  const noXbrl = payload.code === NO_XBRL_FACTS_CODE;
  return {
    state: 'unavailable',
    code: payload.code ?? null,
    frame: noXbrl
      ? 'Ce titre existe bien, mais la SEC ne publie aucun compte lisible par machine sous son numéro : il n’y a donc aucune série à tracer. Ce n’est ni un symbole inconnu, ni une panne, rien à réessayer. Le serveur le détaille :'
      : 'Ce bloc n’est pas servi sur cette cotation, et il ne le sera pas : la ressource n’existe pas. Ce n’est pas un incident, rien à réessayer. Le serveur en donne la raison :',
    detail,
    segments: detailSegments(detail),
    // Quand le serveur n'a rien dit, on ne parle pas à sa place.
    reason: detail ?? 'Le serveur n’a pas précisé la raison de ce refus.',
    symbol: payload.symbol ?? null,
  };
}

// --- Provenance -------------------------------------------------------------------

/**
 * D'où vient le payload, dans les mots du payload.
 *
 * `shown: false` sur le chemin SEC : l'écran d'un titre américain garde sa
 * mention d'origine mot pour mot, et cette vue n'y ajoute rien.
 */
export function provenanceView(response) {
  const data = response?.data ?? null;
  if (!data) return null;
  const normalised = hasNormalisedStatements(data);
  const source = response.source ?? null;
  const kind = data.source_kind ?? null;
  const sourceText = sourceLabel(source);
  const kindText = sourceKindLabel(kind);
  return {
    shown: normalised,
    source,
    sourceText,
    sourceKind: kind,
    sourceKindText: kindText,
    // « Yahoo Finance, états annuels normalisés ». Une source inconnue de la
    // table ne rend rien plutôt que son code machine.
    line: sourceText ? [sourceText, kindText].filter(Boolean).join(', ') : null,
    taxonomy: data.taxonomy ?? null,
    taxonomyText: coverageTaxonomyLabel(data.taxonomy),
    shapeVersion: data.shape_version ?? null,
    // Yahoo ne date ni ne nomme ses publications : aucun `filed`, aucun `form`,
    // donc aucun retraitement visible. C'est une propriété du chemin, pas du
    // titre, et elle se lit dans le payload plutôt que d'être supposée.
    dated: !normalised,
  };
}

// --- Profondeur -------------------------------------------------------------------

/**
 * Profondeur servie et ce qu'elle autorise.
 *
 * `depth` n'existe que sur le chemin normalisé ; sur le chemin SEC, la
 * profondeur se lit dans `years_min`/`years_max`, qui y sont servis depuis
 * toujours. `regime` est le seul jugement porté ici, et il est arithmétique :
 * dix exercices au moins pour une distribution, c'est le seuil du back.
 */
export function depthView(response) {
  const data = response?.data ?? null;
  const coverage = data?.coverage ?? null;
  if (!coverage) return null;
  const served = isMissing(coverage.depth) ? null : coverage.depth;
  const min = coverage.years_min ?? null;
  const max = coverage.years_max ?? null;
  const spanned = min !== null && max !== null ? max - min + 1 : null;
  const depth = served ?? spanned;
  const regime =
    depth === null
      ? null
      : depth >= MIN_YEARS_FOR_DISTRIBUTION
      ? 'distribution'
      : 'ratios_only';
  return {
    shown: hasNormalisedStatements(data),
    depth,
    // La profondeur SERVIE et l'intervalle d'années sont deux compteurs
    // distincts : un exercice manquant au milieu les sépare, et les confondre
    // annoncerait une continuité qu'on n'a pas vérifiée.
    yearsMin: min,
    yearsMax: max,
    yearsSpanned: spanned,
    regime,
    regimeText: depthRegimeLabel(regime),
    regimeSentence: depthRegimeSentence(regime),
    allowsDistribution: regime === null ? null : regime === 'distribution',
    depthText:
      depth === null
        ? null
        : `${formatNumber(depth, 0)} exercice${depth > 1 ? 's' : ''}`,
    rangeText: min !== null && max !== null ? `${min}–${max}` : null,
    // Phrases du back, rendues telles quelles.
    notes: Array.isArray(coverage.notes) ? coverage.notes : [],
    conceptsWithData: coverage.concepts_with_data ?? null,
    conceptsRequested: coverage.concepts_requested ?? null,
    missingConcepts: Array.isArray(coverage.missing_concepts) ? coverage.missing_concepts : [],
  };
}

// --- Devises ----------------------------------------------------------------------

/**
 * Les quatre relations, lisibles.
 *
 * Le facteur n'est affiché que sur `minor_unit`, où il vaut cent et où il est
 * la seule chose qui manque pour rapprocher un cours d'un montant publié. Sur
 * `same` il vaut un et le dire serait du bruit ; sur `fx_needed` il est `null`
 * et c'est la PAIRE qui porte l'information.
 *
 * Rien n'est converti. `factor` est servi pour être lu, jamais appliqué ici.
 */
export function currencyBasisView(response) {
  const data = response?.data ?? null;
  if (!data) return null;
  const basis = data.currency_basis ?? null;
  const relation = basis?.relation ?? null;
  if (!relation) return null;
  const quote = data.quote_currency ?? null;
  const reporting = data.reporting_currency ?? null;
  const factor = isMissing(basis.factor) ? null : basis.factor;
  const pair = basis.fx_pair_needed ?? null;
  return {
    // La relation vaut d'être dite dès qu'elle n'est pas l'identité : `same`
    // n'apprend rien, les trois autres changent la lecture.
    shown: relation !== 'same',
    relation,
    relationText: currencyRelationLabel(relation),
    sentence: currencyRelationSentence(relation),
    quoteCurrency: quote,
    reportingCurrency: reporting,
    quoteUnitName: minorUnitName(quote),
    // Facteur affiché sur la SEULE relation où il porte du sens.
    factor: relation === 'minor_unit' ? factor : null,
    factorText:
      relation === 'minor_unit' && factor !== null ? `× ${formatNumber(factor, 0)}` : null,
    fxPair: pair,
    isMinorUnit: relation === 'minor_unit',
    isFxNeeded: relation === 'fx_needed',
    // « GBp → GBP, × 100 » : le rapprochement, nommé, sans être fait.
    bridgeText:
      relation === 'minor_unit' && quote && reporting && factor !== null
        ? `${formatNumber(factor, 0)} ${quote} = 1 ${reporting}`
        : relation === 'fx_needed' && pair
        ? `paire manquante : ${pair}`
        : null,
  };
}

// --- Screener : l'univers des bornes financières -----------------------------------

/**
 * `financial_filters` de `/screener` (servi sur CHAQUE réponse).
 *
 * **`shown` n'est vrai que si une borne est active**, et c'est la décision du
 * back reprise telle quelle : sans borne active la jointure ne retire rien, et
 * l'avertissement serait du bruit sur chaque réponse de découverte
 * catégorielle. La mesure du back : `country=all&mic=all` rend 102 268 lignes,
 * la même requête avec `min_roe=15` en rend 1 064, toutes américaines ;
 * `country=Japan&min_piotroski=7` en rend **0** — et ce zéro ne veut pas dire
 * « aucune japonaise ne franchit le seuil ».
 *
 * `note` est la phrase du back, rendue verbatim. Le front n'y ajoute que le
 * fait qu'un total nul se lit autrement quand une borne est active — une
 * information de CONTEXTE, pas une réécriture.
 */
export function financialFiltersView(payload) {
  const block = payload?.financial_filters ?? null;
  if (!block) return null;
  const applied = Array.isArray(block.applied) ? block.applied : [];
  const total = isMissing(payload?.total) ? null : payload.total;
  return {
    // Une borne active, et une seule condition : c'est le contrat du back.
    shown: applied.length > 0,
    applied,
    appliedCount: applied.length,
    universe: block.universe ?? null,
    // `universes` est la liste servie depuis que la CVM brésilienne a rejoint
    // la SEC ; `universe` reste le code composé. On lit la liste quand elle est
    // là, sinon le code seul — un back plus ancien ne casse pas l'écran.
    universes: Array.isArray(block.universes) ? block.universes : null,
    universeText: screenerUniverseLabel(block.universe, block.universes),
    note: block.note ?? null,
    segments: detailSegments(block.note),
    // Le cas qui a motivé le champ : un zéro sous une borne financière ne dit
    // rien de l'univers hors US, il dit que l'univers des bornes l'exclut.
    emptyUnderBound: applied.length > 0 && total === 0,
    total,
  };
}
