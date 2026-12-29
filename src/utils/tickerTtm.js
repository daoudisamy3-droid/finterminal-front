/**
 * Agrégat glissant (TTM) — logique pure, et LA PREUVE DE SA FENÊTRE.
 *
 * Lit `/api/v1/ticker/{symbol}/fundamentals/ttm` (back PR #152). Tout le
 * jugement de forme vit ici ; `TtmSection.jsx` n'est qu'un rendu au-dessus.
 *
 * =========================================================================
 * LA RÈGLE QUI JUSTIFIE CE MODULE : AUCUN CHIFFRE SANS SON STATUT DE FENÊTRE
 * =========================================================================
 *
 * La colonne TTM de la source porte une date d'arrêté mais **ne déclare jamais
 * la durée qu'elle couvre**. Le back la vérifie poste par poste en recomposant
 * la fenêtre depuis les périodes intermédiaires publiées, et sert le résultat
 * de cette vérification à côté de chaque chiffre.
 *
 * Deux cotations le montrent mieux qu'une explication, et c'est le couple
 * contre lequel ce module a été écrit :
 *
 *   AAPL   17 concepts portent une valeur, 16 fenêtres sont DÉMONTRÉES.
 *   RIO.L  13 concepts portent une valeur, et ZÉRO fenêtre est démontrée —
 *          l'émetteur publie par semestre et la source ne sert aucun cadre
 *          trimestriel.
 *
 * `RIO.L` sert un chiffre d'affaires de 61 793 000 000 USD sur une fenêtre que
 * le dépôt ne peut ni confirmer ni contredire. **Un écran qui afficherait ce
 * montant sans montrer que sa fenêtre est invérifiable servirait un chiffre
 * sans sa mesure** — la faute exacte que la route `/dcf` a payée le
 * 2026-10-04, où quatorze pourcentages étaient servis sans mesure, dont onze
 * justes par accident, sans que rien ne les distingue.
 *
 * Trois conséquences, toutes portées par le code ci-dessous :
 *
 * 1. `isProvenWindow` teste la VALEUR du statut par table. Il ne teste JAMAIS
 *    l'inégalité au chemin heureux — c'est le défaut de front #65, où une
 *    valeur plus fine que celle attendue sortait sous le libellé du succès. Un
 *    dixième statut que le back ajouterait sort muet, jamais « démontrée ».
 * 2. `months_covered: null` ne devient JAMAIS « 12 mois ». La durée affichée
 *    est lue dans le champ servi ; là où il est nul, l'écran dit que la durée
 *    n'est pas démontrée. Une durée supposée vaut un chiffre inventé.
 * 3. Les trois compteurs de couverture sont SERVIS, jamais recomptés. Le
 *    troisième segment de la barre (les concepts sans valeur) se déduit des
 *    deux autres et du total demandé, et la somme des trois est contrôlée.
 *
 * =========================================================================
 * RIEN N'EST JAMAIS CONVERTI
 * =========================================================================
 *
 * `currency_basis.relation = minor_unit` est un facteur de SOUS-UNITÉ (GBp face
 * à GBP, facteur 100) : même devise, autre unité. **Ce n'est pas un taux de
 * change.** `fx_needed` veut dire qu'il MANQUE un taux, et la paire est nommée
 * pour qu'on sache laquelle, pas pour qu'on l'applique.
 *
 * Ce module ne multiplie donc aucun montant, par rien. Les deux devises sont
 * affichées là où elles sont : `reporting_currency` est l'unité des montants
 * publiés, `quote_currency` celle de la cotation. Sur `RIO.L` elles diffèrent
 * (USD contre GBp) et aucun des deux chiffres ne se déduit de l'autre ici.
 * `check:ttm` grep l'absence de toute arithmétique sur le facteur.
 *
 * =========================================================================
 * AUCUNE PROFONDEUR, AUCUN RATIO, AUCUN VERDICT
 * =========================================================================
 *
 * Mesuré côté back : aucune cotation ne rend plus d'une colonne TTM. Il n'y a
 * donc rien à comparer dans le temps depuis ce payload, et l'écran ne le
 * suggère pas. Aucun ratio n'est calculé : un multiple glissant demanderait un
 * cours, et surtout une décision sur ce qu'on fait d'un numérateur dont la
 * fenêtre n'est pas prouvée.
 */

