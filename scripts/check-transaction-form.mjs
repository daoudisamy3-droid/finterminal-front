/**
 * Vérification de la saisie — la suggestion de net, et la lecture des refus.
 *
 * Le dépôt n'a pas de lanceur de tests (cf. CLAUDE.md) : la vérification s'y
 * fait en ouvrant la page. Une page montre bien qu'un champ se remplit ; elle
 * ne montre pas qu'il se remplit du BON montant sur une ligne à sept
 * décimales, ni qu'un refus rattache son message à la bonne case. C'est
 * exactement là que vivent les erreurs de ce chantier.
 *
 * Les entrées sont RÉELLES : les quatre ordres du portefeuille dont
 * `net_cash_flow` est resté nul, et des corps 422 relevés contre le back de la
 * PR #75 tournant en local.
 *
 *     node scripts/check-transaction-form.mjs
 */

import { readFileSync } from 'node:fs';

import {
  clientErrors,
  fieldErrors,
  globalError,
  isCashMovement,
  suggestedNet,
  transactionPayload,
} from '../src/utils/transactionForm.js';
import {
  TRANSACTION_TYPES,
  transactionTypeLabel,
} from '../src/components/portfolio/labels.js';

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

// --- la suggestion, sur les quatre lignes réellement à `null` ---------------
//
// Ce sont les montants que le XIRR du back reconstruit déjà faute de colonne,
// et ceux que le message de refus de la PR #75 nomme. Les trois doivent
// coïncider au centime.
console.log('\nSuggestion de net — les quatre lignes réelles à null');

check(
  '#16 BUY TMDX 0.9975679 x 74.01 + 1.15',
  suggestedNet('BUY', 0.9975679, 74.01, 1.15),
  '-74.98'
);
check('#18 BUY VOXR 3.93700787 x 5.08, sans frais', suggestedNet('BUY', 3.93700787, 5.08, ''), '-20');
check('#21 SELL VOXR 9.2024156 x 4.88 - 1.15', suggestedNet('SELL', 9.2024156, 4.88, 1.15), '43.76');

// La #22 est le cas qui donne sa forme à la règle : 3 centimes de brut contre
// 1,15 $ de frais, donc une VENTE à net négatif. Aucune contrainte de signe
// n'est donc possible sur les ventes, ni ici ni dans la garde du back.
check('#22 SELL VOXR 0.007 x 4.29 - 1.15 (net NÉGATIF, et réel)', suggestedNet('SELL', 0.007, 4.29, 1.15), '-1.12');

// --- l'absence n'est pas un zéro -------------------------------------------
console.log('\nCe qui ne produit PAS de suggestion');

check('quantité vide', suggestedNet('BUY', '', 74.01, 1.15), '');
check('prix vide', suggestedNet('BUY', 2, '', 1.15), '');
// Attribution gratuite, scission : un prix nul EXISTE, et la suggestion vaut
// alors 0 — pas `''`. Le calcul produit un `-0` en JavaScript, que `String`
// rend « 0 » : c'est ce qu'on veut voir dans une case de saisie, et c'est le
// « négatif OU NUL » que la garde du back autorise à l'achat.
check('prix nul est un cas RÉEL, pas une absence', suggestedNet('BUY', 3, 0, 0), '0');
check('saisie non numérique', suggestedNet('BUY', 'deux', 74.01, 1.15), '');

// Frais vides = 0, et c'est le cas de sept lignes réelles. Un `||` au lieu du
// test explicite donnerait le même résultat ici, mais pas sur `fees: 0`.
check('frais vides valent zéro', suggestedNet('BUY', 2, 10, ''), '-20');
check('frais à zéro valent zéro', suggestedNet('BUY', 2, 10, 0), '-20');

// --- les refus du back, dans leur forme mesurée ----------------------------
//
// Relevé contre le back PR #75 en local le 2026-08-23 : les gardes du
// `model_validator` portent sur le CORPS ENTIER, `loc: ["body"]`. C'est le
// piège de ce chantier — sans rattachement par le nom du champ, le message
// n'apparaissait NULLE PART.
console.log('\nRefus 422 — le rattachement à la case');

