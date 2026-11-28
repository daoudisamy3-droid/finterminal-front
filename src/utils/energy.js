/**
 * Logique pure de l'énergie EIA — unités, variations, fraîcheur, écart à la
 * moyenne 5 ans, sommes interdites.
 *
 * Même découpage que `macroExtended.js`, `riskMetrics.js` et `quality.js` : les
 * composants de `components/macro/Petroleum*.jsx` et `GasStorage*.jsx` ne sont
 * qu'un rendu au-dessus de ce module, et `npm run check:energy` le vérifie sur
 * les payloads RÉELS relevés en production le 2026-09-17.
 *
 * Contrats back : `finterminal-back/docs/eia-energy.md`.
 *
 * CINQ RÈGLES, TOUTES TIRÉES D'UNE MESURE DU BACK :
 *
 * 1. UN POURCENTAGE SUR BASE NÉGATIVE N'EST PAS SERVI, ET NE SE RECALCULE PAS.
 *    Les importations nettes valent −3 740 kb/j (les États-Unis exportent net).
 *    Passer de −3 759 à −3 740, c'est exporter MOINS ; le quotient sort à
 *    −0,5 %, qui se lit comme une baisse. Le back met `null` avec
 *    `negative_base` et sert la variation ABSOLUE (+19), qui est juste. On
 *    affiche l'absolue et on DIT pourquoi — jamais un pourcentage qui se lit à
 *    l'envers, jamais une reconstitution du quotient refusé.
 *
 * 2. LA SPR NE S'ADDITIONNE JAMAIS AU COMMERCIAL, et les composantes du gaz ne
 *    s'additionnent jamais à leur total. Mesuré au 2026-09-17 :
 *    `south_central_salt` (222) + `south_central_nonsalt` (817) =
 *    `south_central` (1 039) exactement, et les cinq régions de premier niveau
 *    = `lower_48` (3 298) exactement. Ce module ne somme RIEN ; il expose de
 *    quoi vérifier que le back est cohérent (`sumCheck`) et les composants
 *    servent les totaux publiés.
 *
 * 3. L'ÉCART À LA MOYENNE 5 ANS EST CELUI DE L'EIA, ET SA FENÊTRE EST
 *    GLISSANTE. Côté gaz l'EIA publie sa propre colonne « 5-Year Average » en
 *    niveau ET en pourcentage : on la relaie, on ne la recalcule pas. La
 *    fenêtre (`five_year_window`, « 2021-25 ») est affichée parce qu'un écart à
 *    une moyenne dont on ne connaît pas les années est un écart à rien.
 *
 * 4. UNE HEURE DE PUBLICATION NE SE FABRIQUE PAS. Le gaz écrit sa propre date
 *    (jeudi, 10:30 ET, suivante à 7 jours). Le pétrole n'a qu'un `Last-Modified`
 *    HTTP, mesuré à 13:36 GMT soit 09:36 ET — 54 minutes AVANT la publication
 *    annoncée de 10:30 ET, parce que les fichiers sont écrits avant d'être
 *    publiés. On relaie donc l'instant servi TEL QUEL, en UTC, sans jamais le
 *    convertir en « 10:30 ET » que personne n'a mesuré.
 *
 * 5. AUCUN SIGNAL, AUCUN VERDICT, AUCUNE COULEUR DIRECTIONNELLE. Un niveau de
 *    stocks n'est pas un avis sur EOG. Le back sert `no_signal` ; on le rend
 *    verbatim. Le SIGNE est rendu (le « + »), le jugement reste au lecteur —
 *    même règle que `IndicatorTile` et `PositioningSection`.
 */

import { formatNumber } from './format.js';
import { formatDateShort } from './date.js';
import {
  GAS_SOUTH_CENTRAL_COMPONENTS,
  GAS_TOP_LEVEL_REGIONS,
  GAS_TOTAL_REGION,
  PETROLEUM_BLOCK_ORDER,
  energyReasonLabel,
  gasRegionShortLabel,
  petroleumBlockTitle,
  petroleumShortLabel,
} from '../components/macro/energyLabels.js';

