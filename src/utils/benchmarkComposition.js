/**
 * Le sous-onglet « Portefeuille › Benchmark » — lecture pure de DEUX payloads.
 *
 * | | `/portfolio/benchmark/composition` | `/portfolio/benchmark/sector-gaps` |
 * |---|---|---|
 * | objet | le FONDS seul | le fonds CONTRE le portefeuille |
 * | lit la base | non | oui (`/summary`) |
 * | taxonomie | `yahoo_fund_sector` | les DEUX, rapprochées par le back |
 *
 * Contrat : `docs/benchmark-isdw-composition.md` §1 côté back. Mesures :
 * `docs/phase0/benchmark-isdw-composition.md` (2026-10-04).
 *
 * **Objet métier NU, sans enveloppe `{source, data}`.** Ce n'est pas la forme
 * des routes *ticker* : tous les `/portfolio/*` servent à plat, et un test du
 * back le verrouille. Rien à déballer ici.
 *
 * Aucun rendu : le dépôt n'a pas de lanceur de tests React (cf. `CLAUDE.md`),
 * donc la logique sort du JSX et se vérifie par `scripts/check-benchmark.mjs`
 * sur des payloads produits par les fonctions du back elles-mêmes. Même
 * découpage que `sector.js`, `watchlistMetrics.js` et `peersSelection.js` — et
 * c'est ce que la PR #65 a fait avec `snapshotSourceNote()`.
 *
 * ## LA LEÇON DE LA PR #65 : on teste la valeur d'ÉCHEC, jamais l'inégalité
 *
 * `ScreenerFooter.jsx` testait `snapshotDateSource !== 'github_commit'` et
 * annonçait « date illisible » dès qu'il voyait une valeur PLUS FINE. Le même
 * piège ici serait d'écrire `unavailable_reason !== null → panne` : les six
 * valeurs sont DISJOINTES et deux d'entre elles ne sont pas des pannes du
 * tout. `unavailabilityView` commute donc sur la valeur, et seule
 * `source_unavailable` sort `retryable: true`. Une valeur INCONNUE ne devient
 * jamais une panne par défaut — elle sort sans libellé et sans réessai.
 *
 * ## `top_holdings` N'EST PAS « la composition »
 *
 * Mesuré : les 10 lignes servies pèsent **36,43 %** du fonds. Le payload sert
 * `weight_covered`, `weight_not_covered` et `is_complete_portfolio: false`
 * EXPRÈS, pour qu'un consommateur ne normalise pas ces dix poids à 100 %.
 * `topHoldingsView` fabrique donc la phrase de couverture à partir des deux
 * champs servis, et elle n'est pas une note de bas de page : la vue la rend
 * disponible au même rang que le tableau.
 *
 * ## LES FRAIS : DEUX UNITÉS, et on ne multiplie RIEN
 *
 * `expense_ratio` vaut `0.006` (fraction), `expense_ratio_pct` vaut `0.6`
 * (pourcentage), et `unit` dit laquelle le payload porte. Les deux disent
 * 0,60 %. `feesView` lit `expense_ratio_pct` et le passe à `formatPercent`
 * avec `alreadyPercent: true` — aucune multiplication, aucune division. C'est
 * la classe de défaut déjà payée deux fois par ce dépôt (les cotations en
 * pence ×100, la capitalisation sans unité).
 *
 * **`expense_ratio: null` n'est jamais `0.0`** : un fonds sans ratio publié
 * n'a pas des frais nuls.
 *
 * ## LES POIDS SECTORIELS SOMMENT À 1,000000004
 *
 * Pas à 1. `healthcare` vaut `0.122600004` en amont — signature d'un `float32`
 * élargi. Aucune égalité exacte n'est écrite ici, et la somme n'est pas
 * affichée à neuf décimales : `sum`, `sums_to_one` et `sum_tolerance` sont
 * SERVIS, et c'est eux qu'on lit.
 *
 * ## UN ZÉRO MESURÉ S'AFFICHE COMME UN ZÉRO
 *
 * `financial_services` vaut `0.0` — cohérent avec le filtre AAOIFI du fonds —
 * et le back le NOMME dans `zero_weight_sectors`. On lit cette liste plutôt
 * que de tester `pct === 0` : « on a regardé, il n'y en a pas » et « on n'a
 * pas regardé » appellent deux réactions, et seul le back sait laquelle.
 * Jamais `—`.
 *
 * ## L'ÉCART NE FERME PAS TOUJOURS, ET LE PAYLOAD DIT POURQUOI
 *
 * `gap_sum_closes` tombe à `false` dès qu'une des TROIS causes nommées est
 * présente : une clé amont non rapprochée, un libellé de portefeuille hors
 * taxonomie, ou une part de portefeuille sans secteur connu. `closureView`
 * dérive les causes PRÉSENTES des champs servis, donc l'écran ne devine
 * jamais. Masquer une ligne pour que le total tombe juste serait un faux.
 *
 * ## `gap_pct: null` N'EST PAS ZÉRO — et `portfolio_pct` n'est JAMAIS null
 *
 * Les deux cas existent et ne se confondent pas :
 *
 * | champ | `null` veut dire | `0.0` veut dire |
 * |---|---|---|
 * | `gaps[].gap_pct` | un des deux termes manque | un écart NUL mesuré |
 * | `gaps[].benchmark_pct` | la source ne sert plus cette clé | poids nul mesuré |
 * | `gaps[].portfolio_pct` | **n'arrive jamais** | zéro MESURÉ (7 secteurs sur 11) |
 *
 * ## AUCUN VERDICT
 *
 * Un écart sectoriel se MESURE. Le signe porte toute l'information, et il est
 * expliqué par la `note` du back. Il n'y a ici ni `direction`, ni `verdict`,
 * ni `severity`, ni seuil, ni « surpondéré » : « +4,01 pt contre l'indice »
 * est une mesure, « surpondéré » est déjà un jugement de gestion. Le back
 * verrouille l'absence de 18 mots dans ses deux payloads ;
 * `check:benchmark` tient la même ligne sur ce module et sur ses composants.
 */

