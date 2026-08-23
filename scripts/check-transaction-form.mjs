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

import {
  fieldErrors,
  globalError,
  suggestedNet,
} from '../src/utils/transactionForm.js';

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

console.log(
  `\n${failures === 0 ? 'OK' : 'ÉCHEC'} — ${checks - failures}/${checks} vérifications passent\n`
);
process.exit(failures === 0 ? 0 : 1);