const DASH = '—';

function isMissing(value) {
  return value === null || value === undefined || Number.isNaN(value);
}

/* ------------------------------------------------------------------ unités */

/**
 * Formate d'après l'unité SERVIE par le back, jamais d'après la série voisine.
 *
 * C'est la règle que `PayVsPerformanceChart` a payée au prix d'un facteur
 * mille : le formateur se choisit sur l'unité. Une unité inconnue sort en
 * nombre nu plutôt qu'avec un suffixe deviné — un suffixe faux est pire qu'un
 * suffixe absent.
 *
 * ATTENTION AU FACTEUR 1 000 DÉJÀ RÉSOLU CÔTÉ BACK : la fiche EIA de
 * `WCESTUS1` annonce des MILLIERS de barils quand le tableau 4 du même rapport
 * sert des MILLIONS (423,429). Le back porte la conversion dans
 * `PetroleumMetric.v2_scale` et sert « million barrels » ; ne jamais remettre
 * d'échelle ici, ce serait la seconde moitié d'un facteur mille.
 */
export function formatEnergyValue(value, unit, { decimals = null } = {}) {
  if (isMissing(value)) return DASH;
  switch (unit) {
    case 'million barrels':
      return `${formatNumber(value, decimals ?? 2)} M bbl`;
    case 'thousand barrels per day':
      return `${formatNumber(value, decimals ?? 0)} kb/j`;
    case 'billion cubic feet':
      return `${formatNumber(value, decimals ?? 0)} Bcf`;
    case 'percent':
      return `${formatNumber(value, decimals ?? 1)} %`;
    default:
      return formatNumber(value, decimals ?? 2);
  }
}

/** Le suffixe d'unité seul, pour une légende d'axe ou un en-tête de colonne. */
export function energyUnitSuffix(unit) {
  switch (unit) {
    case 'million barrels':
      return 'M bbl';
    case 'thousand barrels per day':
      return 'kb/j';
    case 'billion cubic feet':
      return 'Bcf';
    case 'percent':
      return '%';
    default:
      return '';
  }
}

/**
 * LA VARIATION D'UN POURCENTAGE EST EN POINTS, PAS EN POURCENTAGE.
 *
 * C'est la règle d'`IndicatorTile` appliquée ici, et elle mord sur une série
 * précise : `refinery_utilization` est servie en `percent` (96,8 %) et sa
 * variation hebdomadaire vaut −1,0 **point** (96,8 contre 97,8), tandis que son
 * `change_1w_pct` vaut −1,02 **pour cent** (la variation RELATIVE). Les deux
 * sont des nombres proches d'un, et les suffixer tous deux « % » mettrait deux
 * grandeurs différentes sous un même signe dans la même cellule.
 *
 * Donc : le niveau garde son unité, la variation ABSOLUE d'un niveau en
 * pourcentage passe en « pt ». Toute autre unité est inchangée — une variation
 * de stocks est en M bbl, une variation de stockage en Bcf.
 */
export function changeUnitSuffix(unit) {
  return unit === 'percent' ? 'pt' : energyUnitSuffix(unit);
}

/** Variation signée, dans l'unité de la VARIATION. Le « + » est rendu, pas coloré. */
export function formatSignedEnergy(value, unit, { decimals = null } = {}) {
  if (isMissing(value)) return DASH;
  if (unit === 'percent') {
    // Une variation de points, dite en points.
    const sign = value > 0 ? '+' : '';
    return `${sign}${formatNumber(value, decimals ?? 1)} pt`;
  }
  const body = formatEnergyValue(value, unit, { decimals });
  return value > 0 ? `+${body}` : body;
}