import { formatNumber, formatPercent } from './format.js';
import {
  benchmarkSectorLabel,
  benchmarkTaxonomyLabel,
  gapUnavailableReasonLabel,
  refusedFieldLabel,
} from '../components/portfolio/benchmarkLabels.js';
// La palette et le libellé GICS sont RÉUTILISÉS, pas recopiés : un secteur
// garde la même teinte et le même nom que sur la carte d'exposition
// sectorielle de l'onglet Portefeuille, qui est exactement l'autre lecture du
// même euro.
import { sectorColor } from './sector.js';
import { sectorLabel } from '../components/portfolio/labels.js';

const isMissing = (value) =>
  value === null || value === undefined || Number.isNaN(value);

/**
 * UNE FRACTION QUI EXPRIME DES POINTS. Même règle que `gaps_in_points` de
 * l'onglet Valorisation (`formatValuation(v, 'points')`) : `0.040078966` est
 * **+4,01 pt**, ni « 4,01 % », ni « 0,04 ».
 *
 * Le signe est porté explicitement, parce qu'il porte TOUTE l'information d'un
 * écart. Il n'est pas un verdict : positif veut dire « le portefeuille pèse
 * plus que le fonds », ce que la `note` du back écrit noir sur blanc.
 *
 * `formatNumber` et jamais `toFixed()` : virgule décimale, espace des
 * milliers, règle du dépôt.
 */
export function formatPoints(fraction) {
  if (isMissing(fraction)) return '—';
  return `${fraction > 0 ? '+' : ''}${formatNumber(fraction * 100, 2)} pt`;
}

/** Une part de 1, en pourcentage, SANS signe : une part n'est pas une variation. */
function partDisplay(fraction) {
  if (isMissing(fraction)) return '—';
  return formatPercent(fraction, { withSign: false });
}

/**
 * LES SIX `unavailable_reason`, ET CE QUE L'ÉCRAN EN FAIT.
 *
 * Les deux routes rendent TOUJOURS 200, jamais 404 ni 503 : « un symbole de
 * benchmark muet est un défaut de source, pas une ressource absente ». Le
 * front n'a donc qu'UN chemin à gérer, et c'est celui-ci.
 *
 * `retryable` est la seule information qui distingue les six, et elle n'est
 * vraie QUE sur `source_unavailable` (429, 5xx, panne réseau). `not_a_fund`
 * est un défaut de CONFIGURATION : le symbole répond, ce n'est pas un fonds,
 * et retenter trois fois une réponse figée n'y changerait rien. Les confondre
 * est exactement ce que le back a refusé de faire en inventant
 * `NotAFundError` plutôt que de laisser passer un 503.
 *
 * `kind` sépare ce qui touche TOUT le panneau (`source`, `config`) de ce qui
 * n'en touche qu'une partie (`scope`) : `no_benchmark_sector_weightings` et
 * `no_portfolio_sector_exposure` ne concernent que l'écart sectoriel.
 */
export const UNAVAILABILITY = {
  not_a_fund: { kind: 'config', retryable: false },
  symbol_not_found: { kind: 'config', retryable: false },
  source_unavailable: { kind: 'source', retryable: true },
  no_benchmark_sector_weightings: { kind: 'scope', retryable: false },
  no_portfolio_sector_exposure: { kind: 'scope', retryable: false },
};