const refusManquant = {
  response: {
    data: {
      detail: [
        {
          type: 'value_error',
          loc: ['body'],
          msg:
            'Value error, BUY exige net_cash_flow, le montant réellement débité ou ' +
            'crédité : attendu ≈ -21.00 EUR (2 × 10 + 1 de frais)',
        },
      ],
    },
  },
};

check(
  'la 12e garde atterrit sous net_cash_flow',
  Object.keys(fieldErrors(refusManquant)),
  ['net_cash_flow']
);
check(
  'le message est servi tel quel, sans le préfixe pydantic',
  fieldErrors(refusManquant).net_cash_flow,
  'BUY exige net_cash_flow, le montant réellement débité ou crédité : attendu ≈ -21.00 EUR (2 × 10 + 1 de frais)'
);
check('et ne double donc pas le bandeau', globalError(refusManquant), null);

const refusSigne = {
  response: {
    data: {
      detail: [
        {
          loc: ['body'],
          msg:
            'Value error, BUY exige un net_cash_flow négatif ou nul : un achat ' +
            'décaisse. Reçu +500.00 EUR, attendu ≈ -21.00 EUR (2 × 10 + 1 de frais)',
        },
      ],
    },
  },
};
check('le signe inversé aussi', Object.keys(fieldErrors(refusSigne)), ['net_cash_flow']);

// Une garde qui nomme DEUX champs les souligne tous les deux : dire lequel des
// deux manque serait deviner.
const refusDeuxChamps = {
  response: {
    data: {
      detail: [{ loc: ['body'], msg: 'Value error, BUY exige quantity et unit_price' }],
    },
  },
};
check(
  'un message qui nomme deux champs marque les deux',
  Object.keys(fieldErrors(refusDeuxChamps)).sort(),
  ['quantity', 'unit_price']
);

// Le chemin d'origine — `loc` nomme le champ — ne doit pas régresser.
const refusParLoc = {
  response: {
    data: {
      detail: [
        { loc: ['body', 'quantity'], msg: 'Input should be greater than 0' },
        { loc: ['body', 'isin'], msg: 'Value error, ISIN invalide (clé de contrôle)' },
      ],
    },
  },
};
check('un refus situé par loc reste situé par loc', fieldErrors(refusParLoc), {
  quantity: 'Input should be greater than 0',
  isin: 'ISIN invalide (clé de contrôle)',
});

// --- rien ne disparaît -----------------------------------------------------
console.log('\nAucun refus ne doit être avalé');

const refusSansChamp = {
  response: {
    data: { detail: [{ loc: ['body'], msg: 'Value error, corps illisible' }] },
  },
};
check('un message qui ne nomme aucun champ passe au bandeau', globalError(refusSansChamp), 'corps illisible');
check('et ne se rattache à aucune case', fieldErrors(refusSansChamp), {});

const cinqCentTrois = {
  response: {
    data: {
      detail:
        'taux EUR/USD indisponible au 2026-08-23. Réessayer, ou fournir ' +
        '`fx_rate_to_eur` pour enregistrer la transaction sans attendre la source.',
    },
  },
};
check(
  'le 503 du change reste relayé mot pour mot',
  globalError(cinqCentTrois),
  'taux EUR/USD indisponible au 2026-08-23. Réessayer, ou fournir `fx_rate_to_eur` pour enregistrer la transaction sans attendre la source.'
);
check('pas d’erreur, pas de bandeau', globalError(null), null);

// =============================================================================
// LE CINQUIÈME TYPE — le retrait
// =============================================================================
//
// Le back (`finterminal-back`, main `efbe1c1`) accepte `WITHDRAWAL` depuis sa
// PR #84. Contrat : `net_cash_flow` STRICTEMENT POSITIF, le sens sortant porté
// par le type ; ni `quantity` ni `unit_price` (422 sinon) ; `ticker`
// facultatif, le back pose `CASH` lui-même ; `currency` EUR ou USD.
//
// Le retrait est le MIROIR du versement : mêmes champs, mêmes masquages, même
// validation. Ce qui est vérifié ici est donc autant la symétrie que le type.

console.log('\nLe cinquième type — présence et libellé');