import { format as fnsFormat, parseISO } from 'date-fns';
import { fr } from 'date-fns/locale';

import { formatLargeNumber, formatNumber, formatPercent } from './format.js';
import {
  AGGREGATION_LABELS,
  CURRENCY_RELATION_LABELS,
  UNAVAILABLE_REASON_LABELS,
  WINDOW_STATUS_LABELS,
} from '../components/fundamentals/ttmLabels.js';
import {
  CONCEPT_LABELS,
  CONCEPT_ORDER,
} from '../components/fundamentals/longHistoryLabels.js';

/**
 * Le seul statut qui démontre la fenêtre. Exporté pour que les contrôles le
 * nomment une fois plutôt que de recopier la chaîne.
 */
export const WINDOW_VERIFIED = 'verified_against_interim_periods';

/**
 * UNE FENÊTRE EST DÉMONTRÉE PARCE QUE LA TABLE LE DIT, PAS PARCE QU'ELLE N'EST
 * PAS AUTRE CHOSE.
 *
 * La forme `status !== <chemin heureux>` est interdite ici : c'est elle qui a
 * produit front #65. Un statut que cette table ne connaît pas n'est pas
 * démontré, et il ne reçoit pas non plus le libellé d'un autre.
 */
export function isProvenWindow(status) {
  return WINDOW_STATUS_LABELS[status]?.proven === true;
}

const PER_SHARE_DECIMALS = 4;

/** `{source, data, …}` → le bloc métier, ou le marqueur d'absence. */
function unwrap(response) {
  if (response === null || response === undefined) return null;
  if (response.absent === true) return response;
  return response.data ?? null;
}

/**
 * UN MONTANT DANS L'UNITÉ QUE LE BACK SERT, ET SEULEMENT CELLE-LÀ.
 *
 * Trois unités cohabitent dans un même payload et ne se lisent pas pareil :
 * une devise (`USD`), un décompte (`shares`) et un quotient (`USD/shares`).
 * Un nombre d'actions ne porte aucune devise ; un poste par action garde ses
 * décimales, parce que l'abréger en milliards n'aurait aucun sens.
 *
 * `null` rend `null` et JAMAIS `0`, ni un tiret nu : l'appelant affiche la
 * raison servie à la place.
 */
function displayValue(value, unit) {
  if (value === null || value === undefined) return null;
  if (unit === 'shares') return formatLargeNumber(value, '');
  if (typeof unit === 'string' && unit.includes('/')) {
    return `${formatNumber(value, PER_SHARE_DECIMALS)} ${unit}`;
  }
  return formatLargeNumber(value, unit ?? '');
}

/** Une date ISO servie, écrite en français. Jamais une date fabriquée. */
function frenchDate(iso) {
  if (!iso) return null;
  try {
    return fnsFormat(parseISO(iso), 'd MMMM yyyy', { locale: fr });
  } catch (error) {
    return null;
  }
}

/**
 * LA FENÊTRE D'UN POSTE, LUE ET NOMMÉE.
 *
 * Rend toujours les mêmes clés, quel que soit le statut : un composant ne doit
 * pas avoir à savoir lequel il lit pour savoir quoi lire. C'est la propriété
 * que le back s'impose dans son payload, reprise ici.
 */