/**
 * Disponible, ou indisponible AVEC sa valeur d'échec nommée.
 *
 * **On teste la valeur, pas l'inégalité au cas nominal.** Une raison inconnue
 * — une septième valeur qu'un back futur servirait — rend `available: false`,
 * `retryable: false` et AUCUN libellé : l'écran dit alors « indisponible »
 * sans inventer de cause et sans inviter à retenter. C'est la règle du dépôt
 * (une clé inconnue n'affiche rien) et le contraire du défaut de la PR #65.
 */
export function unavailabilityView(reason) {
  if (isMissing(reason)) {
    return {
      available: true,
      reason: null,
      label: null,
      retryable: false,
      kind: null,
    };
  }
  const known = Object.hasOwn(UNAVAILABILITY, reason)
    ? UNAVAILABILITY[reason]
    : null;
  return {
    available: false,
    reason,
    label: gapUnavailableReasonLabel(reason),
    retryable: known ? known.retryable : false,
    kind: known ? known.kind : null,
  };
}

/** L'identité du fonds, servie par les deux payloads. */
function identity(payload) {
  return {
    symbol: payload?.benchmark_symbol ?? null,
    name: payload?.benchmark_name ?? null,
    currency: payload?.benchmark_currency ?? null,
    rationale: payload?.benchmark_rationale ?? null,
    asOf: payload?.as_of ?? null,
    shapeVersion: payload?.shape_version ?? null,
    source: payload?.source ?? null,
  };
}

/**
 * LES PRINCIPALES POSITIONS — dix lignes, et la part du fonds qu'elles font.
 *
 * Le bloc ne s'intitule JAMAIS « Composition » : mesuré, il couvre 36,43 % du
 * fonds. La phrase de couverture est construite depuis `weight_covered` et
 * `weight_not_covered`, tous deux servis, et elle est rendue au même rang que
 * le tableau — pas en note de bas de page.
 *
 * `barPct` est une ÉCHELLE de tracé (part du plus gros poids servi), pas une
 * donnée : elle existe pour que dix barres soient lisibles côte à côte.
 */
export function topHoldingsView(block) {
  const holdings = Array.isArray(block?.holdings) ? block.holdings : [];
  const covered = isMissing(block?.weight_covered) ? null : block.weight_covered;
  const notCovered = isMissing(block?.weight_not_covered)
    ? null
    : block.weight_not_covered;
  const max = holdings.reduce(
    (acc, h) => (isMissing(h?.weight) ? acc : Math.max(acc, h.weight)),
    0
  );

  const rows = holdings.map((h) => ({
    symbol: h?.symbol ?? null,
    // `name` peut manquer ; `symbol` est, lui, toujours présent.
    name: h?.name ?? null,
    weight: isMissing(h?.weight) ? null : h.weight,
    // Les DEUX unités sont servies : on affiche celle qui correspond au
    // formateur, et on ne multiplie rien soi-même.
    weightDisplay: isMissing(h?.weight_pct)
      ? '—'
      : formatPercent(h.weight_pct, { alreadyPercent: true, withSign: false }),
    barPct: isMissing(h?.weight) || max <= 0 ? 0 : h.weight / max,
  }));

  return {
    available: holdings.length > 0,
    rows,
    count: block?.count ?? rows.length,
    covered,
    coveredDisplay: partDisplay(covered),
    notCovered,
    notCoveredDisplay: partDisplay(notCovered),
    // Mesuré `false`, et le champ existe pour que personne n'ait à le déduire
    // du compte de lignes.
    isCompletePortfolio: block?.is_complete_portfolio === true,
    coverageLine: coverageLine(block),
    note: block?.note ?? null,
  };
}

/**
 * LA PHRASE QUI REND L'ÉCART LISIBLE — bâtie sur les deux champs servis.
 *
 * Elle ne dit pas « attention » et ne qualifie rien : elle énonce quelle part
 * du fonds les lignes servies couvrent, et quelle part ne l'est pas. Sans
 * elle, dix lignes alignées sous un titre se lisent comme le fonds entier.
 *
 * `null` quand le back ne sert aucune ligne (`holdings: []` et `count: 0`
 * ensemble) : il n'y a alors aucune couverture à annoncer, et ce n'est pas une
 * panne.
 */
export function coverageLine(block) {
  const holdings = Array.isArray(block?.holdings) ? block.holdings : [];
  if (holdings.length === 0) return null;
  const count = block?.count ?? holdings.length;
  const covered = isMissing(block?.weight_covered) ? null : block.weight_covered;
  const notCovered = isMissing(block?.weight_not_covered)
    ? null
    : block.weight_not_covered;
  if (covered === null) {
    return `${formatNumber(count, 0)} lignes servies. La part du fonds qu’elles couvrent n’est pas servie.`;
  }
  if (block?.is_complete_portfolio === true) {
    return `${formatNumber(count, 0)} lignes servies, et elles couvrent le fonds entier.`;
  }
  const reste =
    notCovered === null
      ? 'Le reste du fonds n’est pas servi.'
      : `Les ${partDisplay(notCovered)} restants du fonds ne sont pas servis.`;
  return `Ces ${formatNumber(count, 0)} lignes pèsent ${partDisplay(
    covered
  )} du fonds. ${reste}`;
}