/** Pourcentage signé. `null` sort en tiret — jamais en « 0,0 % ». */
export function formatSignedPercent(value, decimals = 2) {
  if (isMissing(value)) return DASH;
  const sign = value > 0 ? '+' : '';
  return `${sign}${formatNumber(value, decimals)} %`;
}

/* -------------------------------------------------------------- variations */

/**
 * UNE VARIATION, ET LE POURCENTAGE SEULEMENT S'IL EST SERVI.
 *
 * `change_1w_pct: null` + `change_1w_pct_unavailable_reason: "negative_base"`
 * est le cas des importations nettes, et c'est le cœur de la règle : on rend
 * l'ABSOLUE (qui est juste) et la raison, jamais le quotient. `pctText` reste
 * donc `null` — un composant qui l'affiche affiche un tiret, pas un zéro.
 *
 * Le pourcentage n'est PAS reconstruit à partir de `value` et `previous` :
 * le back l'a refusé pour une raison mesurée, et le refaire ici annulerait la
 * décision en la rendant invisible.
 */
export function changeView(entry, { horizon = '1w' } = {}) {
  if (!entry) return null;
  const unit = entry.unit ?? null;
  const absolute = horizon === '1w' ? entry.change_1w ?? null : oneYearAbsolute(entry);
  const pct = horizon === '1w' ? entry.change_1w_pct ?? null : entry.change_1y_pct ?? null;
  const reason =
    horizon === '1w'
      ? entry.change_1w_pct_unavailable_reason ?? null
      : entry.change_1y_pct_unavailable_reason ?? null;

  return {
    horizon,
    unit,
    absolute,
    absoluteText: formatSignedEnergy(absolute, unit),
    pct,
    pctText: isMissing(pct) ? null : formatSignedPercent(pct),
    reason,
    reasonLabel: energyReasonLabel(reason),
    // Le pourcentage est refusé pour une raison SERVIE : c'est ce booléen que
    // les composants lisent pour montrer l'absolue et l'explication, plutôt
    // que de tester la nullité et de conclure « donnée manquante ».
    percentRefused: isMissing(pct) && Boolean(reason),
  };
}

/**
 * LA SEULE ARITHMÉTIQUE DE CE MODULE, et elle est nommée.
 *
 * Le back sert `change_1w` en absolu mais, sur un an, seulement `year_ago` et
 * `change_1y_pct`. Quand le pourcentage sur un an est refusé (`negative_base`,
 * le cas des importations nettes : −3 740 contre −3 797), il ne reste rien à
 * afficher sans cette soustraction. C'est une différence de DEUX NIVEAUX SERVIS
 * DANS LA MÊME UNITÉ, du même payload — pas un rendement, pas un taux, pas une
 * reconstitution du quotient que le back a refusé. `CLAUDE.md` autorise
 * exactement ce type de contrôle (« the only arithmetic is the DuPont
 * product ») ; tout le reste arrive calculé.
 */
export function oneYearAbsolute(entry) {
  if (!entry) return null;
  if (isMissing(entry.value) || isMissing(entry.year_ago)) return null;
  return entry.value - entry.year_ago;
}

/* --------------------------------------------------------------- fraîcheur */

/**
 * FRAÎCHEUR DU PÉTROLE — UN EN-TÊTE HTTP, RELAYÉ TEL QUEL.
 *
 * Le WPSR n'écrit pas sa date. Son `Last-Modified` vaut 13:36 GMT sur les trois
 * tableaux, ce qui confirme le JOUR (mercredi) mais PAS l'heure : 13:36 GMT =
 * 09:36 ET, soit 54 minutes AVANT la publication annoncée de 10:30 ET. Les
 * fichiers sont écrits avant d'être publiés.
 *
 * Donc : on rend l'instant SERVI, en UTC, étiqueté comme l'en-tête du fichier,
 * et le calendrier annoncé (`release`) SÉPARÉMENT, étiqueté comme annoncé. Les
 * deux ne sont pas la même information et ne doivent pas se fondre en une
 * phrase. Aucune conversion de fuseau : `toLocaleString` livrerait l'heure du
 * navigateur du lecteur, c'est-à-dire une heure que personne n'a mesurée.
 */