export function windowView(window) {
  const w = window ?? {};
  const entry = WINDOW_STATUS_LABELS[w.status] ?? null;
  const proven = isProvenWindow(w.status);
  const monthsCovered = w.months_covered ?? null;
  const aggregation = w.aggregation ?? null;
  const aggEntry = AGGREGATION_LABELS[aggregation] ?? null;

  // LA DURÉE VIENT DU CHAMP SERVI. Là où il est nul, on dit qu'elle n'est pas
  // démontrée — on n'écrit pas « 12 mois », qui serait la mesure qu'on n'a pas.
  const durationLine =
    monthsCovered === null
      ? 'Durée de la fenêtre non démontrée'
      : `${monthsCovered === 12 ? 'Douze' : monthsCovered} mois démontrés par les périodes publiées`;

  // Les périodes réellement agrégées, nommées. Aucune liste n'est fabriquée
  // quand il n'y en a aucune : une fenêtre sans période n'a pas de contenu à
  // énumérer.
  const used = Array.isArray(w.periods_used) ? w.periods_used : [];
  const missing = Array.isArray(w.periods_missing) ? w.periods_missing : [];
  const expected = w.periods_expected ?? null;
  const cadence = w.cadence_months ?? null;
  let periodsLine = null;
  if (used.length > 0 && expected !== null && cadence !== null) {
    periodsLine = `${used.length} périodes sur ${expected} attendues, au rythme de ${cadence} mois : ${used.join(', ')}`;
  }
  const missingLine =
    missing.length > 0
      ? `Période${missing.length > 1 ? 's' : ''} attendue${missing.length > 1 ? 's' : ''} et absente${missing.length > 1 ? 's' : ''} : ${missing.join(', ')}`
      : null;

  // L'ÉCART EST CELUI DU CHAMP SERVI, et il n'est affiché que là où le back a
  // réellement pu agréger. Ce n'est pas un verdict : c'est une contradiction
  // entre deux champs de la même source, rendue lisible.
  const aggregate = w.interim_aggregate ?? null;
  const relativeGap = w.relative_gap ?? null;
  const divergenceLine =
    aggregate === null || relativeGap === null
      ? null
      : `Somme des périodes : ${displayValue(aggregate, w.unit ?? null)}, soit ${formatPercent(relativeGap, { withSign: false })} d’écart avec ce chiffre`;

  return {
    status: w.status ?? null,
    statusChip: entry?.chip ?? null,
    statusLabel: entry?.label ?? null,
    proven,
    monthsCovered,
    durationLine,
    aggregation,
    aggregationLabel: aggEntry?.label ?? null,
    aggregationNote: aggEntry?.note ?? null,
    cadenceMonths: cadence,
    periodsExpected: expected,
    periodsUsed: used,
    periodsMissing: missing,
    periodsLine,
    missingLine,
    interimAggregate: aggregate,
    relativeGap,
    divergenceLine,
    latestInterimEnd: w.latest_interim_end ?? null,
  };
}

/** La raison d'une absence de valeur, traduite. Une raison inconnue rend `null`. */
export function reasonView(reason) {
  return UNAVAILABLE_REASON_LABELS[reason] ?? null;
}

/**
 * LES DIX-NEUF CONCEPTS DE FLUX, DANS UN ORDRE DE LECTURE STABLE.
 *
 * L'ordre et les libellés viennent de la table de `/fundamentals/long` —
 * RÉUTILISÉS, pas recopiés. Deux tables divergeraient au premier changement de
 * vocabulaire, et l'onglet afficherait deux noms pour un même poste selon le
 * bloc qu'on regarde.
 *
 * Les concepts de BILAN ne peuvent pas apparaître : le back ne les sert pas
 * ici, parce qu'il n'existe aucun bilan glissant.
 */
