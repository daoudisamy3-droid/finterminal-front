/**
 * Vérification des DEUX vues sectorielles — et surtout de ce qui les sépare.
 *
 * Le dépôt n'a pas de lanceur de tests (cf. `CLAUDE.md`) et aucune dépendance de
 * rendu React n'est installée. La logique vit donc dans `src/utils/sector.js`,
 * en fonctions PURES, comme `watchlist.js`, `watchlistChart.js`, `cashCard.js`
 * et `fees.js`. Les deux composants ne sont qu'un rendu au-dessus.
 *
 * Les entrées sont les DEUX payloads RÉELS, relevés en production le
 * 2026-09-14 sur le back à `ec16441` (PR #97), en LECTURE SEULE :
 *
 *   scripts/fixtures/summary_v11_2026_09_14.json    forme v11, bloc `totals.sector_exposure`
 *   scripts/fixtures/watchlist_v2_2026_09_14.json   forme v2, champ `sector` par ligne
 *
 * Ce qu'ils EXERCENT, et chacun vient d'une mesure :
 *
 *   portefeuille   4 secteurs sur 11, 6 lignes, part non classée à 0,00 € — un
 *                  ZÉRO MESURÉ, servi, et qui doit s'afficher
 *   watchlist      8 titres, 7 classés, `6525.T` sans secteur — une part non
 *                  classée à 12,5 %, pleine là où on l'oublierait
 *
 * La part non classée est donc VIDE là où on la regarderait en premier et
 * PLEINE là où on l'oublierait : les deux cas sont couverts, chacun sur son
 * payload.
 *
 *     node scripts/check-sector.mjs
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import {
  SECTOR_COLORS,
  UNCLASSIFIED_KEY,
  UNCLASSIFIED_STYLE,
  isPaletteSector,
  plainNote,
  provenanceNotice,
  sectorColor,
  sectorCompositionView,
  sectorExposureView,
  unclassifiedNotice,
  unpricedNotice,
} from '../src/utils/sector.js';
import { WATCHLIST_COLUMNS, watchlistView } from '../src/utils/watchlist.js';
import {
  SECTOR_LABELS,
  UNCLASSIFIED_LABEL,
  sectorLabel,
  sectorSourceLabel,
  taxonomyLabel,
} from '../src/components/portfolio/labels.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const SUMMARY = JSON.parse(
  readFileSync(join(HERE, 'fixtures', 'summary_v11_2026_09_14.json'), 'utf-8')
);
const WATCHLIST = JSON.parse(
  readFileSync(join(HERE, 'fixtures', 'watchlist_v2_2026_09_14.json'), 'utf-8')
);

let failures = 0;
let checks = 0;

function check(label, actual, expected) {
  checks += 1;
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) failures += 1;
  console.log(
    `${ok ? '  ok  ' : ' FAIL '} ${label}${
      ok
        ? ''
        : `\n         attendu ${JSON.stringify(expected)}\n         obtenu  ${JSON.stringify(actual)}`
    }`
  );
}

/** Une somme de parts ne tombe jamais sur 1 au bit près. */
function checkClose(label, actual, expected, epsilon = 1e-12) {
  checks += 1;
  const ok = typeof actual === 'number' && Math.abs(actual - expected) < epsilon;
  if (!ok) failures += 1;
  console.log(
    `${ok ? '  ok  ' : ' FAIL '} ${label}${
      ok ? '' : `\n         attendu ${expected} ± ${epsilon}\n         obtenu  ${actual}`
    }`
  );
}

// =============================================================================
// 1. LES DEUX FIXTURES SONT BIEN CELLES QU'ON CROIT
// =============================================================================

console.log('\nLes deux payloads réels du 2026-09-14');