check('WITHDRAWAL est dans le vocabulaire du front', 'WITHDRAWAL' in TRANSACTION_TYPES, true);
check('son libellé français est « Retrait »', TRANSACTION_TYPES.WITHDRAWAL, 'Retrait');
// Le rendu par défaut de la table est `?? '—'` (TransactionsTable.jsx:131) : un
// type que le front ignore s'affiche en tiret, indiscernable d'une absence.
// C'est ce tiret que ce contrôle interdit pour le retrait.
check('la table ne rend PAS le tiret du type inconnu', transactionTypeLabel('WITHDRAWAL'), 'Retrait');
// Cinq puis SEPT : le back `#656` (D65-2a) sert les deux jambes d'un change.
// La liste reste exacte et ordonnée, c'est elle qui fait le menu.
check('les sept types du back sont tous mappés', Object.keys(TRANSACTION_TYPES), [
  'BUY', 'SELL', 'DIVIDEND', 'DEPOSIT', 'WITHDRAWAL',
  'FX_CONVERSION_OUT', 'FX_CONVERSION_IN',
]);
// Non-régression : un type que le back ne sert pas doit rester INCONNU du
// front plutôt que d'être deviné. C'est le tiret qui est la bonne réponse là.
check('un type que le back ne sert pas reste inconnu', transactionTypeLabel('CURRENCY_CONVERSION'), null);
check('et un type absurde aussi', transactionTypeLabel('RETRAIT'), null);

console.log('\nLes deux mouvements de trésorerie — la symétrie');

check('le versement en est un', isCashMovement('DEPOSIT'), true);
check('le retrait aussi', isCashMovement('WITHDRAWAL'), true);
check('un achat non', isCashMovement('BUY'), false);
check('une vente non', isCashMovement('SELL'), false);
check('un dividende non', isCashMovement('DIVIDEND'), false);

// --- le corps envoyé -------------------------------------------------------
//
// Montants RÉELS : les deux retraits du 2026-07-16 mesurés en base côté back,
// 18,83 € et 38,65 $. Ce sont ceux que les tests du back rejouent.

console.log('\nLe corps envoyé — les deux retraits réels du 2026-07-16');

const retraitEur = {
  date: '2026-07-16',
  transaction_type: 'WITHDRAWAL',
  ticker: '',
  company: '',
  isin: '',
  quantity: '',
  unit_price: '',
  currency: 'EUR',
  fees: '',
  net_cash_flow: '18.83',
  notes: '',
};

check('le retrait en euros part avec son montant POSITIF', transactionPayload(retraitEur), {
  date: '2026-07-16',
  transaction_type: 'WITHDRAWAL',
  currency: 'EUR',
  net_cash_flow: 18.83,
  notes: null,
});

// Le second retrait du même jour, en dollars. La devise par transaction existe
// côté back depuis l'origine : elle ne demande aucun champ de plus.
check(
  'le retrait en dollars part avec SA devise',
  transactionPayload({ ...retraitEur, currency: 'USD', net_cash_flow: '38.65' }),
  {
    date: '2026-07-16',
    transaction_type: 'WITHDRAWAL',
    currency: 'USD',
    net_cash_flow: 38.65,
    notes: null,
  }
);

// LE POINT DU MIROIR : ni quantity, ni unit_price, ni ticker, ni fees, ni isin,
// ni company. Le back rend 422 sur quantity/unit_price et pose `CASH` lui-même
// sur le ticker. Les envoyer vides serait envoyer des `null` là où le back
// attend une absence de clé.
const clesRetrait = Object.keys(transactionPayload(retraitEur)).sort();
check('aucun champ d ordre ne part sur un retrait', clesRetrait, [
  'currency', 'date', 'net_cash_flow', 'notes', 'transaction_type',
]);
check(
  'et le corps a EXACTEMENT la meme forme que celui d un versement',
  clesRetrait,
  Object.keys(transactionPayload({ ...retraitEur, transaction_type: 'DEPOSIT' })).sort()
);

// Un ordre, lui, garde ses champs : le masquage ne doit pas fuiter.
const achat = {
  ...retraitEur,
  transaction_type: 'BUY',
  ticker: 'TMDX',
  quantity: '0.9975679',
  unit_price: '74.01',
  fees: '1.15',
  net_cash_flow: '-74.98',
};
check('un achat garde ses champs d ordre', Object.keys(transactionPayload(achat)).sort(), [
  'company', 'currency', 'date', 'fees', 'isin', 'net_cash_flow', 'notes',
  'quantity', 'ticker', 'transaction_type', 'unit_price',
]);

