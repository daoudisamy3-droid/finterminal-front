import { currencySymbol, formatLargeNumber, formatNumber, formatPercent } from './format.js';
import {
  marketCapStatusLabel,
  selectionCriterionLabel,
  selectionReasonLabel,
} from '../components/peers/labels.js';

/**
 * LA SÉLECTION DES PAIRS — un seul lecteur pour les deux surfaces.
 *
 * Le back sert le même bloc `selection` à deux endroits : au niveau de
 * l'ENVELOPPE de `/peers` (pas dans `data`, qui reste une LISTE), et recopié
 * dans `data.peers.selection` de `/relative-valuation` — back PR #123,
 * `docs/peers-taille.md`. Il est recopié et jamais recalculé côté serveur,
 * précisément pour que deux sélections ne divergent pas. Ce module est la
 * contrepartie côté écran : deux lecteurs finiraient par dire deux choses
 * d'une seule sélection sans qu'aucune vérification ne casse.
 *
 * ## RIEN N'EST RECALCULÉ ICI
 *
 * Les seules opérations sont la comparaison de DEUX ENTIERS SERVIS (`served`
 * contre `candidates_within_band`) et les conversions d'unité des champs
 * servis. Aucun ratio de capitalisation, aucune médiane, aucune prime : tout
 * cela est servi, et le recalculer ferait deux chiffres pour une mesure.
 *
 * ## `null` n'est pas `0`, et le repli en est la preuve
 *
 * Mesuré en production le 2026-09-19 :
 *
 *   AAPL     `candidates_within_band` vaut un VRAI `0`, sur 109 candidats
 *            examinés et une bande réellement calculée.
 *   RIO      `candidates_within_band` vaut `null` : aucune bande n'a été
 *            calculée, faute de capitalisation connue pour l'émetteur.
 *
 * Les deux se ressembleraient à l'écran et ne disent pas la même chose. Écrire
 * « 0 candidat dans la bande » sur RIO serait faux deux fois : la bande n'existe
 * pas, et un zéro se lirait comme une mesure. D'où `??` partout, jamais `||`, et
 * aucun test de véracité (`!n`, `n ? … : '—'`) sur un compteur.
 *
 * ## QUATRE RÉGIMES DE LECTURE, ET ILS NE DISENT PAS LA MÊME CHOSE
 *
 *   `empty_band`       AAPL — 0 pair servi sur 0 dans la bande. Les primes sont
 *                      `null` et la raison est un FAIT DE MARCHÉ : le plus
 *                      proche candidat pèse 5,3 % de la capitalisation de
 *                      l'émetteur. Jamais un tiret nu.
 *   `band_exhausted`   KO — 3 pairs servis sur 3 dans la bande. La liste est
 *                      courte parce que le marché est concentré, PAS parce
 *                      qu'elle est tronquée : `served === candidates_within_band`.
 *   `capped`           EOG — 10 servis sur 28 dans la bande. Là, et là
 *                      seulement, la liste est bien plafonnée.
 *   `historical_order` RIO, AIXA.DE, TSCO.L — le classement par taille n'a pas
 *                      eu lieu. L'écran NOMME la règle appliquée ; laisser
 *                      croire que la liste est classée par taille serait un
 *                      classement inventé.
 *
 * Distinguer `band_exhausted` de `capped` demande deux compteurs servis et rien
 * d'autre. C'est ce qui permet de ne PAS présenter les 3 pairs de KO comme une
 * liste amputée — le reproche exact que ce chantier corrige.
 *
 * ## Aucun verdict, aucune couleur directionnelle
 *
 * Une capitalisation rapportée à une autre est une coordonnée. Le nombre de
 * candidats écartés faute de capitalisation connue (40 sur AAPL, 53 sur EOG)
 * est une information, pas un défaut : un comparable dont on ignore la taille
 * n'est pas un comparable écarté à tort, et le lecteur doit savoir combien la
 * règle a mis de côté.
 */

const isMissing = (value) =>
  value === null || value === undefined || (typeof value === 'number' && Number.isNaN(value));

/** Un effectif servi. `null` → tiret ; un `0` MESURÉ s'écrit « 0 ». */
export function formatCount(value) {
  if (isMissing(value)) return '—';
  return formatNumber(value, 0);
}