export function conceptRows(payload) {
  const concepts = payload?.concepts ?? null;
  if (!concepts) return [];
  const served = Object.keys(concepts);
  const ordered = [
    ...CONCEPT_ORDER.filter((key) => served.includes(key)),
    ...served.filter((key) => !CONCEPT_ORDER.includes(key)),
  ];
  return ordered.map((key) => {
    const block = concepts[key] ?? {};
    const unit = block.unit ?? null;
    const value = block.value ?? null;
    const reason = block.unavailable_reason ?? null;
    // TRI-ÉTAT, lu par `??` et jamais par vérité booléenne : `null` veut dire
    // que le back n'a pas pu comparer à l'exercice clos, ce qui n'est pas
    // « différent ».
    const equalsLastAnnual = block.equals_last_annual ?? null;
    const lastAnnualEnd = block.last_annual_end ?? null;

    // `equals_last_annual: true` DOIT se voir. Sinon le lecteur croit tenir une
    // donnée plus fraîche que celle que l'historique annuel du même onglet lui
    // montre déjà quelques lignes plus haut.
    // La date servie est ISO (F171-5, Z2-7) : écrite en français, une chaîne
    // illisible reste telle quelle, une date absente n'est pas écrite.
    const annualEnd = frenchDate(lastAnnualEnd) ?? lastAnnualEnd;
    let annualLine = null;
    if (equalsLastAnnual === true) {
      annualLine = annualEnd
        ? `Identique au dernier exercice clos (${annualEnd}) : le TTM n’apporte rien de plus`
        : 'Identique au dernier exercice clos : le TTM n’apporte rien de plus';
    } else if (equalsLastAnnual === false) {
      annualLine = annualEnd ? `Dernier exercice clos : ${annualEnd}` : null;
    }

    return {
      key,
      label: CONCEPT_LABELS[key] ?? null,
      value,
      unit,
      valueDisplay: displayValue(value, unit),
      end: block.end ?? null,
      tagUsed: block.tag_used ?? null,
      reason,
      reasonLabel: reasonView(reason),
      equalsLastAnnual,
      lastAnnualEnd,
      annualLine,
      window: windowView({ ...(block.window ?? {}), unit }),
    };
  });
}

/**
 * LA COUVERTURE, TOUJOURS AFFICHÉE — PAS SEULEMENT QUAND ÇA MANQUE.
 *
 * C'est la mesure qui rend deux cotations impossibles à confondre. `AAPL` sert
 * 17 valeurs dont 16 fenêtres démontrées ; `RIO.L` en sert 13 dont **aucune**.
 * Deux écrans qui se ressembleraient seraient un mensonge, et un bloc de
 * couverture qui n'apparaîtrait qu'en cas de manque laisserait le second passer
 * pour le premier.
 *
 * Les trois compteurs sont SERVIS. Le troisième segment — les concepts que la
 * source ne sert pas du tout — se déduit du total demandé, et `segmentsClose`
 * dit si l'identité tient plutôt que de la supposer.
 */
export function coverageView(payload) {
  const cov = payload?.ttm_coverage ?? null;
  if (!cov) return null;
  const requested = cov.concepts_requested ?? null;
  const withValue = cov.concepts_with_value ?? null;
  const verified = cov.concepts_window_verified ?? null;
  const unverifiable = cov.concepts_window_unverifiable ?? null;
  const noValue =
    requested === null || withValue === null ? null : requested - withValue;

  const share = (part) =>
    part === null || requested === null || requested === 0
      ? null
      : part / requested;

  return {
    requested,
    withValue,
    verified,
    unverifiable,
    noValue,
    verifiedShare: share(verified),
    unverifiableShare: share(unverifiable),
    noValueShare: share(noValue),
    segmentsClose:
      verified !== null &&
      unverifiable !== null &&
      noValue !== null &&
      verified + unverifiable + noValue === requested,
    // LES DEUX PHRASES SONT CONSTRUITES DEPUIS LES COMPTEURS SERVIS, donc elles
    // ne peuvent pas se contredire toutes seules le jour où la mesure bouge.
    // Ce dépôt a payé trois fois une phrase en dur devenue fausse.
    headline: `Fenêtre de douze mois démontrée sur ${verified} des ${requested} concepts demandés`,
    detailLine: `${withValue} concepts portent une valeur, dont ${unverifiable} sans fenêtre démontrée. ${noValue} ne sont pas servis.`,
    missingConcepts: Array.isArray(cov.missing_concepts)
      ? cov.missing_concepts
      : [],
    statusCounts: cov.window_status_counts ?? {},
    // Les notes du back sont rendues VERBATIM. Les réécrire créerait deux
    // descriptions d'un même compromis, qui finiraient par diverger.
    notes: Array.isArray(cov.notes) ? cov.notes : [],
  };
}