// --- la validation client --------------------------------------------------
//
// Elle n'existait PAS : tout refus venait du back, en 422. Le sens porté par le
// type est précisément la règle qu'un utilisateur ne peut pas deviner — il tape
// « -18.83 » parce que l'argent sort. Le lui dire avant l'aller-retour est la
// seule façon de nommer la convention au moment où elle se joue.

console.log('\nValidation client — le signe est porté par le TYPE');

check('un retrait positif passe', clientErrors(retraitEur), {});
check(
  'un retrait négatif est bloqué AVANT le back',
  clientErrors({ ...retraitEur, net_cash_flow: '-18.83' }),
  { net_cash_flow: 'le sens est porté par le type, saisir le montant retiré en positif' }
);
check(
  'un retrait à zéro aussi — il ne retire rien',
  clientErrors({ ...retraitEur, net_cash_flow: '0' }),
  { net_cash_flow: 'le sens est porté par le type, saisir le montant retiré en positif' }
);
check(
  'un retrait sans montant est bloqué, et le message le nomme',
  clientErrors({ ...retraitEur, net_cash_flow: '' }),
  { net_cash_flow: 'le montant retiré est obligatoire' }
);
check(
  'la devise est obligatoire',
  clientErrors({ ...retraitEur, currency: '' }),
  { currency: 'la devise est obligatoire' }
);

// Le miroir, dans l'autre sens : le versement hérite de la même garde, avec son
// propre vocabulaire. Le back la porte déjà à l'identique (`net_cash_flow > 0`),
// donc c'est un aller-retour économisé, pas une règle inventée.
check(
  'le versement hérite de la garde, avec SON vocabulaire',
  clientErrors({ ...retraitEur, transaction_type: 'DEPOSIT', net_cash_flow: '-18.72' }),
  { net_cash_flow: 'le sens est porté par le type, saisir le montant versé en positif' }
);

// Et surtout : la garde ne doit PAS s'appliquer aux ordres. La #22 est une
// VENTE réelle à net négatif (3 centimes de brut contre 1,15 $ de frais). Une
// garde de signe posée trop large la rendrait insaisissable.
check(
  'la vente #22, à net réellement négatif, reste saisissable',
  clientErrors({ ...achat, transaction_type: 'SELL', net_cash_flow: '-1.12' }),
  {}
);
check('un achat à net négatif reste saisissable', clientErrors(achat), {});
check(
  'et un dividende n est pas contraint non plus',
  clientErrors({ ...retraitEur, transaction_type: 'DIVIDEND', ticker: 'EOG', net_cash_flow: '-1' }),
  {}
);

// --- le refus du back reste lisible ----------------------------------------
//
// Corps 422 relevés contre le back de la PR #84 : les gardes vivent dans le
// `model_validator`, donc `loc: ["body"]`, donc le rattachement se fait par le
// nom du champ cité dans le message.

console.log('\nRefus 422 du retrait — rattaché à sa case');

const refusRetrait = {
  response: {
    data: {
      detail: [
        {
          type: 'value_error',
          loc: ['body'],
          msg:
            'Value error, WITHDRAWAL exige un net_cash_flow strictement positif ; ' +
            'un versement n est pas un retrait négatif, et le sens est porté par le TYPE',
        },
      ],
    },
  },
};
check(
  'le refus de signe du back atterrit sous net_cash_flow',
  Object.keys(fieldErrors(refusRetrait)),
  ['net_cash_flow']
);
check('et ne double pas le bandeau', globalError(refusRetrait), null);

const refusOrdreSurRetrait = {
  response: {
    data: {
      detail: [
        {
          loc: ['body'],
          msg: 'Value error, WITHDRAWAL n a ni quantity ni unit_price : un retrait ne vend rien',
        },
      ],
    },
  },
};
check(
  'le refus « ni quantity ni unit_price » marque les deux cases',
  Object.keys(fieldErrors(refusOrdreSurRetrait)).sort(),
  ['quantity', 'unit_price']
);

// --- les deux jambes d'un change (F33) -------------------------------------
//
// Fixture des VRAIES routes (`gen_transactions_change_2026_11_28.py`) : un
// retrait et un versement en dollars requalifiés par `PUT`.

console.log('\nChange — les deux jambes');