export function petroleumFreshness(data) {
  if (!data) return null;
  const published = data.published_at ?? null;
  return {
    periodEnd: data.period_end ?? null,
    periodEndText: data.period_end ? formatDateShort(data.period_end) : null,
    previousPeriodEnd: data.previous_period_end ?? null,
    yearAgoPeriodEnd: data.year_ago_period_end ?? null,
    // L'instant brut, jamais reformaté en heure locale.
    publishedAt: published,
    publishedAtText: published ? utcStampText(published) : null,
    ageDays: data.data_age_days ?? null,
    ageText: ageText(data.data_age_days),
    // Le calendrier ANNONCÉ, distinct de l'en-tête ci-dessus.
    releaseWeekday: weekdayLabel(data.release?.weekday),
    releaseTimeEt: data.release?.time_et ?? null,
    releaseSource: data.release?.source ?? null,
    tablesRead: data.tables_read ?? [],
    tablesAligned: data.tables_aligned !== false,
    publishedByTable: data.published_at_by_table ?? null,
  };
}

/**
 * FRAÎCHEUR DU GAZ — LA SOURCE LA PLUS SOLIDE DU CHANTIER.
 *
 * Le fichier écrit littéralement sa date de publication, son heure ET la
 * suivante : « Released: September 17, 2026 at 10:30 a.m. (eastern time) » et
 * « Next Release: September 24, 2026 ». Trois faits, aucun déduit — ni un
 * en-tête HTTP, ni une règle de calendrier reconstituée comme celle du short
 * interest FINRA. C'est pour ça que le gaz porte sa date de publication ET la
 * suivante là où le pétrole ne peut pas.
 */
export function gasFreshness(data) {
  if (!data) return null;
  return {
    periodEnd: data.period_end ?? null,
    periodEndText: data.period_end ? formatDateShort(data.period_end) : null,
    releasedDate: data.released_date ?? null,
    releasedDateText: data.released_date ? formatDateShort(data.released_date) : null,
    // L'heure est celle que le FICHIER écrit (« 10:30 a.m. » ET), pas une
    // conversion : on la rend telle quelle, avec son fuseau nommé.
    releasedTimeEt: data.released_time_et ?? null,
    nextReleaseDate: data.next_release_date ?? null,
    nextReleaseDateText: data.next_release_date ? formatDateShort(data.next_release_date) : null,
    releaseWeekday: weekdayLabel(data.release?.weekday),
    releaseTimeEt: data.release?.time_et ?? null,
    releaseSource: data.release?.source ?? null,
    publishedAt: data.published_at ?? null,
    publishedAtText: data.published_at ? utcStampText(data.published_at) : null,
    ageDays: data.data_age_days ?? null,
    ageText: ageText(data.data_age_days),
    fiveYearWindow: data.five_year_window ?? null,
  };
}

/**
 * L'instant servi, en UTC, SANS conversion de fuseau.
 *
 * `Date#toLocaleString` rendrait l'heure du navigateur du lecteur ; les
 * méthodes `getUTC*` lisent l'instant tel qu'il a été servi. On coupe la chaîne
 * ISO plutôt que de la reformater quand elle est déjà au bon format, pour que
 * ce qui s'affiche soit ce que le back a écrit.
 */
export function utcStampText(iso) {
  if (!iso || typeof iso !== 'string') return null;
  const match = iso.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
  if (!match) return iso;
  const [, y, m, d, hh, mm] = match;
  return `${d}/${m}/${y} à ${hh}:${mm} UTC`;
}