/**
 * LES DEUX DEVISES, LÀ OÙ ELLES SONT — ET AUCUNE CONVERSION.
 *
 * `reporting_currency` est l'unité des montants publiés, `quote_currency` celle
 * de la cotation. Sur `RIO.L` elles diffèrent (USD contre GBp) et le payload
 * nomme la paire qui manque sans l'appliquer. Sur `TSCO.L` c'est une
 * sous-unité, facteur 100, **qui n'est pas un taux de change**.
 *
 * Le facteur est LU et AFFICHÉ ; il ne multiplie rien.
 */
export function currencyView(payload) {
  if (!payload) return null;
  const basis = payload.currency_basis ?? {};
  const relation = basis.relation ?? null;
  const entry = CURRENCY_RELATION_LABELS[relation] ?? null;
  const factor = basis.factor ?? null;
  return {
    reportingCurrency: payload.reporting_currency ?? null,
    quoteCurrency: payload.quote_currency ?? null,
    relation,
    factor: relation === 'minor_unit' ? factor : null,
    factorLine:
      relation === 'minor_unit' && factor !== null
        ? `Facteur de sous-unité : ${factor}`
        : null,
    fxPairNeeded: basis.fx_pair_needed ?? null,
    // `same` ne rend aucune phrase : une identité n'enseigne rien, et
    // l'afficher mettrait une mention de devise sous un chiffre déjà étiqueté.
    relationLine: entry?.shown === true ? entry.line(basis) : null,
  };
}

/**
 * L'ARRÊTÉ, NOMMÉ COMME UNE FENÊTRE ET NON COMME UNE DATE DE BILAN.
 *
 * « Douze mois glissants arrêtés au … » dit la nature de la grandeur. Une date
 * seule se lirait comme l'arrêté d'un exercice, qui est autre chose.
 */
export function periodEndLine(payload) {
  // Les deux orthographes sont acceptées : `extractTtm` expose `periodEnd`, et
  // un payload lu brut porte `period_end`. Ne lire qu'une seule des deux a
  // rendu cette ligne muette sur les sept cotations, et le contrôle l'a vu.
  const end = payload?.periodEnd ?? payload?.period_end ?? null;
  const written = frenchDate(end);
  if (!written) return null;
  return `Douze mois glissants arrêtés au ${written}`;
}

/**
 * Le normalizer de la famille. Passe le marqueur d'absence au composant plutôt
 * que de l'écraser en `null` : une cotation dont la source ne sert aucune
 * valeur n'est pas un incident, et le composant doit pouvoir le dire.
 */
export function extractTtm(response) {
  const data = unwrap(response);
  if (!data) return null;
  if (data.absent === true) {
    return { absent: true, detail: data.detail ?? null };
  }
  return {
    absent: false,
    source: response.source ?? null,
    shapeVersion: data.shape_version ?? null,
    sourceKind: data.source_kind ?? null,
    entityName: data.entity_name ?? null,
    periodEnd: data.period_end ?? null,
    taxonomy: data.taxonomy ?? null,
    concepts: data.concepts ?? null,
    ttm_coverage: data.ttm_coverage ?? null,
    currency_basis: data.currency_basis ?? null,
    reporting_currency: data.reporting_currency ?? null,
    quote_currency: data.quote_currency ?? null,
  };
}