const change = JSON.parse(
  readFileSync(new URL('./fixtures/transactions_change_2026_11_28.json', import.meta.url), 'utf8')
);

check('chaque type servi par le registre a un libellé', change.rows.map((r) => transactionTypeLabel(r.transaction_type)), [
  'Versement', 'Change — sortie', 'Change — entrée',
]);
check('la sortie est un mouvement de trésorerie', isCashMovement('FX_CONVERSION_OUT'), true);
check('l entrée aussi', isCashMovement('FX_CONVERSION_IN'), true);

// REQUALIFIER est le geste de ce lot : la ligne servie est rouverte dans le
// formulaire (null devient ''), seul le type change, et le corps ne doit porter
// ni le ticker CASH ni un champ d'ordre.
const servie = Object.fromEntries(
  Object.entries(change.rows[1]).map(([k, v]) => [k, v ?? ''])
);
check('requalifier envoie la même forme qu un retrait', transactionPayload(servie), {
  date: '2026-03-03',
  transaction_type: 'FX_CONVERSION_OUT',
  currency: 'EUR',
  net_cash_flow: 72.74,
  notes: null,
});
check('une sortie négative est bloquée avant le back', clientErrors({ ...servie, net_cash_flow: '-10' }), {
  net_cash_flow: 'le sens est porté par le type, saisir le montant sorti en positif',
});
check('une entrée sans montant le nomme', clientErrors({ ...servie, transaction_type: 'FX_CONVERSION_IN', net_cash_flow: '' }), {
  net_cash_flow: 'le montant entré est obligatoire',
});
check('le back refuse la même saisie en 422', change.refused.status, 422);
check(
  'et son refus atterrit sous le montant',
  Object.keys(fieldErrors({ response: { data: change.refused.body } })),
  ['net_cash_flow']
);

// --- F177 : brut et retenue d'un dividende (back 22-3b) ----------------------
//
// Vraie route sur une base d'exemple (`gen_dividende_brut_retenue_2026_12_29.py`).
// Le `PUT` du back CONSERVE les deux valeurs quand la clé manque : le corps d'un
// dividende doit donc toujours les porter, `null` pour vider.
console.log('\nDividende — brut et retenue à la source');
const brut = JSON.parse(
  readFileSync(new URL('./fixtures/dividende_brut_retenue_2026_12_29.json', import.meta.url), 'utf8')
);
const relu = (row) => Object.fromEntries(Object.entries(row).map(([k, v]) => [k, v ?? '']));
const corpsDividende = transactionPayload(relu(brut.edited));
check('un dividende relu renvoie le brut servi', corpsDividende.dividend_gross_amount, 0.38);
check('et la retenue servie', corpsDividende.dividend_withholding_tax, 0.05);
check(
  'un dividende sans brut envoie deux null, jamais 0',
  [transactionPayload(relu(brut.without_fields)).dividend_gross_amount,
    transactionPayload(relu(brut.without_fields)).dividend_withholding_tax],
  [null, null]
);
check(
  'un achat ne les porte pas',
  'dividend_gross_amount' in transactionPayload({ ...relu(brut.edited), transaction_type: 'BUY' }),
  false
);
check('la route garde les deux sans la clé', brut.kept_when_absent.dividend_withholding_tax, 0.05);
check('et les vide sur null', brut.cleared.dividend_gross_amount, null);
for (const [key, phrase] of [
  ['gross_only', 'se saisissent ensemble'],
  ['tax_above_gross', 'ne peut pas dépasser le brut'],
  ['net_above_gross', 'le montant reçu ne peut pas dépasser le brut'],
]) {
  const texte = globalError({ response: { data: brut.refusals[key].body } });
  check(`refus ${key} : 422 servi`, brut.refusals[key].status, 422);
  check(`refus ${key} : dit en français, sans nom de contrainte`,
    texte.includes(phrase) && !texte.includes('ck_transactions'), true);
}
check(
  'un brut négatif est rattaché à sa case',
  Object.keys(fieldErrors({ response: { data: brut.refusals.negative_gross.body } })),
  ['dividend_gross_amount']
);

console.log(
  `\n${failures === 0 ? 'OK' : 'ÉCHEC'} — ${checks - failures}/${checks} vérifications passent\n`
);
process.exit(failures === 0 ? 0 : 1);