/**
 * L'ÂGE DE LA DONNÉE EST VISIBLE, TOUJOURS.
 *
 * Les deux rapports portent sur la semaine close le VENDREDI : la donnée a 5 à
 * 6 jours à sa parution et jusqu'à 12 ou 13 juste avant la suivante. Masquer
 * l'âge ferait lire un stock de la semaine passée comme celui du jour — même
 * règle que le short interest FINRA (11 à 25 jours) et que le COT.
 *
 * `data_age_days` vient du back et n'est JAMAIS recalculé ici : les deux ne
 * peuvent donc pas diverger d'un fuseau.
 */
export function ageText(ageDays) {
  if (isMissing(ageDays)) return null;
  if (ageDays === 0) return 'publié aujourd’hui';
  if (ageDays === 1) return 'donnée vieille d’1 jour';
  return `donnée vieille de ${formatNumber(ageDays, 0)} jours`;
}

function weekdayLabel(weekday) {
  const DAYS = {
    monday: 'lundi',
    tuesday: 'mardi',
    wednesday: 'mercredi',
    thursday: 'jeudi',
    friday: 'vendredi',
    saturday: 'samedi',
    sunday: 'dimanche',
  };
  return weekday ? DAYS[weekday] ?? null : null;
}

/* ------------------------------------------------------- sommes interdites */

/**
 * LE CONTRÔLE DES SOMMES INTERDITES — un contrôle, pas une addition d'écran.
 *
 * Mesuré au 2026-09-17, les deux identités tiennent EXACTEMENT :
 *   salines (222) + hors-salines (817) = Centre-Sud (1 039)
 *   Est + Midwest + Rocheuses + Pacifique + Centre-Sud (3 298) = 48 États
 *
 * Donc trois des huit lignes servies sont des totaux de trois autres, et une
 * grille de huit tuiles sommée donnerait 6 635 Bcf, soit le double du stock
 * réel. La fonction sert à VÉRIFIER que le back reste cohérent (c'est
 * `check:energy` qui l'appelle) et à justifier la note affichée ; l'écran, lui,
 * sert le total que l'EIA publie et n'additionne jamais rien.
 *
 * Tolérance de 0,5 Bcf : l'EIA publie des entiers, et une identité exacte sur
 * des arrondis n'est pas garantie éternellement.
 */
export function sumCheck(regions, { tolerance = 0.5 } = {}) {
  const byKey = new Map((regions ?? []).map((region) => [region.key, region]));
  const level = (key) => {
    const region = byKey.get(key);
    return region && !isMissing(region.stocks) ? region.stocks : null;
  };

  const componentsSum = GAS_SOUTH_CENTRAL_COMPONENTS.reduce((acc, key) => {
    const v = level(key);
    return acc === null || v === null ? null : acc + v;
  }, 0);
  const southCentral = level('south_central');

  const topSum = GAS_TOP_LEVEL_REGIONS.reduce((acc, key) => {
    const v = level(key);
    return acc === null || v === null ? null : acc + v;
  }, 0);
  const total = level(GAS_TOTAL_REGION);

  const close = (a, b) => (a === null || b === null ? null : Math.abs(a - b) <= tolerance);

  return {
    southCentralComponentsSum: componentsSum,
    southCentral,
    // `true` signifie « les composantes REFONT le total », donc qu'il est
    // interdit de les additionner AVEC lui.
    southCentralIsTheirTotal: close(componentsSum, southCentral),
    topLevelSum: topSum,
    lower48: total,
    lower48IsTheirTotal: close(topSum, total),
  };
}

/**
 * Les lignes que l'écran met dans une GRILLE, et celles qu'il met à part.
 *
 * Les cinq régions de premier niveau sont additives entre elles ; le Centre-Sud
 * porte ses deux composantes en retrait, sous lui, pour que la hiérarchie soit
 * lisible à l'œil et pas seulement dans une note. Le total ferme la section,
 * servi par l'EIA et jamais recalculé.
 */
