/**
 * Vérification de la carte Liquidités — le chiffre, ses poches, et ses absences.
 *
 * Le dépôt n'a pas de lanceur de tests (cf. CLAUDE.md) et aucune dépendance de
 * rendu React n'est installée — la consigne interdit d'en ajouter une. La
 * logique de la carte vit donc dans `src/utils/cashCard.js`, une fonction PURE,
 * exactement comme `portfolioSeries.js`, `transactionForm.js` et `fees.js` le
 * font déjà. `CashCard.jsx` n'est qu'un rendu au-dessus.
 *
 * C'est ce découpage qui rend la carte vérifiable : ce qu'une page ne montre
 * pas, c'est qu'un `null` a pris la branche du zéro, ou qu'un montant s'affiche
 * au format anglais.
 *
 * L'entrée est le payload v10 RÉEL, relevé en production le 2026-09-13 sur le
 * back à `115ec6f` (`scripts/fixtures/summary_v10_2026_09_13.json`).
 *
 *     node scripts/check-cash-card.mjs
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import { cashCardView, CASH_CARD_LABEL } from '../src/utils/cashCard.js';
import { cashUnavailableReasonLabel } from '../src/components/portfolio/labels.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const SUMMARY = JSON.parse(
  readFileSync(join(HERE, 'fixtures', 'summary_v10_2026_09_13.json'), 'utf-8')
);
const SRC = (p) => readFileSync(join(HERE, '..', 'src', p), 'utf-8');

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

/** Le payload réel, découpé comme `PortfolioPage` le passe au composant. */
function fromSummary(overrides = {}) {
  const t = SUMMARY.totals;
  return cashCardView({
    cashEur: t.cash_eur,
    unavailableReason: t.cash_unavailable_reason,
    diagnostics: t.cash_diagnostics,
    fxAsOf: SUMMARY.fx_as_of,
    ...overrides,
  });
}

// =============================================================================
// 1. LE PAYLOAD RÉEL
// =============================================================================

console.log('\nLe payload v10 réel du 2026-09-13');

check('la fixture est bien du v10', SUMMARY.shape_version, 'v10');
check('le libellé de la carte', CASH_CARD_LABEL, 'Liquidités');

const vue = fromSummary();

check('le solde est disponible', vue.available, true);
check('aucune raison à afficher', vue.reason, null);

// LE FORMAT FR, et c'est l'objet du test : 130.00981930218367 -> « 130,01 € ».
// Virgule décimale, symbole APRÈS, deux décimales. Un `toFixed` anglais
// donnerait « 130.01 € » et rien à l'écran ne le signalerait.
check('le montant principal est au format FR', vue.amount, '130,01 €');

// =============================================================================
// 2. LE DÉTAIL PAR POCHE
// =============================================================================

console.log('\nLes poches, et leur format');

// EUR suffixé, USD PRÉFIXÉ — c'est la convention de `formatCurrency`
// (`utils/format.js:12-15`), employée par toute la page. Le brief écrivait
// « 0,01 $ » ; le réemploi du formateur donne « $ 0,01 ». Inventer un second
// usage du symbole dollar sur le même écran serait pire que l'écart au brief.
check('les deux poches, séparées par un point médian', vue.pockets, '130,00 € · $ 0,01');

// La poche USD est un ZÉRO MESURÉ : 0,0114 $. Elle s'AFFICHE, arrondie à
// « $ 0,01 », et ne disparaît pas sous prétexte qu'elle est petite.
check('la poche USD est présente, pas masquée', vue.pockets.includes('$ 0,01'), true);
check('les deux poches sont listées', vue.pocketCount, 2);

// Une poche à zéro EXACT n'est pas cachée non plus : c'est une mesure.
const zeroExact = fromSummary({
  diagnostics: {
    ...SUMMARY.totals.cash_diagnostics,
    pockets_native: { EUR: 130.0, USD: 0 },
  },
});
check('une poche à zéro exact reste affichée', zeroExact.pockets, '130,00 € · $ 0,00');

// Et un portefeuille sans poche du tout n'invente rien.
const sansPoche = fromSummary({
  diagnostics: { ...SUMMARY.totals.cash_diagnostics, pockets_native: {} },
});
check('aucune poche, aucune ligne de poches', sansPoche.pockets, null);
check('et le compte est zéro', sansPoche.pocketCount, 0);

// =============================================================================
// 3. LE SPOT ET L'ÂGE DE LA DONNÉE
// =============================================================================

console.log('\nLe change employé, et sa date');