check('forme du portefeuille', SUMMARY.shape_version, 'v11');
check('forme de la watchlist', WATCHLIST.shape_version, 'v2');
check(
  'le bloc d’exposition est servi dans `totals`',
  typeof SUMMARY.totals.sector_exposure,
  'object'
);
check(
  'il est SERVI À CÔTÉ de la devise et de la concentration, pas à leur place',
  [
    typeof SUMMARY.totals.currency_exposure,
    typeof SUMMARY.totals.concentration,
    typeof SUMMARY.totals.sector_exposure,
  ],
  ['object', 'object', 'object']
);
check(
  'les trois axes partagent la MÊME base — le seul invariant qui les relie',
  [
    SUMMARY.totals.currency_exposure.basis,
    SUMMARY.totals.concentration.basis,
    SUMMARY.totals.sector_exposure.basis,
  ],
  ['current_value_eur', 'current_value_eur', 'current_value_eur']
);
check(
  'la watchlist ne sert AUCUN agrégat, juste la classification',
  Object.keys(WATCHLIST.sector_classification).sort(),
  ['note', 'snapshot_date', 'source', 'taxonomy']
);
check(
  'le bloc de la watchlist ne porte aucun compte',
  Object.keys(WATCHLIST.sector_classification).some((k) =>
    ['by_sector', 'count', 'counts', 'unknown', 'pct'].includes(k)
  ),
  false
);

// =============================================================================
// 2. PORTEFEUILLE — UNE EXPOSITION, PONDÉRÉE PAR LA VALEUR
// =============================================================================

console.log('\nPortefeuille — l’EXPOSITION, base current_value_eur');

const expo = sectorExposureView(SUMMARY.totals);

check('la vue est disponible', expo.available, true);
check('base nommée', expo.basis, 'current_value_eur');
check('taxonomie servie', expo.taxonomy, 'gics_sector_level_1');
check('dénominateur servi', expo.totalEur, 295.158753185054);
check('aucune ligne hors dénominateur', expo.unpricedLines, 0);
check('donc aucune phrase de ligne non valorisée', unpricedNotice(expo.unpricedLines), null);
check('4 secteurs sur 11 sont présents', expo.sectors.length, 4);
check('et la part non classée ferme la liste', expo.slices.length, 5);

check(
  'les quatre secteurs, par part DÉCROISSANTE',
  expo.sectors.map((s) => s.key),
  ['Information Technology', 'Health Care', 'Energy', 'Materials']
);
check(
  'leurs libellés sont en français',
  expo.sectors.map((s) => s.label),
  ['Technologies de l’information', 'Santé', 'Énergie', 'Matériaux']
);
check(
  'le MONTANT est lisible sur chacun',
  expo.sectors.map((s) => s.valueDisplay),
  ['129,56 €', '70,72 €', '48,18 €', '46,71 €']
);
check(
  'le POURCENTAGE aussi, et sans signe — ce n’est pas une variation',
  expo.sectors.map((s) => s.pctDisplay),
  ['43,89 %', '23,96 %', '16,32 %', '15,82 %']
);
check(
  'le compte de lignes est porté : 3 lignes dans un seul secteur',
  expo.sectors.map((s) => s.lines),
  [3, 1, 1, 1]
);

// Les parts sont SERVIES, pas recalculées : celle du plus gros secteur doit être
// exactement celle du payload, au bit près. La redériver depuis les montants
// donnerait un nombre voisin et deux vérités.
check(
  'la part n’est pas recalculée — c’est celle du back, au bit près',
  expo.sectors[0].pct,
  SUMMARY.totals.sector_exposure.by_sector['Information Technology'].pct
);

// =============================================================================
// 3. LE ZÉRO MESURÉ — LA PART NON CLASSÉE À 0 %, SERVIE ET AFFICHÉE
// =============================================================================

console.log('\nPortefeuille — la part non classée vaut 0,00 %, et elle s’AFFICHE');

const rien = expo.unclassified;