export function gasRegionGroups(regions) {
  const byKey = new Map((regions ?? []).map((region) => [region.key, region]));
  const view = (key) => {
    const region = byKey.get(key);
    return region ? gasRegionView(region) : null;
  };
  return {
    topLevel: GAS_TOP_LEVEL_REGIONS.map(view).filter(Boolean),
    southCentralComponents: GAS_SOUTH_CENTRAL_COMPONENTS.map(view).filter(Boolean),
    total: view(GAS_TOTAL_REGION),
    // Toute région servie que la page ne range nulle part : elle serait
    // silencieusement perdue, et `check:energy` vérifie que la liste est vide.
    unplaced: (regions ?? [])
      .map((region) => region.key)
      .filter(
        (key) =>
          !GAS_TOP_LEVEL_REGIONS.includes(key) &&
          !GAS_SOUTH_CENTRAL_COMPONENTS.includes(key) &&
          key !== GAS_TOTAL_REGION
      ),
  };
}

/* ---------------------------------------------------------------- vues gaz */

/**
 * Une région de stockage de gaz.
 *
 * L'ÉCART À LA MOYENNE 5 ANS EST SERVI EN NIVEAU ET EN POURCENTAGE, et les deux
 * sont rendus : c'est la lecture utile du rapport, et c'est l'EIA qui les
 * publie — on ne recalcule ni la moyenne, ni l'écart, ni sa fenêtre.
 *
 * `net_change_1w` et `implied_flow_1w` sont servis tous deux et valent la même
 * chose sur les huit lignes du 2026-09-17 ; on rend la variation nette, et le
 * flux implicite en second, sans les confondre.
 */
export function gasRegionView(region) {
  if (!region) return null;
  const unit = region.unit ?? 'billion cubic feet';
  return {
    key: region.key,
    label: gasRegionShortLabel(region.key) ?? region.label ?? null,
    fullLabel: region.label ?? null,
    eiaLabel: region.eia_label ?? null,
    status: region.status ?? 'ok',
    unit,
    unitSuffix: energyUnitSuffix(unit),
    stocks: region.stocks ?? null,
    stocksText: formatEnergyValue(region.stocks, unit),
    previous: region.previous ?? null,
    netChange1w: region.net_change_1w ?? null,
    netChange1wText: formatSignedEnergy(region.net_change_1w, unit),
    impliedFlow1w: region.implied_flow_1w ?? null,
    impliedFlow1wText: formatSignedEnergy(region.implied_flow_1w, unit),
    yearAgo: region.year_ago ?? null,
    yearAgoText: formatEnergyValue(region.year_ago, unit),
    change1yPct: region.change_1y_pct ?? null,
    change1yPctText: isMissing(region.change_1y_pct) ? null : formatSignedPercent(region.change_1y_pct, 1),
    fiveYearAverage: region.five_year_average ?? null,
    fiveYearAverageText: formatEnergyValue(region.five_year_average, unit),
    // L'écart, EN NIVEAU ET EN POURCENTAGE — les deux lectures, servies.
    deviation: region.deviation_vs_five_year ?? null,
    deviationText: formatSignedEnergy(region.deviation_vs_five_year, unit),
    deviationPct: region.deviation_vs_five_year_pct ?? null,
    deviationPctText: isMissing(region.deviation_vs_five_year_pct)
      ? null
      : formatSignedPercent(region.deviation_vs_five_year_pct, 1),
    unavailableReason: region.unavailable_reason ?? null,
    unavailableReasonLabel: energyReasonLabel(region.unavailable_reason),
  };
}

export function gasStorageView(response) {
  const data = response?.data ?? null;
  if (!data) return { state: 'empty' };
  const regions = data.regions ?? [];
  if (!regions.length) return { state: 'empty' };

  const groups = gasRegionGroups(regions);
  return {
    state: 'ok',
    source: response.source ?? null,
    report: data.report ?? null,
    freshness: gasFreshness(data),
    fiveYearWindow: data.five_year_window ?? null,
    groups,
    sums: sumCheck(regions),
    portfolioLinks: portfolioLinks(data.portfolio_links),
    noSignal: data.no_signal ?? null,
    servedCount: regions.length,
  };
}