/**
 * LES POIDS SECTORIELS DU FONDS — référentiel Yahoo, DISTINCT du GICS.
 *
 * Les clés sont traduites par `benchmarkSectorLabel` et jamais rapprochées du
 * GICS ici : la correspondance des deux nomenclatures est une table EXPLICITE
 * du back, servie par `/sector-gaps`, et la refaire côté écran produirait une
 * seconde vérité. Les barres portent donc une teinte NEUTRE unique plutôt
 * qu'une teinte de `SECTOR_COLORS` — un aplat de la palette sectorielle
 * affirmerait que `technology` EST « Technologies de l'information ».
 *
 * `isMeasuredZero` vient de `zero_weight_sectors`, LU et non déduit d'un test
 * `pct === 0` : seul le back sait distinguer un zéro mesuré d'un trou.
 */
export function sectorWeightingsView(block) {
  const weights = block?.weights ?? {};
  const keys = Object.keys(weights);
  const zeros = new Set(
    Array.isArray(block?.zero_weight_sectors) ? block.zero_weight_sectors : []
  );
  const max = keys.reduce(
    (acc, key) => (isMissing(weights[key]) ? acc : Math.max(acc, weights[key])),
    0
  );

  const rows = keys
    .map((key) => ({
      key,
      label: benchmarkSectorLabel(key),
      pct: isMissing(weights[key]) ? null : weights[key],
      // UN ZÉRO MESURÉ S'AFFICHE COMME UN ZÉRO. `partDisplay(0)` rend
      // « 0,00 % » ; jamais `—`, qui dirait « pas mesuré ».
      pctDisplay: partDisplay(weights[key]),
      isMeasuredZero: zeros.has(key),
      barPct: isMissing(weights[key]) || max <= 0 ? 0 : weights[key] / max,
    }))
    .sort(byPctThenLabel);

  const sum = isMissing(block?.sum) ? null : block.sum;
  return {
    available: keys.length > 0,
    rows,
    count: block?.count ?? keys.length,
    taxonomy: block?.taxonomy ?? null,
    taxonomyLabel: benchmarkTaxonomyLabel(block?.taxonomy),
    sum,
    // La somme vaut 1,000000004 : affichée à deux décimales, elle rend
    // « 100,00 % ». Surtout pas « 100,0000004 % », et surtout aucune égalité
    // exacte écrite nulle part.
    sumDisplay: partDisplay(sum),
    // SERVI. Le front ne recalcule pas la tolérance et ne compare pas à 1.
    sumsToOne: block?.sums_to_one ?? null,
    tolerance: isMissing(block?.sum_tolerance) ? null : block.sum_tolerance,
    zeroWeightSectors: [...zeros],
    zeroWeightLabels: [...zeros].map(benchmarkSectorLabel).filter(Boolean),
    sumLine: sumLine(block),
    note: block?.note ?? null,
  };
}

/**
 * Ce que la somme des poids vaut, et si elle tient dans la tolérance SERVIE.
 *
 * Les trois termes viennent du payload (`sum`, `sums_to_one`,
 * `sum_tolerance`). Rien n'est recalculé, et aucune phrase n'affirme « = 100 »
 * : la somme mesurée est `1.000000004`, et c'est `sums_to_one` qui dit si
 * l'écart tient.
 */
export function sumLine(block) {
  const sum = isMissing(block?.sum) ? null : block.sum;
  if (sum === null) return null;
  const tolerance = isMissing(block?.sum_tolerance) ? null : block.sum_tolerance;
  const base = `Somme des poids servis : ${partDisplay(sum)}`;
  if (block?.sums_to_one === true) {
    return tolerance === null
      ? `${base}, dans la tolérance servie.`
      : `${base}, dans la tolérance servie de ${formatNumber(
          tolerance * 100,
          6
        )} pt.`;
  }
  if (block?.sums_to_one === false) {
    return `${base} — hors de la tolérance servie. Le payload la sert telle quelle plutôt que de l’arrondir.`;
  }
  return base;
}

/**
 * LES FRAIS — une valeur, DEUX unités servies, et zéro arithmétique ici.
 *
 * On lit `expense_ratio_pct` (0.6) et on le passe à `formatPercent` avec
 * `alreadyPercent: true`, ce qui rend « 0,60 % ». La fraction (`0.006`) reste
 * disponible à côté, et `unit` dit laquelle des deux le payload porte. Aucune
 * multiplication, aucune division : c'est exactement ce que les deux champs
 * servis existent pour éviter.
 *
 * `null` sort indisponible, jamais `0,00 %` : un fonds sans ratio publié n'a
 * pas des frais nuls. `unit` et `source` restent remplis — ils décrivent le
 * CHAMP, pas la valeur.
 */