check('le back la SERT', SUMMARY.totals.sector_exposure.unknown.pct, 0);
check('elle existe comme tranche', rien !== null && rien !== undefined, true);
check('sa part brute est bien 0', rien.pct, 0);
check('elle n’est PAS null — « on a regardé » ≠ « on n’a pas regardé »', rien.pct === null, false);
check('elle s’affiche 0,00 %', rien.pctDisplay, '0,00 %');
check('et son montant 0,00 €', rien.valueDisplay, '0,00 €');
check('elle ne s’affiche PAS en tiret', rien.pctDisplay === '—', false);
check('elle porte 0 ligne', rien.lines, 0);
check('elle est marquée comme non classée', rien.isUnclassified, true);
check('elle est la DERNIÈRE tranche, quelle que soit sa taille', expo.slices.at(-1).key, UNCLASSIFIED_KEY);
check(
  'aucun ticker à nommer, donc aucune phrase',
  unclassifiedNotice(rien, { unit: 'ligne' }),
  null
);
// Le contrôle qui aurait échoué si on l'avait masquée sur `if (!pct)` : la
// tranche disparaîtrait, et avec elle l'information le jour où elle cesse
// d'être nulle.
check(
  'une tranche à 0 reste dans la liste dessinée',
  expo.slices.filter((s) => s.pct === 0).length,
  1
);

// =============================================================================
// 4. LES PARTS SOMMENT À 1, PART NON CLASSÉE COMPRISE
// =============================================================================

console.log('\nLes parts somment à 1 — et l’inconnu est DEDANS');

checkClose('somme des parts servies = 1', expo.pctSum, 1);

// Sur le payload réel l'inconnu vaut 0, donc la somme tiendrait même en
// l'excluant : le contrôle serait vide de sens. On DÉRIVE donc du payload réel
// un cas où il pèse, en déplaçant une ligne valorisée vers l'inconnu — c'est le
// motif déjà utilisé par `check-watchlist.mjs` pour la troncature.
const bloc = SUMMARY.totals.sector_exposure;
const energie = bloc.by_sector.Energy;
const avecInconnu = sectorExposureView({
  sector_exposure: {
    ...bloc,
    by_sector: Object.fromEntries(
      Object.entries(bloc.by_sector).filter(([name]) => name !== 'Energy')
    ),
    unknown: {
      value_eur: energie.value_eur,
      pct: energie.pct,
      lines: 1,
      tickers: ['EOG'],
    },
  },
});

check('trois secteurs restent', avecInconnu.sectors.length, 3);
check('l’inconnu pèse maintenant 16,32 %', avecInconnu.unclassified.pctDisplay, '16,32 %');
checkClose('et la somme vaut TOUJOURS 1, inconnu compris', avecInconnu.pctSum, 1);
checkClose(
  'sans lui, les parts ne feraient que 83,68 % — la preuve qu’il n’est pas retiré',
  avecInconnu.sectors.reduce((sum, s) => sum + s.pct, 0),
  1 - energie.pct
);
check(
  'aucune part de secteur n’a bougé : l’inconnu n’est pas réparti au prorata',
  avecInconnu.sectors.map((s) => s.pct),
  ['Information Technology', 'Health Care', 'Materials']
    .map((name) => bloc.by_sector[name].pct)
    .sort((a, b) => b - a)
);
check(
  'et il est toujours en dernier, à 16,32 %',
  avecInconnu.slices.at(-1).key,
  UNCLASSIFIED_KEY
);
check(
  'les lignes sans secteur sont NOMMÉES — une part anonyme ne se corrige pas',
  unclassifiedNotice(avecInconnu.unclassified, { unit: 'ligne' }),
  '1 ligne sans secteur : EOG.'
);

// =============================================================================
// 5. WATCHLIST — UNE COMPOSITION, QUI COMPTE DES TITRES
// =============================================================================

console.log('\nWatchlist — la COMPOSITION, calculée par le FRONT');

const wl = watchlistView(WATCHLIST);
const compo = sectorCompositionView(wl.rows, wl.sectorClassification);

check('8 titres suivis', wl.count, 8);
check('la vue est disponible', compo.available, true);
check('le total compté est celui des lignes servies', compo.total, 8);
check('4 secteurs représentés', compo.sectors.length, 4);
check('et la part non classée ferme la liste', compo.slices.length, 5);