/* ------------------------------------------------------------ vues pétrole */

/** Une série du rapport pétrole, dans son unité et avec ses deux variations. */
export function petroleumSeriesView(entry, key) {
  if (!entry) return null;
  const unit = entry.unit ?? null;
  return {
    key: key ?? entry.key ?? null,
    label: petroleumShortLabel(key ?? entry.key) ?? entry.label ?? null,
    fullLabel: entry.label ?? null,
    unit,
    unitSuffix: energyUnitSuffix(unit),
    status: entry.status ?? 'ok',
    value: entry.value ?? null,
    valueText: formatEnergyValue(entry.value, unit),
    previous: entry.previous ?? null,
    previousText: formatEnergyValue(entry.previous, unit),
    yearAgo: entry.year_ago ?? null,
    yearAgoText: formatEnergyValue(entry.year_ago, unit),
    week: changeView(entry, { horizon: '1w' }),
    year: changeView(entry, { horizon: '1y' }),
    // Provenance dans le rapport : c'est l'équivalent du `series_id` FRED des
    // tuiles étendues — il DÉSIGNE la ligne plutôt que de s'y substituer.
    wpsrTable: entry.wpsr_table ?? null,
    wpsrRow: entry.wpsr_row ?? null,
    unavailableReason: entry.unavailable_reason ?? null,
    unavailableReasonLabel: energyReasonLabel(entry.unavailable_reason),
  };
}

/**
 * Une série du bloc saisonnier. CE N'EST PAS LA FORME D'UNE SÉRIE DU RAPPORT :
 * ni `value` ni variations, mais `five_year_average`, `deviation` et
 * `deviation_pct`. La passer dans `petroleumSeriesView` rendait sept tirets en
 * production une fois la clé posée (F29). Rien n'est recalculé ici.
 */
export function seasonalEntryView(entry, key) {
  if (!entry) return null;
  const unit = entry.unit ?? null;
  return {
    key: key ?? entry.key ?? null,
    label: petroleumShortLabel(key ?? entry.key),
    unit,
    status: entry.status ?? 'ok',
    deviation: entry.deviation ?? null,
    deviationText: formatSignedEnergy(entry.deviation ?? null, unit),
    deviationPctText: formatSignedPercent(entry.deviation_pct ?? null),
    averageText: formatEnergyValue(entry.five_year_average ?? null, unit),
    window: entry.five_year_window ?? null,
    yearsUsed: entry.years_used ?? null,
    unavailableReasonLabel: energyReasonLabel(entry.unavailable_reason),
  };
}

/**
 * LE BLOC SAISONNIER — « EN ATTENTE D'UNE CLÉ », PAS UNE PANNE.
 *
 * `status: "unavailable"` + `unavailable_reason: "eia_key_missing"` est une
 * CONFIGURATION ABSENTE. Le back nomme la variable (`EIA_API_KEY`) et l'URL
 * d'inscription gratuite dans son `detail` ; on rend ce `detail` VERBATIM,
 * comme `pricing.note` et `fx.approximation` du portefeuille, parce que le
 * réécrire créerait deux descriptions divergentes d'un même manque.
 *
 * La clé posée, `series` est un dictionnaire indexé par série : `entries` est
 * calculé depuis le payload et non depuis une liste de clés écrite ici.
 */