export function feesView(block) {
  const pct = isMissing(block?.expense_ratio_pct)
    ? null
    : block.expense_ratio_pct;
  const fraction = isMissing(block?.expense_ratio) ? null : block.expense_ratio;
  return {
    available: pct !== null,
    pct,
    pctDisplay:
      pct === null
        ? '—'
        : formatPercent(pct, { alreadyPercent: true, withSign: false }),
    fraction,
    fractionDisplay: fraction === null ? '—' : formatNumber(fraction, 4),
    unit: block?.unit ?? null,
    source: block?.source ?? null,
    note: block?.note ?? null,
  };
}

/**
 * LA ROTATION ANNUELLE DES POSITIONS — une FRACTION, et elle le DIT désormais.
 *
 * Même forme que `feesView`, et c'est voulu : le back sert les deux blocs sur
 * le même modèle (`turnover` / `turnover_pct` contre `expense_ratio` /
 * `expense_ratio_pct`), avec le même mot d'unité. Deux lecteurs différents pour
 * deux blocs identiques auraient fini par en lire un comme l'autre.
 *
 * CE CHAMP SORTAIT EN NOMBRE NU, et c'était juste à l'époque : le back servait
 * `0.32950002` sans rien dire de son échelle, donc afficher « 32,95 % »
 * affirmait une unité que personne n'avait mesurée. Elle l'est maintenant —
 * back #146, 24 fonds — et par l'INTER-fonds, pas l'intra : aucun fonds ne
 * porte les deux lectures à la fois, donc rien ne se confronte sur un même
 * symbole. Ce qui tranche est que la MÊME ligne amont rend 6,35 sur BIL, ce qui
 * est impossible en pourcentage pour un fonds de bons du Trésor à 1-3 mois.
 *
 * DONC : aucun plafond, et aucun invariant `<= 1`. La fraction n'est pas bornée.
 * `turnover: null` n'est JAMAIS `0 %` — une rotation non publiée n'est pas un
 * fonds qui ne tourne pas. `unit` et `source` restent remplis : ils décrivent
 * le CHAMP, pas la valeur, et le back les sert jusque dans les payloads
 * d'indisponibilité — le front n'a donc pas à tester la présence du bloc.
 */
export function turnoverView(block) {
  const pct = isMissing(block?.turnover_pct) ? null : block.turnover_pct;
  const fraction = isMissing(block?.turnover) ? null : block.turnover;
  return {
    available: pct !== null,
    pct,
    pctDisplay:
      pct === null
        ? '—'
        : formatPercent(pct, { alreadyPercent: true, withSign: false }),
    fraction,
    fractionDisplay: fraction === null ? '—' : formatNumber(fraction, 4),
    unit: block?.unit ?? null,
    source: block?.source ?? null,
    note: block?.note ?? null,
  };
}

/**
 * LES CLASSES D'ACTIFS — six postes, dont quatre à zéro MESURÉ.
 *
 * `asset_classes` ne porte pas de `zero_weight_*` : ici le back sert les six
 * clés ou aucune, et `sum` dit si le bloc est rempli. Un `0.0` servi est donc
 * un zéro mesuré par construction — un fonds 99,68 % actions n'a pas
 * d'obligations — et il s'affiche « 0,00 % ».
 */
export function assetClassesView(block) {
  const weights = block?.weights ?? {};
  const keys = Object.keys(weights);
  const rows = keys
    .map((key) => ({
      key,
      label: benchmarkSectorLabel(key),
      pct: isMissing(weights[key]) ? null : weights[key],
      pctDisplay: partDisplay(weights[key]),
    }))
    .sort(byPctThenLabel);
  const sum = isMissing(block?.sum) ? null : block.sum;
  return {
    available: keys.length > 0,
    rows,
    sum,
    sumDisplay: partDisplay(sum),
  };
}

/**
 * CE QUE LE BACK REFUSE DE SERVIR, AVEC SA RAISON — jamais une valeur.
 *
 * Huit champs (l'encours du fonds, les quatre multiples d'`equity_holdings`,
 * deux champs `null` des deux côtés, et la colonne `Category Average`), chacun
 * avec LA MESURE qui justifie le refus. Aucun n'est affiché, aucun n'est allé
 * chercher ailleurs.
 *
 * La raison est celle du PAYLOAD, verbatim : une phrase inventée ici ferait
 * deux descriptions d'un seul refus — la règle du dépôt pour `pricing.note` et
 * `fx.approximation`. Le libellé du champ, lui, est traduit : un identifiant
 * machine ne doit pas atteindre l'écran.
 */