check(
  'les décomptes, par effectif décroissant',
  compo.sectors.map((s) => [s.label, s.count]),
  [
    ['Technologies de l’information', 3],
    ['Santé', 2],
    ['Industrie', 1],
    ['Matériaux', 1],
  ]
);
check(
  'les parts sont des parts de TITRES',
  compo.sectors.map((s) => s.pctDisplay),
  ['37,50 %', '25,00 %', '12,50 %', '12,50 %']
);
check('somme des décomptes = 8', compo.countSum, 8);
checkClose('somme des parts = 1, non classé compris', compo.pctSum, 1);

// LE contrôle du vocabulaire, et il est mécanique : une composition ne porte
// aucun montant. S'il apparaissait un `valueEur` ici, c'est que quelqu'un aurait
// pondéré des titres par de l'argent que la watchlist ne sert pas.
check(
  'AUCUN montant dans la composition — pas un seul champ en euros',
  compo.slices.some((s) => 'valueEur' in s || 'valueDisplay' in s),
  false
);
check(
  'et le portefeuille, lui, en porte un sur chaque tranche',
  expo.slices.every((s) => 'valueEur' in s && 'valueDisplay' in s),
  true
);

// =============================================================================
// 6. LA PART NON CLASSÉE DE LA WATCHLIST — 12,5 %, ET ELLE PORTE UN NOM
// =============================================================================

console.log('\nWatchlist — 6525.T n’est pas classé : 12,5 %');

const inconnuWl = compo.unclassified;

check('le back sert bien `sector: null` sur cette ligne',
  WATCHLIST.items.find((i) => i.symbol === '6525.T').sector, null);
check(
  'et la ligne est bien DANS l’univers — un titre connu, non classé',
  WATCHLIST.items.find((i) => i.symbol === '6525.T').in_universe,
  true
);
check('un seul titre non classé', inconnuWl.count, 1);
check('soit 12,50 %', inconnuWl.pctDisplay, '12,50 %');
check('il est nommé', inconnuWl.symbols, ['6525.T']);
check('libellé « non classé », jamais un nom de secteur', inconnuWl.label, UNCLASSIFIED_LABEL);
check('et il ferme la liste', compo.slices.at(-1).key, UNCLASSIFIED_KEY);
check(
  'la phrase le nomme',
  unclassifiedNotice(inconnuWl, { unit: 'titre' }),
  '1 titre sans secteur : 6525.T.'
);
// Les 7 autres sont classés : le décompte non classé n'avale pas les lignes
// servies, et les lignes servies n'avalent pas la part non classée.
check(
  '7 titres classés + 1 non classé = 8',
  compo.sectors.reduce((n, s) => n + s.count, 0) + inconnuWl.count,
  8
);

console.log('\nUn décompte à ZÉRO est une tranche, pas une absence');

const toutClasse = sectorCompositionView(
  wl.rows.filter((r) => r.symbol !== '6525.T'),
  wl.sectorClassification
);
check('7 titres', toutClasse.total, 7);
check('la tranche non classée EXISTE encore', toutClasse.unclassified.count, 0);
check('elle vaut 0,00 %', toutClasse.unclassified.pctDisplay, '0,00 %');
check('elle est toujours dessinée', toutClasse.slices.at(-1).key, UNCLASSIFIED_KEY);
check('mais aucune phrase ne nomme personne', unclassifiedNotice(toutClasse.unclassified, { unit: 'titre' }), null);
checkClose('et la somme vaut toujours 1', toutClasse.pctSum, 1);

// =============================================================================
// 7. LE TABLEAU — UN TITRE NON CLASSÉ DIT « NON CLASSÉ »
// =============================================================================

console.log('\nLa colonne Secteur du tableau');

const parSymbole = Object.fromEntries(wl.rows.map((r) => [r.symbol, r]));

check('le champ est lu sur la ligne', parSymbole.MPWR.sector, 'Information Technology');
check(
  'et traduit dans la cellule',
  sectorLabel(parSymbole.MPWR.sector),
  'Technologies de l’information'
);
check('un titre non classé porte `null`', parSymbole['6525.T'].sector, null);
check('la cellule écrit « non classé »', sectorLabel(parSymbole['6525.T'].sector), 'non classé');
check('jamais une case vide', sectorLabel(null) === '', false);
check('jamais un tiret, qui se confondrait avec une donnée indisponible',
  sectorLabel(null) === '—', false);
