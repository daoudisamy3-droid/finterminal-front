/**
 * Vérification des frais — la concordance avec le back, et les trois états.
 *
 * Le dépôt n'a pas de lanceur de tests : la vérification s'y fait en ouvrant la
 * page. Une page montre bien qu'une colonne affiche quelque chose ; elle ne
 * montre pas qu'un total tombe au quinzième chiffre sur celui que le back sert,
 * ni qu'un zéro mesuré se distingue d'une absence. C'est exactement là que
 * vivent les erreurs de ce chantier.
 *
 * DEUX CONTRÔLES, ET LE PREMIER EST LE PLUS IMPORTANT.
 *
 * 1. LA CONCORDANCE. La Phase 0 a mesuré que les trois agrégats du front
 *    tombent au dernier chiffre sur ce que le back sert — et que **rien ne le
 *    tenait**. Aucun contrôle ne les comparait, donc la concordance survivait
 *    jusqu'au premier changement de définition côté back, et aurait cassé EN
 *    SILENCE. Ce fichier est la laisse : les trois valeurs sont figées ici, et
 *    un calcul front qui s'en écarte fait échouer la commande.
 *
 * 2. LES TROIS ÉTATS d'un montant de frais. `0` est *falsy* en JavaScript, et
 *    la garde corrigée par cette PR confondait un zéro MESURÉ avec une absence
 *    sur 14 des 26 lignes réelles.
 *
 * Les entrées sont RÉELLES : les 26 transactions du portefeuille, relevées en
 * production le 2026-09-07 par un GET sur l'endpoint des transactions, figées
 * dans `scripts/fixtures/transactions_2026_09_07.json`. Aucune donnée
 * synthétique. Les rejouer ferait bouger les attendus ci-dessous, et c'est
 * voulu — une mesure se date.
 *
 *     node scripts/check-fees.mjs
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import {
  FEE_CHARGED,
  FEE_MEASURED_ZERO,
  FEE_UNKNOWN,
  feeCase,
  feeRatioOfOrder,
  grossBuysEur,
  orderGross,
  totalFeesEur,
} from '../src/utils/fees.js';

const here = dirname(fileURLToPath(import.meta.url));
const rows = JSON.parse(
  readFileSync(join(here, 'fixtures', 'transactions_2026_09_07.json'), 'utf8')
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

// --- 0. La fixture elle-même -------------------------------------------------
//
// Un contrôle sur 25 lignes passerait sans qu'on le voie. Le compte est donc
// vérifié avant tout le reste.
console.log('\nLa fixture — 26 transactions réelles du 2026-09-07');

check('26 transactions', rows.length, 26);
check(
  'les quatre types réellement présents',
  Object.entries(
    rows.reduce((acc, t) => {
      acc[t.transaction_type] = (acc[t.transaction_type] ?? 0) + 1;
      return acc;
    }, {})
  ).sort(),
  [
    ['BUY', 13],
    ['DEPOSIT', 5],
    ['DIVIDEND', 4],
    ['SELL', 4],
  ]
);

// --- 1. LA CONCORDANCE AVEC LE BACK -----------------------------------------
//
// Les trois valeurs sont celles que `/api/v1/portfolio/summary` sert dans son
// objet `totals`, relevées le 2026-09-07 :
//
//     totals.fees_eur                   = 11.989266922825076
//     totals.gross_invested_eur         = 327.93805243152605
//     totals.fees_pct_of_gross_invested = 0.036559547859510606
//
// Elles sont écrites en dur À DESSEIN. Les relire depuis le back au moment du
// contrôle rendrait celui-ci vert quoi qu'il arrive : deux implémentations qui
// dérivent ensemble se valideraient l'une l'autre. Le jour où le back change sa
// définition, c'est CE fichier qui doit être remesuré à la main, pas le
// contrôle qui doit s'y adapter tout seul.
//
// Comparaison par égalité STRICTE, sans tolérance : la Phase 0 a mesuré un
// écart de 0,0000000000 €, et non « négligeable ». Une tolérance masquerait
// exactement la dérive qu'on cherche à attraper.
console.log('\nConcordance avec le back — les trois valeurs mesurées le 2026-09-07');

const BACK_FEES_EUR = 11.989266922825076;
const BACK_GROSS_INVESTED_EUR = 327.93805243152605;
const BACK_FEES_PCT_OF_GROSS = 0.036559547859510606;

const totalFront = totalFeesEur(rows);
const grossFront = grossBuysEur(rows);

check('totals.fees_eur', totalFront, BACK_FEES_EUR);
check('totals.gross_invested_eur', grossFront, BACK_GROSS_INVESTED_EUR);
check('totals.fees_pct_of_gross_invested', totalFront / grossFront, BACK_FEES_PCT_OF_GROSS);

// Le contrôle croisé qui prouve que la concordance ci-dessus n'est pas une
// compensation entre devises : les frais NATIFS, non convertis, par devise.
check(
  'totals.fees_by_currency, sans conversion',
  rows.reduce((acc, t) => {
    acc[t.currency] = (acc[t.currency] ?? 0) + (t.fees ?? 0);
    return acc;
  }, {}),
  { USD: 10.430000000000001, EUR: 3.0 }
);

// Le seul ratio PAR TRANSACTION que le back nomme : `totals.fees_worst_order`.
// 1,15 $ de frais sur 0,03 $ de brut — la ligne qui justifie à elle seule que
// la colonne existe.
console.log('\nLe pire ordre — le seul ratio par transaction que le back nomme');

const worst = rows.find((t) => t.id === 22);
check('#22 VOXR, le brut de l’ordre', orderGross(worst), 0.03003);
check('#22 VOXR, le ratio', feeRatioOfOrder(worst), 38.29503829503829);

// Et le ratio que le docstring du composant cite depuis l'origine.
//
// L'attendu est `0.22222223606913663` et NON `0.2222222222222222`. Le brut de
// l'ordre vaut `0.13744654 × 32.74 = 4.499999...`, pas 4,50 rond : le
// « 22,22 % d'un ordre de 4,50 € » du docstring est un arrondi d'affichage à
// deux décimales, et le tableau du §4.6 de la Phase 0 en donnait six. Écrire
// ici la valeur arrondie ferait échouer un contrôle exact sur un code juste —
// c'est la première chose que ce fichier a attrapée, sur lui-même.
const nine = rows.find((t) => t.id === 9);
check('#9 AIXA, 1,00 € sur un ordre de 4,50 €', feeRatioOfOrder(nine), 0.22222223606913663);

// --- 2. LES TROIS ÉTATS, LE DÉFAUT QUE CETTE PR CORRIGE ----------------------
console.log('\nLes trois états d’un montant de frais');

check('des frais prélevés', feeCase(1.16), FEE_CHARGED);
check('un zéro MESURÉ n’est pas une absence', feeCase(0), FEE_MEASURED_ZERO);
check('un zéro en chaîne reste un zéro mesuré', feeCase('0'), FEE_MEASURED_ZERO);
check('null est une absence', feeCase(null), FEE_UNKNOWN);
check('undefined aussi — un champ jamais servi', feeCase(undefined), FEE_UNKNOWN);

// Le contrôle qui aurait attrapé le défaut d'origine. `!0` vaut `true` en
// JavaScript : l'ancienne garde rangeait le zéro mesuré avec l'inconnu.
check(
  'zéro mesuré et absence ne sont PAS le même état',
  feeCase(0) === feeCase(null),
  false
);

// Sur les 26 lignes réelles, le partage attendu. C'est le chiffre qui dit
// l'ampleur du défaut corrigé : 14 lignes affichaient un tiret pour un zéro.
const parEtat = rows.reduce((acc, t) => {
  const k = feeCase(t.fees);
  acc[k] = (acc[k] ?? 0) + 1;
  return acc;
}, {});
check(
  'sur les 26 lignes : 14 zéros mesurés, 12 avec frais, 0 inconnu',
  parEtat,
  { [FEE_MEASURED_ZERO]: 14, [FEE_CHARGED]: 12 }
);
check(
  'aucune ligne réelle ne porte de frais inconnus aujourd’hui',
  rows.filter((t) => feeCase(t.fees) === FEE_UNKNOWN).length,
  0
);

// --- 3. LE RATIO PAR ORDRE NE DIVISE JAMAIS PAR ZÉRO -------------------------
//
// Neuf lignes réelles — les 4 DIVIDEND et les 5 DEPOSIT — ont `quantity` et
// `unit_price` à null, donc un brut de 0. Aucune ne doit produire `Infinity`
// ni `NaN`.
console.log('\nLe ratio par ordre — les neuf lignes sans quantité ni prix');

const sansBrut = rows.filter((t) => t.quantity === null || t.unit_price === null);
check('neuf lignes sans quantité ni prix', sansBrut.length, 9);
check(
  'aucune ne produit de ratio',
  sansBrut.every((t) => feeRatioOfOrder(t) === null),
  true
);
check(
  'aucun ratio non fini sur les 26 lignes',
  rows.filter((t) => {
    const r = feeRatioOfOrder(t);
    return r !== null && !Number.isFinite(r);
  }).length,
  0
);
check(
  'un brut nul ne rend pas un ratio, même avec des frais',
  feeRatioOfOrder({ quantity: 0, unit_price: 0, fees: 1.15 }),
  null
);
check(
  'des frais absents ne rendent pas un ratio de zéro',
  feeRatioOfOrder({ quantity: 2, unit_price: 10, fees: null }),
  null
);

console.log(
  `\n${failures === 0 ? 'OK' : 'ÉCHEC'} — ${checks - failures}/${checks} vérifications passent\n`
);
process.exit(failures === 0 ? 0 : 1);