export function refusedFieldsView(map) {
  const entries = Object.entries(map ?? {});
  return {
    // Les champs de STRUCTURE existent même vides : un objet vide n'est pas
    // une panne, c'est l'absence de refus à déclarer.
    count: entries.length,
    rows: entries
      .map(([field, reason]) => ({
        field,
        label: refusedFieldLabel(field) ?? field,
        reason: typeof reason === 'string' ? reason : null,
      }))
      .sort((a, b) => a.label.localeCompare(b.label, 'fr')),
  };
}

/** La vue complète du panneau « le fonds ». */
export function compositionView(payload) {
  const state = unavailabilityView(payload?.unavailable_reason);
  const overview = payload?.fund_overview ?? {};
  return {
    ...state,
    served: !isMissing(payload),
    ...identity(payload),
    overview: {
      family: overview.family ?? null,
      legalType: overview.legal_type ?? null,
      // `null` MESURÉ des deux côtés (`categoryName` et `.info.category`) :
      // le fonds n'est pas catégorisé chez Yahoo. Jamais comblé par `longName`.
      categoryName: overview.category_name ?? null,
      // La chaîne VIDE amont, normalisée en `null` par le back.
      description: overview.description ?? null,
    },
    holdings: topHoldingsView(payload?.top_holdings),
    sectors: sectorWeightingsView(payload?.sector_weightings),
    fees: feesView(payload?.fees),
    assetClasses: assetClassesView(payload?.asset_classes),
    // PORTE SON UNITÉ depuis back #146 (`fraction`), comme les frais. Ce champ
    // était un NOMBRE NU sans unité déclarée, et sortait donc sans « % » ;
    // l'unité est mesurée, l'affichage la porte. Voir `turnoverView`.
    holdingsTurnover: turnoverView(payload?.holdings_turnover),
    refused: refusedFieldsView(payload?.refused_fields),
    caveats: Array.isArray(payload?.caveats) ? [...payload.caveats] : [],
  };
}

/**
 * L'IDENTITÉ DE CLÔTURE — vérifiable, pas affirmée.
 *
 *     gap_sum_pct = portfolio_mapped_pct − benchmark_pct
 *
 * avec `benchmark_pct = 1.000000004` et non 1. Les trois termes sont servis
 * pour être revérifiés, et `gap_sum_closes` dit si l'identité tient dans la
 * tolérance servie.
 *
 * **Les causes de non-clôture sont DÉRIVÉES des champs servis**, jamais
 * devinées. Il y en a trois, elles peuvent cumuler, et chacune est nommée avec
 * sa mesure :
 *
 * 1. une clé amont non rapprochée (`unmapped.benchmark_sector_keys`) ;
 * 2. un libellé de portefeuille hors taxonomie (`unmapped.portfolio_sectors`) ;
 * 3. une part de portefeuille sans secteur connu (`portfolio_unknown_pct`).
 *
 * La troisième est la plus importante à l'écran : la ligne concernée n'est ni
 * répartie au prorata — ce qui inventerait une exposition — ni retirée du
 * total — ce qui gonflerait toutes les autres parts. L'écart ne ferme donc
 * pas, et c'est VOLONTAIRE. Un écart qui fermerait quand même aurait jeté une
 * ligne en silence.
 */
export function closureView(payload) {
  const totals = payload?.totals ?? {};
  const unmapped = payload?.unmapped ?? {};
  const unknownPct = isMissing(totals.portfolio_unknown_pct)
    ? null
    : totals.portfolio_unknown_pct;
  const tolerance = isMissing(totals.tolerance) ? null : totals.tolerance;

  const benchmarkKeys = Array.isArray(unmapped.benchmark_sector_keys)
    ? unmapped.benchmark_sector_keys
    : [];
  const portfolioSectors = Array.isArray(unmapped.portfolio_sectors)
    ? unmapped.portfolio_sectors
    : [];

  const causes = [];
  if (benchmarkKeys.length > 0) {
    causes.push({
      kind: 'benchmark_unmapped',
      text: `${formatNumber(
        benchmarkKeys.length,
        0
      )} clé(s) sectorielle(s) du fonds ne sont pas rapprochées de la taxonomie du portefeuille, pour ${partDisplay(
        unmapped.benchmark_weight_unmapped
      )} du fonds.`,
    });
  }
  if (portfolioSectors.length > 0) {
    causes.push({
      kind: 'portfolio_unmapped',
      text: `${formatNumber(
        portfolioSectors.length,
        0
      )} libellé(s) de secteur du portefeuille sortent de la taxonomie servie, pour ${partDisplay(
        unmapped.portfolio_weight_unmapped
      )} du portefeuille.`,
    });
  }
  if (unknownPct !== null && tolerance !== null && unknownPct > tolerance) {
    causes.push({
      kind: 'portfolio_unknown',
      text: `${partDisplay(
        unknownPct
      )} du portefeuille n’a pas de secteur connu. Cette part n’est ni répartie sur les onze secteurs ni retirée du total, donc la somme des écarts ne ferme pas.`,
    });
  }

  return {
    // SERVI, tri-état : `null` quand `unavailable_reason` est non nul — les
    // deux champs arrivent ensemble, jamais l'un sans l'autre.
    closes: totals.gap_sum_closes ?? null,
    mappedPct: isMissing(totals.portfolio_mapped_pct)
      ? null
      : totals.portfolio_mapped_pct,
    mappedDisplay: partDisplay(totals.portfolio_mapped_pct),
    unknownPct,
    unknownDisplay: partDisplay(unknownPct),
    benchmarkPct: isMissing(totals.benchmark_pct) ? null : totals.benchmark_pct,
    benchmarkDisplay: partDisplay(totals.benchmark_pct),
    gapSumPct: isMissing(totals.gap_sum_pct) ? null : totals.gap_sum_pct,
    gapSumDisplay: formatPoints(totals.gap_sum_pct),
    tolerance,
    toleranceDisplay:
      tolerance === null ? '—' : `${formatNumber(tolerance * 100, 6)} pt`,
    causes,
    unmappedBenchmarkKeys: benchmarkKeys.map((key) => ({
      key,
      label: benchmarkSectorLabel(key),
    })),
    unmappedPortfolioSectors: portfolioSectors.map((name) => ({
      key: name,
      label: sectorLabel(name),
    })),
  };
}