check(
  'les huit cellules sont toutes remplies',
  wl.rows.map((r) => sectorLabel(r.sector)).filter(Boolean).length,
  8
);
// La colonne est déclarée, et à la place prévue : après l'identité, avant les
// nombres.
check(
  'la colonne Secteur suit l’identité et précède les nombres',
  WATCHLIST_COLUMNS.slice(0, 3).map((c) => c.key),
  ['symbol', 'sector', 'lastClose']
);
check(
  'elle porte son libellé français',
  WATCHLIST_COLUMNS.find((c) => c.key === 'sector').label,
  'Secteur'
);
check(
  'et elle n’est pas triable — `sortRows` compare des nombres',
  WATCHLIST_COLUMNS.find((c) => c.key === 'sector').sortKey,
  undefined
);

// =============================================================================
// 8. « NON CLASSÉ » N'EST PAS UN SECTEUR — IL N'ENTRE JAMAIS DANS LA PALETTE
// =============================================================================

console.log('\n« Non classé » n’entre JAMAIS dans la palette sectorielle');

const palette = Object.values(SECTOR_COLORS);

check('la palette porte les ONZE valeurs de la taxonomie', Object.keys(SECTOR_COLORS).length, 11);
check(
  'et exactement les mêmes clés que la table de libellés',
  Object.keys(SECTOR_COLORS).sort(),
  Object.keys(SECTOR_LABELS).sort()
);
check('la clé non classée n’y est pas', Object.hasOwn(SECTOR_COLORS, UNCLASSIFIED_KEY), false);
check('`non classé` non plus', Object.hasOwn(SECTOR_COLORS, UNCLASSIFIED_LABEL), false);
check('sa teinte n’est aucune des onze', palette.includes(UNCLASSIFIED_STYLE.fill), false);
check('son contour non plus', palette.includes(UNCLASSIFIED_STYLE.stroke), false);
check('elle a un contour DISCONTINU, ce qu’aucun secteur n’a', UNCLASSIFIED_STYLE.strokeDasharray, '3 2');
check('`sectorColor(null)` rend null, pas une couleur de repli', sectorColor(null), null);
check('`isPaletteSector(null)` est faux', isPaletteSector(null), false);
check('et une valeur hors taxonomie n’en devient pas un secteur', isPaletteSector('Crypto'), false);

check(
  'PORTEFEUILLE : chaque secteur prend une teinte de la palette',
  expo.sectors.every((s) => palette.includes(s.color)),
  true
);
check(
  'PORTEFEUILLE : la tranche non classée, aucune',
  palette.includes(expo.unclassified.color),
  false
);
check(
  'WATCHLIST : chaque secteur prend une teinte de la palette',
  compo.sectors.every((s) => palette.includes(s.color)),
  true
);
check(
  'WATCHLIST : la tranche non classée, aucune',
  palette.includes(compo.unclassified.color),
  false
);
// Un secteur garde la MÊME teinte d'un écran à l'autre : la palette est indexée
// sur le nom, pas sur la position dans la liste.
check(
  'la Santé a la même teinte dans les deux vues',
  expo.sectors.find((s) => s.key === 'Health Care').color,
  compo.sectors.find((s) => s.key === 'Health Care').color
);
// AUCUN VERDICT : les deux teintes du gain et de la perte sont hors palette,
// pour qu'aucune tranche n'emprunte leur vocabulaire. Depuis F1-a elles sont
// LUES dans src/theme/tokens.css (#2FC580 / #F0544F) : épinglées en dur, la
// garde serait restée verte sur des teintes que l'écran n'affiche plus.
// Les deux anciennes restent interdites aussi.
const TOKENS_CSS = readFileSync(join(HERE, '../src/theme/tokens.css'), 'utf8');
const tokenHex = (name) => (TOKENS_CSS.match(new RegExp(`${name}:\\s*(#[0-9A-Fa-f]{6})`)) || [])[1];
const GAIN = tokenHex('--ft-positive');
const LOSS = tokenHex('--ft-negative');
check('la teinte du gain se lit dans tokens.css', GAIN, '#2FC580');
check('la teinte de la perte se lit dans tokens.css', LOSS, '#F0544F');
const paletteUp = palette.map((c) => String(c).toUpperCase());
check('ni le vert du gain', paletteUp.includes(GAIN), false);
check('ni le rouge de la perte', paletteUp.includes(LOSS), false);
check('ni l’ancien vert du gain', paletteUp.includes('#00D395'), false);
check('ni l’ancien rouge de la perte', paletteUp.includes('#FF3B5C'), false);