// Règle du produit : « data age always visible ». Le taux ayant servi à
// convertir la poche dollar est affiché AVEC sa date, jamais seul.
check('le spot est nommé avec ses quatre décimales', vue.spot, '1 $ = 0,8620 €');
check('et il porte sa date', vue.spotAsOf, '11/09/2026');

// Il ne s'affiche QUE s'il a servi : une poche non-EUR nulle ou absente ne
// justifie pas de montrer un taux, et un taux affiché sans emploi laisserait
// croire que le chiffre en dépend.
const euroSeul = fromSummary({
  diagnostics: {
    ...SUMMARY.totals.cash_diagnostics,
    pockets_native: { EUR: 130.0 },
  },
});
check('sans poche étrangère, pas de spot affiché', euroSeul.spot, null);
check('ni sa date', euroSeul.spotAsOf, null);

// Une poche étrangère à zéro exact n'a pas eu besoin du taux non plus.
check('une poche étrangère à zéro exact n’appelle pas le spot', zeroExact.spot, null);

// Le taux manque alors qu'une poche étrangère existe : on ne fabrique rien.
const sansSpot = fromSummary({
  diagnostics: { ...SUMMARY.totals.cash_diagnostics, spot_usd_to_eur: null },
});
check('pas de taux servi, pas de taux affiché', sansSpot.spot, null);

// =============================================================================
// 4. NULL ET ZÉRO MESURÉ SONT DEUX CHOSES — le coeur de la carte
// =============================================================================

console.log('\n`null` n’est pas `0`, dans les deux sens');

// (a) INDISPONIBLE : jamais « 0,00 € ».
for (const [raison, attendu] of [
  ['negative_computed_balance', 'solde négatif : un mouvement manque'],
  ['fx_unknown', 'taux de change indisponible'],
  ['no_deposit_recorded', 'aucun versement enregistré'],
]) {
  const abs = fromSummary({ cashEur: null, unavailableReason: raison });
  check(`« ${raison} » est indisponible`, abs.available, false);
  check(`« ${raison} » affiche « Indisponible »`, abs.amount, 'Indisponible');
  check(`« ${raison} » est traduite`, abs.reason, attendu);
  check(`« ${raison} » n’affiche JAMAIS 0,00 €`, abs.amount.includes('0,00'), false);
  // Et la raison passe par la table partagée, pas par une chaîne recopiée.
  check(`« ${raison} » vient de labels.js`, cashUnavailableReasonLabel(raison), attendu);
}

// `undefined` — le défaut réel de 2026-08-23, quand les champs étaient relus à
// la racine — prend la MÊME branche que `null`. C'est ce qui l'avait rendu muet.
const indef = fromSummary({ cashEur: undefined, unavailableReason: undefined });
check('`undefined` est absent comme `null`', indef.available, false);
check('et sans raison connue, la carte ne l’invente pas', indef.reason, null);

// Une raison que le front ne connaît pas ne se devine pas non plus.
const inconnue = fromSummary({ cashEur: null, unavailableReason: 'mouvement_lunaire' });
check('une raison non mappée rend null', inconnue.reason, null);
check('mais la carte reste indisponible', inconnue.available, false);

// (b) ZÉRO MESURÉ : un solde de 0 est un CHIFFRE, et il s'affiche.
const zero = fromSummary({ cashEur: 0 });
check('un solde de 0 est disponible', zero.available, true);
check('un solde de 0 s’affiche « 0,00 € »', zero.amount, '0,00 €');
check('et ce n’est PAS « Indisponible »', zero.amount === 'Indisponible', false);

// Le cas qui distingue les deux, côte à côte, dans le même contrôle.
const nul = fromSummary({ cashEur: null, unavailableReason: 'fx_unknown' });
check('0 et null ne rendent pas la même chose', nul.amount !== zero.amount, true);

// =============================================================================
// 5. LE DIAGNOSTIC ABSORBÉ DEPUIS L'ANCIENNE LIGNE
// =============================================================================

console.log('\nLe diagnostic du back, servi une seule fois');

// `CashLine` a été retirée de la page : le critère est qu'aucune information ne
// soit servie deux fois sur le même écran. Son contenu UNIQUE — `computed_eur`,
// les composantes, et la note du back — est absorbé ici, donc rien n'est perdu.
check('le diagnostic porte des termes', vue.diagnosticTerms.length > 0, true);
check(
  'et il nomme `computed_eur` pour ce qu’il est',
  vue.diagnosticTerms.some((t) => t.includes('131,41 €') && t.includes('flux')),
  true
);
check(
  'les retraits y figurent, avec leur compte',
  vue.diagnosticTerms.some((t) => t.includes('270,24 €') && t.includes('(8)')),
  true
);
check(
  'les versements aussi',
  vue.diagnosticTerms.some((t) => t.includes('684,97 €') && t.includes('(15)')),
  true
);
// La note du back est rendue VERBATIM : la réécrire ferait diverger deux
// descriptions du même compromis.
check('la note du back est servie telle quelle', vue.note, SUMMARY.totals.cash_diagnostics.note);