/**
 * `market_cap_ratio` et `nearest_candidate_ratio` sont des RAPPORTS de montants
 * (capitalisation du pair / capitalisation de l'émetteur), jamais des
 * pourcentages — le back les sert en fraction.
 *
 * UNE SEULE représentation, en pourcentage de la capitalisation de l'émetteur,
 * partout où ces champs sont lus. Mesuré : 0,0535 sur SNDK face à AAPL devient
 * « 5,3 % », 1,4406 sur PSX face à EOG devient « 144,1 % ». Un pourcentage
 * au-dessus de 100 se lit sans ambiguïté, là où mélanger « 5,3 % » dans une
 * phrase et « 1,44× » dans la colonne voisine ferait deux lectures d'un seul
 * nombre.
 *
 * Non signé : un rapport de tailles n'a pas de sens directionnel.
 */
export function formatCapRatio(ratio) {
  if (isMissing(ratio)) return '—';
  return formatPercent(ratio, { alreadyPercent: false, decimals: 1, withSign: false });
}

/**
 * La capitalisation de l'émetteur est SERVIE EN DOLLARS — le nom du champ le
 * dit (`subject_market_cap_usd`), comme `market_cap_usd` par ligne. Le dollar
 * est donc épinglé par le CHAMP et non déduit d'un profil : y faire passer la
 * devise de cotation mettrait « £ » devant un montant que le back a converti en
 * dollars. Même règle que la devise codée en dur sur les familles que la porte
 * du back épingle déjà.
 *
 * `format.js` est la SEULE table de symboles du dépôt, et c'est elle qu'on
 * appelle — pas l'alias de `analysts.js`, qui tirerait `date-fns` dans un module
 * de logique pure sans rien ajouter.
 */
function formatCapUsd(value) {
  if (isMissing(value)) return '—';
  return formatLargeNumber(value, currencySymbol('USD'));
}

/**
 * Le bloc `selection`, lu une fois pour les deux écrans.
 *
 * `selection` est ABSENT (ou `null`) dans le seul cas où aucun candidat n'a été
 * examiné — industrie ou pays absent du dataset — et c'est le `reason` de
 * l'enveloppe qui couvre déjà ce cas. On rend alors `shown: false` plutôt qu'un
 * bloc de tirets.
 */