// =============================================================================
// 9. AUCUN VERDICT, AUCUN HHI SECTORIEL
// =============================================================================

console.log('\nAucun verdict, aucun HHI sectoriel');

const clesExpo = Object.keys(expo).concat(Object.keys(expo.slices[0]));
const clesCompo = Object.keys(compo).concat(Object.keys(compo.slices[0]));

check(
  'aucun HHI n’est servi dans le bloc',
  Object.keys(SUMMARY.totals.sector_exposure).some((k) => /hhi/i.test(k)),
  false
);
check(
  'et aucune vue n’en calcule un',
  [...clesExpo, ...clesCompo].some((k) => /hhi|herfindahl/i.test(k)),
  false
);
check(
  'aucune vue ne porte de seuil, d’alerte ni de verdict',
  [...clesExpo, ...clesCompo].some((k) =>
    /verdict|alert|threshold|seuil|risk|danger|warning/i.test(k)
  ),
  false
);
// Le HHI de LIGNES, lui, reste servi et intact : rien de ce chantier ne le
// touche, et les deux ne se comparent pas.
check('le HHI de lignes est toujours là', SUMMARY.totals.concentration.hhi, 0.17548499038797066);
check('sur 6 lignes', SUMMARY.totals.concentration.lines, 6);

// =============================================================================
// 10. LA PROVENANCE — TAXONOMIE, SOURCE, ÂGE DE L'INSTANTANÉ
// =============================================================================

console.log('\nLa provenance, discrètement');

check('le nom de la taxonomie est mis en français', taxonomyLabel('gics_sector_level_1'), 'GICS niveau 1');
check('une taxonomie inconnue ne fuite pas', taxonomyLabel('gics_sector_level_9'), null);
check('ni une absence', taxonomyLabel(null), null);

check(
  'WATCHLIST : les trois éléments servis sont dits',
  provenanceNotice(compo.classification),
  'Classification GICS niveau 1 · source : univers · instantané du 06/09/2026'
);
check('la date de l’instantané est formatée en français', compo.classification.snapshotDate, '06/09/2026');
check('et la brute reste disponible', compo.classification.snapshotDateRaw, '2026-09-06');
check(
  'PORTEFEUILLE : `/summary` ne sert QUE la taxonomie, donc on ne dit que ça',
  provenanceNotice(expo),
  'Classification GICS niveau 1'
);
check(
  'aucun identifiant machine n’atteint l’écran',
  ['gics_sector_level_1', 'universe'].some((k) =>
    provenanceNotice(compo.classification).includes(k)
  ),
  false
);
check('une source inconnue ne fuite pas non plus', sectorSourceLabel('fmp'), null);
check(
  'et la phrase se tait sur elle plutôt que de l’inventer',
  provenanceNotice({ taxonomy: 'gics_sector_level_1', source: 'fmp' }),
  'Classification GICS niveau 1'
);

console.log('\nLes phrases du back, VERBATIM');

check('celle du portefeuille est portée', typeof expo.note, 'string');
check('celle de la watchlist aussi', typeof compo.classification.note, 'string');
check(
  'elle dit EXPOSITION pour le portefeuille',
  plainNote(expo.note).startsWith('EXPOSITION pondérée par la VALEUR'),
  true
);
check(
  'seuls les accents graves du Markdown sautent — pas un mot ne change',
  plainNote(expo.note),
  SUMMARY.totals.sector_exposure.note.replaceAll('`', '')
);
check('aucun accent grave ne reste', plainNote(expo.note).includes('`'), false);
check('une note absente rend null', plainNote(null), null);