// Les deux jambes d'un change (F33, back `#656`) : requalifiées, elles quittent
// « Versements » et « Retraits » ; sans leurs lignes, la somme disparaîtrait du
// détail. Fixture des vraies routes, avant et après requalification.
const CHANGE = JSON.parse(
  readFileSync(join(HERE, 'fixtures', 'transactions_change_2026_11_28.json'), 'utf-8')
);
const carte = (bloc) =>
  cashCardView({
    cashEur: bloc.cash_eur,
    unavailableReason: bloc.cash_unavailable_reason,
    diagnostics: bloc.cash_diagnostics,
    fxAsOf: bloc.fx_as_of,
  });
const avant = carte(CHANGE.before);
const apres = carte(CHANGE.after);
check('requalifier ne bouge pas le solde affiché', apres.amount, avant.amount);
check('ni les poches', apres.pockets, avant.pockets);
const ligne = (v, debut) => v.diagnosticTerms.find((t) => t.startsWith(debut)) ?? null;
check('la sortie de change a sa ligne, avec son compte', ligne(apres, 'Changes, sorties'), 'Changes, sorties : 72,74 € (1).');
check('l’entrée aussi', ligne(apres, 'Changes, entrées')?.endsWith(' (1).'), true);
check('avant requalification : un zéro MESURÉ', ligne(avant, 'Changes, sorties'), 'Changes, sorties : 0,00 € (0).');
check('un payload sans ces champs n’invente aucune ligne', ligne(vue, 'Changes'), null);

// =============================================================================
// 6. LE RENDU — réemploi, et thème
// =============================================================================

console.log('\nLe composant : réemploi et tokens');

const card = SRC('components/portfolio/CashCard.jsx');

// Aucun style inventé : la carte passe par `KPICard`, donc elle hérite du même
// fond, de la même bordure et de la même typo que « Valeur actuelle ».
check('la carte réemploie KPICard', card.includes('KPICard'), true);
check('et ExpandableNote pour le diagnostic', card.includes('ExpandableNote'), true);
check('elle ne redéfinit pas la boîte de la carte', card.includes('rounded-card'), false);

// LE THÈME EST DARK-ONLY : palette fixe dans `tailwind.config.js`, aucun
// `darkMode`, aucun `prefers-color-scheme`. « Respecter le dark mode » veut
// donc dire n'employer QUE les tokens sémantiques — une couleur brute serait
// juste fausse, sans variante clair pour la racheter.
check('aucune couleur brute en hexadécimal', /#[0-9a-fA-F]{3,8}\b/.test(card), false);
check(
  'aucune couleur Tailwind par défaut',
  /\b(?:text|bg|border)-(?:white|black|gray|slate|zinc|neutral|stone|red|green|blue|yellow)-/.test(card),
  false
);

// Et la logique reste hors du rendu : c'est ce qui rend ce fichier vérifiable.
check('la carte délègue son calcul à cashCard.js', card.includes('cashCardView'), true);

const page = SRC('pages/PortfolioPage.jsx');
check('la page monte la carte', page.includes('CashCard'), true);
// LE DÉFAUT DE 2026-08-23 NE DOIT PAS REVENIR : les trois champs vivent sous
// `totals`, jamais à la racine. `check:series` le garde aussi, côté page.
for (const champ of ['cash_eur', 'cash_unavailable_reason', 'cash_diagnostics']) {
  check(`la page lit ${champ} sous totals`, page.includes(`totals?.${champ}`), true);
}
// `fx_as_of`, lui, EST à la racine — et le confondre serait le défaut inverse.
check('et fx_as_of à la racine', /fx_as_of|fxAsOf/.test(page), true);

// Aucune information servie deux fois : l'ancienne ligne a quitté l'écran.
check('CashLine ne figure plus dans la page', page.includes('CashLine'), false);

console.log(
  `\n${failures === 0 ? 'OK' : 'ÉCHEC'} — ${checks - failures}/${checks} vérifications passent\n`
);
process.exit(failures === 0 ? 0 : 1);