export function seasonalView(block) {
  if (!block) return null;
  const series = block.series ?? {};
  const entries = Object.entries(series).map(([key, entry]) => seasonalEntryView(entry, key));
  return {
    status: block.status ?? 'ok',
    // La règle de calcul, servie par le back et rendue telle quelle.
    method: block.method ?? null,
    pending: block.status === 'unavailable' && block.unavailable_reason === 'eia_key_missing',
    unavailableReason: block.unavailable_reason ?? null,
    unavailableReasonLabel: energyReasonLabel(block.unavailable_reason),
    // Rendu verbatim : il porte le nom de la variable et l'URL d'inscription.
    detail: block.detail ?? null,
    routeNamesVerified: block.route_names_verified ?? null,
    entries,
    hasSeries: entries.length > 0,
  };
}

export function petroleumView(response) {
  const data = response?.data ?? null;
  if (!data) return { state: 'empty' };
  const blocks = data.blocks ?? {};

  const renderBlock = (id) => {
    const block = blocks[id];
    if (!block) return null;
    const served = block.series ?? {};
    const ordered = (PETROLEUM_BLOCK_ORDER[id] ?? [])
      .filter((key) => key in served)
      .map((key) => petroleumSeriesView(served[key], key));
    // Une série servie que l'ordre local ne connaît pas est rendue À LA SUITE,
    // jamais perdue : le back peut en ajouter une sans que la page l'avale.
    const extra = Object.keys(served)
      .filter((key) => !(PETROLEUM_BLOCK_ORDER[id] ?? []).includes(key))
      .map((key) => petroleumSeriesView(served[key], key));
    return {
      id,
      title: petroleumBlockTitle(id),
      status: block.status ?? 'ok',
      label: block.label ?? null,
      series: [...ordered, ...extra],
      extraKeys: extra.map((entry) => entry.key),
    };
  };

  const rendered = ['stocks', 'supply', 'refining'].map(renderBlock).filter(Boolean);
  if (!rendered.length && !blocks.seasonal) return { state: 'empty' };

  return {
    state: 'ok',
    source: response.source ?? null,
    report: data.report ?? null,
    freshness: petroleumFreshness(data),
    blocks: rendered,
    seasonal: seasonalView(blocks.seasonal),
    portfolioLinks: portfolioLinks(data.portfolio_links),
    noSignal: data.no_signal ?? null,
    // Les séries dont le pourcentage est refusé sur base négative : la section
    // les nomme une fois, plutôt que de répéter l'explication par ligne.
    negativeBaseKeys: rendered
      .flatMap((block) => block.series)
      .filter((entry) => entry.week?.reason === 'negative_base' || entry.year?.reason === 'negative_base')
      .map((entry) => entry.key),
  };
}

/* ------------------------------------------------------ lien portefeuille */

/**
 * LE RATTACHEMENT AU PORTEFEUILLE EST FACTUEL, ET RIEN DE PLUS.
 *
 * `portfolio_links` expose le lien DÉJÀ DÉCLARÉ dans
 * `PORTFOLIO_COMMODITY_MAPPING` côté back, exactement comme le COT expose
 * `yahoo_symbol`. Aucune seconde table à tenir à jour ici.
 *
 * AUCUN MOT DE SIGNAL, AUCUNE COULEUR DE JUGEMENT : un niveau de stocks n'est
 * pas un avis sur EOG. Transformer un écart à la normale saisonnière en verdict
 * sur un titre demanderait d'abord un seuil transversal calibré, comme la
 * breadth 13F l'a fait avec sa médiane trimestrielle — chantier séparé, et rien
 * n'oblige à le faire. Même règle que le positionnement CFTC.
 */
export function portfolioLinks(links) {
  return (links ?? []).map((link) => ({
    ticker: link.portfolio_ticker ?? null,
    commodities: (link.commodities ?? []).map((commodity) => ({
      symbol: commodity.yahoo_symbol ?? null,
      label: commodity.label ?? null,
    })),
    text: (link.commodities ?? [])
      .map((commodity) => `${commodity.label ?? commodity.yahoo_symbol} (${commodity.yahoo_symbol})`)
      .join(' · '),
  }));
}