/**
 * LA PART DU PORTEFEUILLE SANS SECTEUR CONNU — servie, nommée, AFFICHÉE.
 *
 * Elle vit HORS des onze, jamais comme un douzième secteur, et
 * `benchmark_counterpart: null` dit qu'aucun poids du fonds ne lui répond —
 * « inconnu » n'est pas un secteur du référentiel Yahoo. Ce `null` est donc
 * une INFORMATION et se rend par une phrase, pas par `—` : un tiret se lirait
 * comme une donnée manquante.
 *
 * Mesuré au 2026-09-14 comme au 2026-10-04 : elle vaut 0 € et 0 %, toutes les
 * lignes étant classées. C'est un ZÉRO MESURÉ, il s'affiche, et c'est ce qui
 * fera remarquer le jour où il cessera de l'être. La masquer sur `if (!pct)`
 * la ferait disparaître exactement ce jour-là.
 */
export function unknownSectorView(block) {
  const pct = isMissing(block?.pct) ? null : block.pct;
  const lines = isMissing(block?.lines) ? null : block.lines;
  const tickers = Array.isArray(block?.tickers) ? [...block.tickers] : [];
  return {
    served: !isMissing(block),
    pct,
    pctDisplay: partDisplay(pct),
    valueEur: isMissing(block?.value_eur) ? null : block.value_eur,
    lines,
    linesDisplay: lines === null ? '—' : formatNumber(lines, 0),
    tickers,
    // `null` MESURÉ et attendu : aucun poids du fonds ne répond à ce poste.
    benchmarkCounterpart: block?.benchmark_counterpart ?? null,
    counterpartLine:
      block?.benchmark_counterpart == null
        ? 'Aucun poids du fonds ne répond à ce poste : « sans secteur connu » n’est pas un secteur du référentiel du fonds.'
        : null,
    namedLine:
      tickers.length > 0
        ? `${tickers.length === 1 ? 'Ligne' : 'Lignes'} concernée${
            tickers.length === 1 ? '' : 's'
          } : ${tickers.join(', ')}.`
        : null,
  };
}

/**
 * LES ÉCARTS SECTORIELS — les ONZE secteurs, dans l'ordre servi.
 *
 * `gaps` porte toujours les onze, y compris les sept que le portefeuille ne
 * détient pas (`portfolio_pct: 0.0`, un zéro MESURÉ : le dénominateur est
 * connu et aucun euro n'y est placé) et celui où le fonds vaut zéro
 * (`financial_services`). L'ordre amont est stable d'un appel à l'autre : on
 * ne le retrie pas, pour qu'un lecteur retrouve la même ligne au même rang.
 *
 * `barPct` est une ÉCHELLE de tracé, rapportée au plus grand écart ABSOLU
 * servi. La barre s'étend de part et d'autre d'un axe central : une seule
 * teinte, la position portant le signe. Deux teintes opposées emprunteraient
 * le vocabulaire du gain et de la perte, et un écart sectoriel n'a pas de
 * verdict.
 */