export function peersSelectionView(raw) {
  if (!raw) {
    return { shown: false, regime: null, criterion: null, headline: null, lines: [] };
  }

  const criterion = raw.criterion ?? null;
  const rankedBySize = criterion === 'market_cap_proximity_within_band';

  const served = raw.served ?? null;
  const candidates = raw.candidates ?? null;
  const withMarketCap = raw.candidates_with_market_cap ?? null;
  const withoutMarketCap = raw.candidates_without_market_cap ?? null;
  // `null` sur le repli : aucune bande n'a été calculée. JAMAIS ramené à 0.
  const withinBand = raw.candidates_within_band ?? null;
  const bandFactor = raw.band_factor ?? null;
  const subjectMarketCap = raw.subject_market_cap_usd ?? null;
  const subjectStatus = raw.subject_market_cap_status ?? null;
  const nearestSymbol = raw.nearest_candidate_symbol ?? null;
  const nearestRatio = raw.nearest_candidate_ratio ?? null;
  const reasonCode = raw.reason ?? null;

  // Les deux seules comparaisons de ce module, sur des entiers SERVIS. `null`
  // quand la bande n'existe pas : on ne conclut pas sur ce qui n'a pas été
  // calculé.
  const complete = isMissing(withinBand) || isMissing(served) ? null : served === withinBand;
  const capped = isMissing(withinBand) || isMissing(served) ? null : served < withinBand;

  let regime;
  if (!rankedBySize) regime = 'historical_order';
  else if (served === 0) regime = 'empty_band';
  else if (capped) regime = 'capped';
  else regime = 'band_exhausted';

  const servedText = formatCount(served);
  const withinBandText = formatCount(withinBand);
  const bandFactorText = isMissing(bandFactor) ? '—' : formatNumber(bandFactor, 0);
  const nearestRatioText = formatCapRatio(nearestRatio);
  const subjectMarketCapText = formatCapUsd(subjectMarketCap);

  // Le décompte des candidats, identique aux quatre régimes : il dit sur quoi
  // la règle a travaillé, et combien elle a mis de côté.
  const poolLine =
    `${formatCount(candidates)} candidat(s) de même industrie et même pays examiné(s), ` +
    `${formatCount(withMarketCap)} avec une capitalisation connue en montant, ` +
    `${formatCount(withoutMarketCap)} écarté(s) faute de capitalisation connue.`;

  const nearestLine =
    nearestSymbol && !isMissing(nearestRatio)
      ? `Le candidat le plus proche, ${nearestSymbol}, pèse ${nearestRatioText} de la capitalisation de l’émetteur.`
      : null;

  let headline;
  const lines = [];

  if (regime === 'empty_band') {
    // La raison servie par le back dit déjà « entre un dixième et dix fois ».
    // Une phrase maison qui le répéterait ferait deux descriptions d'un seul
    // fait : on ne garde ici que ce qu'elle N'A PAS — la distance chiffrée du
    // plus proche candidat, et la capitalisation à laquelle elle se rapporte.
    headline = 'Aucun pair servi : aucun comparable à un ordre de grandeur';
    lines.push(
      nearestSymbol && !isMissing(nearestRatio)
        ? `Le candidat le plus proche, ${nearestSymbol}, pèse ${nearestRatioText} de la capitalisation de l’émetteur (${subjectMarketCapText}).`
        : `Aucun des candidats ne pèse entre un dixième et ${bandFactorText} fois la capitalisation de l’émetteur (${subjectMarketCapText}).`
    );
    lines.push(poolLine);
  } else if (regime === 'band_exhausted') {
    headline = `${servedText} pair(s) servi(s) — toute la bande, pas une liste tronquée`;
    lines.push(
      `${withinBandText} candidat(s) seulement pèse(nt) entre un dixième et ${bandFactorText} fois la capitalisation de l’émetteur (${subjectMarketCapText}) : la liste est courte parce que la bande est étroite, et tous les candidats de la bande sont servis.`
    );
    if (nearestLine) lines.push(nearestLine);
    lines.push(poolLine);
  } else if (regime === 'capped') {
    headline = `${servedText} pair(s) servi(s) sur ${withinBandText} dans la bande — liste plafonnée`;
    lines.push(
      `${withinBandText} candidat(s) pèse(nt) entre un dixième et ${bandFactorText} fois la capitalisation de l’émetteur (${subjectMarketCapText}) ; les plus proches en taille sont servis d’abord.`
    );
    if (nearestLine) lines.push(nearestLine);
    lines.push(poolLine);
  } else {
    headline = `${servedText} pair(s) servi(s), dans l’ordre historique — PAS par taille`;
    lines.push(poolLine);
  }

  const reason = selectionReasonLabel(reasonCode);
  if (reason) lines.push(reason);

  return {
    shown: true,
    regime,
    criterion,
    criterionText: selectionCriterionLabel(criterion),
    rankedBySize,
    served,
    servedText,
    candidates,
    candidatesText: formatCount(candidates),
    withMarketCap,
    withMarketCapText: formatCount(withMarketCap),
    withoutMarketCap,
    withoutMarketCapText: formatCount(withoutMarketCap),
    withinBand,
    withinBandText,
    bandFactor,
    bandFactorText,
    subjectMarketCap,
    subjectMarketCapText,
    subjectStatus,
    subjectStatusText: marketCapStatusLabel(subjectStatus),
    nearestSymbol,
    nearestRatio,
    nearestRatioText,
    reasonCode,
    reason,
    complete,
    capped,
    // Phrase du back, rendue VERBATIM là où elle est affichée. La réécrire
    // créerait deux descriptions divergentes d'une seule règle.
    notice: raw.notice ?? null,
    headline,
    lines,
  };
}

/**
 * Une ligne de pair, côté taille. Extrait ici pour que la carte Pairs et toute
 * lecture future partagent la même conversion d'unité.
 *
 * `market_cap` (catégorie textuelle de six mots) et `market_cap_usd` (montant)
 * sont DEUX champs : la catégorie couvre des lignes que le montant ne couvrira
 * jamais, et c'est la raison pour laquelle le back la sert encore. Elle ne
 * tranche plus l'ordre, mais elle reste affichable.
 */
export function peerSizeView(item) {
  const marketCapUsd = item?.market_cap_usd ?? null;
  const marketCapRatio = item?.market_cap_ratio ?? null;
  const marketCapStatus = item?.market_cap_status ?? null;
  return {
    marketCapUsd,
    marketCapUsdText: formatCapUsd(marketCapUsd),
    marketCapRatio,
    marketCapRatioText: formatCapRatio(marketCapRatio),
    marketCapStatus,
    marketCapStatusText: marketCapStatusLabel(marketCapStatus),
  };
}