// =============================================================================
// 11. NI RETARD NI CASSE — LES INDISPONIBILITÉS SONT NOMMÉES
// =============================================================================

console.log('\nAucune des vues ne lance, et chaque indisponibilité est NOMMÉE');

const sansBloc = sectorExposureView({ currency_exposure: {} });
check('un payload antérieur à v11 ne lance pas', sansBloc.available, false);
check(
  'et dit pourquoi',
  sansBloc.reason,
  'le bloc sectoriel n’est pas servi par cette version du payload.'
);
check('aucune tranche à dessiner', sansBloc.slices, []);

const sansTotaux = sectorExposureView(undefined);
check('`totals` absent ne lance pas non plus', sansTotaux.available, false);

// `total_eur: null` est le SEUL cas où le back met `pct` à null : aucune ligne
// valorisée, donc aucun dénominateur. Ce n'est pas une panne.
const sansDenominateur = sectorExposureView({
  sector_exposure: {
    ...bloc,
    total_eur: null,
    unpriced_lines: 6,
    by_sector: {},
    unknown: { value_eur: 0, pct: null, lines: 0, tickers: [] },
  },
});
check('aucune ligne valorisée : indisponible', sansDenominateur.available, false);
check(
  'et la raison le dit',
  sansDenominateur.reason,
  'aucune ligne n’est valorisée : il n’y a pas de dénominateur à répartir.'
);
check('les lignes hors dénominateur sont comptées', sansDenominateur.unpricedLines, 6);
check(
  'et leur phrase est écrite',
  unpricedNotice(sansDenominateur.unpricedLines),
  '6 lignes ne sont pas valorisées : elles sortent du dénominateur, et les parts ci-dessus ne les couvrent pas.'
);
check(
  'le singulier est traité',
  unpricedNotice(1),
  'Une ligne n’est pas valorisée : elle sort du dénominateur, et les parts ci-dessus ne la couvrent pas.'
);
check('zéro ligne non valorisée : aucune phrase', unpricedNotice(0), null);

const totalNul = sectorExposureView({
  sector_exposure: { ...bloc, total_eur: 0, by_sector: {}, unknown: { value_eur: 0, pct: null, lines: 0, tickers: [] } },
});
check('un total à 0 € est distingué d’un total absent', totalNul.reason,
  'les lignes valorisées totalisent 0 € : rien à répartir.');

const wlVide = sectorCompositionView([], WATCHLIST.sector_classification);
check('une watchlist vide ne lance pas', wlVide.available, false);
check('et dit pourquoi', wlVide.reason, 'aucun titre suivi : il n’y a rien à compter.');
check('la classification reste lisible même vide', wlVide.classification.taxonomy, 'gics_sector_level_1');
const wlAbsente = sectorCompositionView(null, null);
check('des lignes absentes ne lancent pas', wlAbsente.available, false);
check('et ne prétendent à aucune taxonomie', wlAbsente.classification.taxonomy, null);

// Un secteur hors taxonomie tombe dans « non classé » plutôt que de fonder un
// douzième secteur qui ne se filtrerait pas, ne se traduirait pas et ne se
// corrigerait pas. Une chaîne vide non plus n'est jamais un secteur.
console.log('\nUn secteur hors taxonomie ne fonde pas un douzième secteur');

const derive = sectorCompositionView(
  [
    { symbol: 'AAA', sector: 'Energy' },
    { symbol: 'BBB', sector: 'Crypto' },
    { symbol: 'CCC', sector: '' },
    { symbol: 'DDD', sector: null },
  ],
  WATCHLIST.sector_classification
);
check('un seul secteur reconnu', derive.sectors.map((s) => s.key), ['Energy']);
check('les trois autres sont non classés', derive.unclassified.count, 3);
check('et nommés', derive.unclassified.symbols, ['BBB', 'CCC', 'DDD']);
checkClose('la somme vaut toujours 1', derive.pctSum, 1);

// =============================================================================

console.log(
  `\n${failures === 0 ? 'TOUT PASSE' : `${failures} ÉCHEC(S)`} — ${checks} vérifications\n`
);
process.exit(failures === 0 ? 0 : 1);