export function sectorGapsView(payload) {
  const state = unavailabilityView(payload?.unavailable_reason);
  const gaps = Array.isArray(payload?.gaps) ? payload.gaps : [];
  const maxAbs = gaps.reduce(
    (acc, g) => (isMissing(g?.gap_pct) ? acc : Math.max(acc, Math.abs(g.gap_pct))),
    0
  );

  const rows = gaps.map((g) => {
    const gap = isMissing(g?.gap_pct) ? null : g.gap_pct;
    const benchmark = isMissing(g?.benchmark_pct) ? null : g.benchmark_pct;
    return {
      sector: g?.sector ?? null,
      label: sectorLabel(g?.sector ?? null),
      color: sectorColor(g?.sector ?? null),
      benchmarkSectorKey: g?.benchmark_sector_key ?? null,
      benchmarkSectorLabel: benchmarkSectorLabel(g?.benchmark_sector_key),
      // JAMAIS `null` côté portefeuille : un `0.0` y est un zéro MESURÉ.
      portfolioPct: isMissing(g?.portfolio_pct) ? null : g.portfolio_pct,
      portfolioDisplay: partDisplay(g?.portfolio_pct),
      benchmarkPct: benchmark,
      benchmarkDisplay: partDisplay(benchmark),
      gapPct: gap,
      gapDisplay: formatPoints(gap),
      // `gap_pct: null` veut dire qu'UN DES DEUX TERMES MANQUE — ce n'est pas
      // zéro. Le drapeau le dit, pour que l'écran l'écrive au lieu de laisser
      // un tiret muet à côté d'un zéro mesuré.
      gapIncomplete: gap === null,
      missingTerm: gap === null && benchmark === null ? 'benchmark' : null,
      portfolioValueEur: isMissing(g?.portfolio_value_eur)
        ? null
        : g.portfolio_value_eur,
      portfolioLines: isMissing(g?.portfolio_lines) ? null : g.portfolio_lines,
      barPct:
        gap === null || maxAbs <= 0 ? 0 : Math.abs(gap) / maxAbs,
      barSide: gap === null ? null : gap >= 0 ? 'right' : 'left',
    };
  });

  return {
    ...state,
    served: !isMissing(payload),
    symbol: payload?.benchmark_symbol ?? null,
    shapeVersion: payload?.shape_version ?? null,
    source: payload?.source ?? null,
    basis: payload?.basis ?? null,
    portfolioTaxonomy: payload?.portfolio_taxonomy ?? null,
    benchmarkTaxonomy: payload?.benchmark_taxonomy ?? null,
    benchmarkTaxonomyLabel: benchmarkTaxonomyLabel(payload?.benchmark_taxonomy),
    mappingRule: payload?.sector_mapping_rule ?? null,
    valuationDate: payload?.valuation_date ?? null,
    asOf: payload?.as_of ?? null,
    rows,
    // Comptés plutôt qu'annoncés : sept secteurs à zéro côté portefeuille est
    // une mesure du jour, pas une constante.
    portfolioZeroCount: rows.filter((r) => r.portfolioPct === 0).length,
    incompleteGapCount: rows.filter((r) => r.gapIncomplete).length,
    unknown: unknownSectorView(payload?.portfolio_unknown_sector),
    closure: closureView(payload),
    note: payload?.note ?? null,
    caveats: Array.isArray(payload?.caveats) ? [...payload.caveats] : [],
  };
}

/** Part décroissante, puis libellé : deux parts égales ne bougent plus. */
function byPctThenLabel(a, b) {
  const left = a.pct ?? -1;
  const right = b.pct ?? -1;
  if (left === right) return (a.label ?? '').localeCompare(b.label ?? '', 'fr');
  return right - left;
}

/**
 * La provenance des deux nomenclatures, et la RÈGLE qui les rapproche.
 *
 * Les deux taxonomies sont SERVIES, et `sector_mapping_rule` nomme la règle.
 * Elle n'est pas affichée brute (`explicit_table_yahoo_fund_sector_to_...` est
 * un identifiant machine) : la phrase dit ce qu'elle fait, et les `caveats` du
 * back disent sa limite — elle rapproche des LIBELLÉS, pas des CONSTITUANTS.
 */
export function taxonomyNotice(view) {
  const parts = [];
  const portfolio = benchmarkTaxonomyLabel(view?.portfolioTaxonomy);
  const benchmark = benchmarkTaxonomyLabel(view?.benchmarkTaxonomy);
  if (portfolio) parts.push(`Portefeuille classé en ${portfolio}`);
  if (benchmark) parts.push(`fonds en ${benchmark}`);
  if (parts.length === 0) return null;
  return `${parts.join(' · ')} — les deux référentiels sont rapprochés par une table explicite du back.`;
}

/**
 * La phrase du back, TELLE QUELLE — moins les accents graves du Markdown.
 *
 * Même fonction que `plainNote` de `sector.js`, et pour la même raison : les
 * `note` et `caveats` disent exactement ce que ce module dit, et les
 * reformuler ferait diverger deux descriptions d'une seule règle. On retire
 * les accents graves, et RIEN d'autre : ils balisent du code dans un fichier
 * Markdown et n'ont aucun sens sur un écran.
 */
export { plainNote } from './sector.js';
