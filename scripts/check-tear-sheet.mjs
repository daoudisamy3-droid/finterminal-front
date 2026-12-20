/**
 * Fiche synthèse (R31-2) — sur le payload RÉEL.
 *
 * Fixture : `fixtures/tear_sheet_2026_11_17.json`, produite par la vraie route
 * `GET /api/v1/ticker/{s}/tear-sheet` du back (`#331`), application entière
 * montée dans le processus avec le vrai `YFinanceService`
 * (`gen_tear_sheet_2026_11_17.py`). Rien n'est écrit à la main. Le corps de
 * production d'AIXA.DE a été relu au MCP le 2026-11-17 : 25 chiffres sur 26,
 * ROIC absent sur `current_debt_not_reported`, comme ici.
 *
 * F24 : `fixtures/tear_sheet_2026_11_27.json` (TTAN, 6525.T), même route après
 * back `#593` (`gen_tear_sheet_2026_11_27.py`). F67 :
 * `fixtures/tear_sheet_2026_12_05.json` (TTAN), après back `#869`
 * (`gen_tear_sheet_2026_12_05.py`). F68 :
 * `fixtures/tear_sheet_pe_2026_12_05.json` (TTAN), après back `#872`
 * (`gen_tear_sheet_pe_2026_12_05.py`). F71 :
 * `fixtures/tear_sheet_inities_2026_12_05.json` (EOG, OXY), après back `#876`
 * (`gen_tear_sheet_inities_2026_12_05.py`). F70 :
 * `fixtures/tear_sheet_volatilite_2026_12_05.json` (AIXA.DE)
 * (`gen_tear_sheet_volatilite_2026_12_05.py`).
 *
 *     node scripts/check-tear-sheet.mjs
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import { isoTimeText, reasonText, tearSheetView, unitPercentText } from '../src/utils/tearSheet.js';
import { CONCEPT_LABELS, RUBRIC_LABELS, TOOL_LABELS } from '../src/components/overview/tearSheetLabels.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const FX = JSON.parse(readFileSync(join(HERE, 'fixtures', 'tear_sheet_2026_11_17.json'), 'utf-8'));
const FILES = [
  'src/utils/tearSheet.js',
  'src/components/overview/tearSheetLabels.js',
  'src/components/overview/TearSheetCard.jsx',
  'src/hooks/useTickerTearSheet.js',
];
const SRC = FILES.map((p) => readFileSync(join(HERE, '..', p), 'utf-8'));

let failures = 0;
let checks = 0;
function check(label, actual, expected) {
  checks += 1;
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) failures += 1;
  console.log(
    `${ok ? '  ok  ' : ' FAIL '} ${label}${
      ok ? '' : `\n         attendu ${JSON.stringify(expected)}\n         obtenu  ${JSON.stringify(actual)}`
    }`
  );
}

const ok = { isLoading: false, isError: false };
const view = (k) => tearSheetView(FX[k].body, ok);
const rows = (v) => Object.fromEntries(v.rubrics.flatMap((r) => r.rows.map((x) => [x.key, x])));

console.log('AIXA.DE — le cas de production');
const aixa = view('AIXA.DE');
const A = rows(aixa);
check('état ready', aixa.state, 'ready');
check('25 chiffres servis sur 26, lus dans `coverage`', [aixa.served, aixa.total], [25, 26]);
check('six rubriques, dans l’ordre servi', aixa.rubrics.map((r) => r.key), Object.keys(FX['AIXA.DE'].body.data.rubrics));
check('26 lignes, aucune perdue', Object.keys(A).length, 26);
check('aucun outil muet', aixa.toolsUnavailable, []);
check('devise de cotation EUR, lue dans la fiche', aixa.quoteCurrency, 'EUR');
check('cours 31,23 € (devise de cotation)', A.price.text, '31,23 €');
check('heure du cours tranchée dans l’ISO, en UTC', A.price.notes[0], 'relevé le 16/11/2026 à 16:35 UTC');
check('état de séance traduit littéralement (F96)', A.price.notes[1], 'état de séance : pré-ouverture');
check('capitalisation 3,52 Md €', A.market_cap.text, '3,52 Md €');
check('rendement servi en pourcentage : 0,47 → « 0,47 % »', A.dividend_yield.text, '0,47 %');
check('ROIC absent : raison servie, phrase de l’onglet Qualité',
  [A.roic.served, A.roic.reasonCode, A.roic.reasonText],
  [false, 'current_debt_not_reported', 'Aucune dette courante publiée — ne rien publier n’est pas publier zéro.']);
check('ROIC absent : postes manquants nommés', A.roic.notes, ['postes manquants : dette courante (2025)']);
check('Piotroski « 5 / 9 » : sur les critères ÉVALUÉS', A.piotroski.text, '5 / 9');
check('9 évalués sur 9 : aucune note de critères', A.piotroski.notes, ['exercice 2025, comptes en EUR']);
check('dette nette négative : mesure + phrase, pas de couleur',
  [A.net_debt_to_ebitda.text, A.net_debt_to_ebitda.notes.includes('négative : la trésorerie dépasse la dette')],
  ['-0,85 ×', true]);
check('couverture des intérêts 133,51 ×', A.interest_coverage.text, '133,51 ×');
// Le poste a lu 69,05 %, la production 68,77 % (une séance d'écart) : la
// valeur attendue est celle de la fixture, servie en POURCENTAGE.
const vol = FX['AIXA.DE'].body.data.rubrics.risk.volatility;
check('volatilité GARCH servie en pourcentage, libellée GARCH', [vol.unit, vol.nature, A.volatility.text, A.volatility.label],
  ['percent', 'garch_1_1_one_day_annualized', '69,05 %', 'Volatilité GARCH(1,1) à un jour, annualisée']);
check('bêta avec son indice et sa fréquence', [A.beta.text, A.beta.notes], ['1,32', ['contre ^GDAXI, rendements quotidiens']]);
check('plus forte baisse servie en pourcentage : -75,94 %', A.max_drawdown.text, '-75,94 %');
check('objectif 48,18 € (devise de cotation)', A.target_mean.text, '48,18 €');
check('15 analystes', A.analyst_count.text, '15');
check('institutions en POURCENTAGE : 62,259 → « 62,26 % »', A.institutions_pct.text, '62,26 %');
check('dirigeants en FRACTION : 0,01598 → « 1,60 % »', A.insiders_pct.text, '1,60 %');
check('provenance au survol : outil · source · chemin', A.insiders_pct.provenance, 'ticker_profile · yfinance · data.heldPercentInsiders');
check('la notice servie est rendue telle quelle', aixa.notice, FX['AIXA.DE'].body.data.notice);

console.log('\nNVO — valorisation retenue, qualité muette');
const nvo = view('NVO');
const N = rows(nvo);
check('16 sur 26', [nvo.served, nvo.total], [16, 26]);
check('cinq multiples retenus par la garde de devise, jamais 0',
  ['pe_trailing', 'pe_forward', 'pb', 'ev_ebitda', 'dividend_yield'].map((c) => [N[c].served, N[c].reasonCode]),
  Array(5).fill([false, 'quote_and_financial_currency_differ']));
check('la raison de la garde a sa phrase', typeof N.pb.reasonText, 'string');
check('outil Qualité nommé, avec son statut', nvo.toolsUnavailable, [{ key: 'ticker_quality', label: 'Qualité des comptes', httpStatus: 503 }]);
check('qualité muette : cinq chiffres absents avec tool_unavailable',
  ['roic', 'interest_coverage', 'net_debt_to_ebitda', 'piotroski', 'altman_z'].map((c) => N[c].reasonCode),
  Array(5).fill('tool_unavailable'));
check('la phrase de l’outil muet est relayée telle quelle', N.roic.toolDetail, FX.NVO.body.data.tools.ticker_quality.detail);
check('un outil muet ne fait pas tomber les autres : volatilité et bêta servis', [N.volatility.served, N.beta.served], [true, true]);
check('dirigeants 0,00098 → « 0,10 % »', N.insiders_pct.text, '0,10 %');

console.log('\nRIO.L — cotation en pence, comptes en dollars');
const rio = view('RIO.L');
const R = rows(rio);
check('devise de cotation GBp', rio.quoteCurrency, 'GBp');
// fr-FR sépare les milliers par une espace fine insécable : on la ramène à une espace.
const sp = (s) => s.replace(/\s/g, ' ');
check('cours en pence, code après le montant', sp(R.price.text), '6 150,00 GBp');
check('capitalisation SANS unité à côté d’une sous-unité', R.market_cap.text, '100,03 Md');
check('objectif en pence', sp(R.target_mean.text), '7 692,49 GBp');
check('qualité dans la devise des COMPTES (USD), pas celle de cotation', R.roic.notes[0], 'exercice 2025, comptes en USD');
check('ROIC en FRACTION : 0,1407 → « 14,07 % »', R.roic.text, '14,07 %');
check('Piotroski 3 / 7, et 7 critères évalués sur 9 dit', [R.piotroski.text, R.piotroski.notes.includes('7 critères évalués sur 9')], ['3 / 7', true]);
check('Piotroski : poste manquant nommé', R.piotroski.notes.includes("postes manquants : flux de trésorerie d'exploitation (2025)"), true);
check('bêta contre ^FTSE', R.beta.notes, ['contre ^FTSE, rendements quotidiens']);

console.log('\nTTAN — deux outils muets, un zéro mesuré, plus de 100 %');
const ttan = view('TTAN');
const T = rows(ttan);
check('deux outils muets nommés avec leur statut', ttan.toolsUnavailable.map((t) => [t.key, t.httpStatus]),
  [['ticker_quality', 503], ['ticker_volatility', 404]]);
check('volatilité absente : la phrase servie de l’outil (482 séances sur 1 000)',
  [T.volatility.reasonCode, /482 séances exploitables, 1000 requises/.test(T.volatility.toolDetail ?? '')],
  ['tool_unavailable', true]);
check('PER 12 derniers mois non servi : sa raison', [T.pe_trailing.reasonCode, T.pe_trailing.reasonText],
  ['not_served_by_source', 'Non servi par la source.']);
check('rendement 0,0 : un ZÉRO MESURÉ rendu « 0,00 % », pas un tiret', [T.dividend_yield.served, T.dividend_yield.text], [true, '0,00 %']);
check('institutions 106,60 %, jamais bornées', T.institutions_pct.text, '106,60 %');
check('au-delà de 100 % : la note le dit', T.institutions_pct.notes.length, 1);

console.log('\nF24 — un refus nommé (back #593, shape_version 2) n’est pas une panne');
const FX2 = JSON.parse(readFileSync(join(HERE, 'fixtures', 'tear_sheet_2026_11_27.json'), 'utf-8'));
for (const [symbol, sessions] of [['TTAN', '489'], ['6525.T', '751']]) {
  const v2 = tearSheetView(FX2[symbol].body, ok);
  const vol2 = rows(v2).volatility;
  check(`${symbol} : volatilité refusée, aucun outil « sans réponse »`,
    [vol2.served, vol2.reasonCode, v2.toolsUnavailable], [false, 'out_of_coverage', []]);
  check(`${symbol} : la phrase dit l’historique, pas un code`,
    vol2.reasonText, 'Historique de cours trop court pour ce calcul.');
  check(`${symbol} : le motif chiffré servi suit (${sessions} séances)`,
    new RegExp(`^${sessions} séances exploitables, 1000 requises`).test(vol2.toolDetail ?? ''), true);
}
console.log('\nF96 — l’état de séance traduit littéralement, code inconnu tel quel');
const etat = (k) => rows(tearSheetView(FX2[k].body, ok)).price.notes.find((n) => n.startsWith('état de séance'));
check('TTAN : PREPRE écrit « avant pré-ouverture »', etat('TTAN'), 'état de séance : avant pré-ouverture');
check('6525.T : REGULAR écrit « en séance »', etat('6525.T'), 'état de séance : en séance');
const prixInconnu = JSON.parse(JSON.stringify(FX2.TTAN.body));
prixInconnu.data.rubrics[Object.keys(prixInconnu.data.rubrics).find((r) => prixInconnu.data.rubrics[r].price)].price.market_state = 'HALTED';
check('code inconnu : écrit tel quel', rows(tearSheetView(prixInconnu, ok)).price.notes.find((n) => n.startsWith('état de séance')),
  'état de séance : HALTED');

check('autre chiffre refusé de même : aucune cause inventée', reasonText('out_of_coverage', 'institutions_pct'),
  'Pas disponible pour ce titre : l’outil qui sert ce chiffre ne le couvre pas.');

console.log('\nF67 — un EV/EBITDA retenu sur EBITDA négatif (back #869, shape_version 3)');
const FX3 = JSON.parse(readFileSync(join(HERE, 'fixtures', 'tear_sheet_2026_12_05.json'), 'utf-8'));
const T3 = rows(tearSheetView(FX3.TTAN.body, ok));
check('multiple retenu avec sa raison servie',
  [FX3.TTAN.body.data.shape_version, T3.ev_ebitda.served, T3.ev_ebitda.reasonCode],
  [3, false, 'non_positive_ebitda']);
check('la phrase parle du multiple, pas d’une dette', T3.ev_ebitda.reasonText,
  'Pas de multiple : EBITDA nul ou négatif.');
check('dette nette / EBITDA garde sa phrase', [T3.net_debt_to_ebitda.reasonCode, T3.net_debt_to_ebitda.reasonText],
  ['non_positive_ebitda', 'EBITDA nul ou négatif : rapporter une dette à un EBITDA négatif donnerait un multiple négatif sans signification. Les montants restent affichés.']);

console.log('\nF68 — un P/E vide d’une société en perte (back #872, shape_version 4)');
const FX4 = JSON.parse(readFileSync(join(HERE, 'fixtures', 'tear_sheet_pe_2026_12_05.json'), 'utf-8'));
const T4 = rows(tearSheetView(FX4.TTAN.body, ok));
check('P/E vide avec sa raison servie',
  [FX4.TTAN.body.data.shape_version, T4.pe_trailing.served, T4.pe_trailing.reasonCode],
  [4, false, 'non_positive_earnings']);
check('la phrase dit la perte, sans parler de dette', T4.pe_trailing.reasonText,
  'Pas de multiple : résultat net nul ou négatif.');

console.log('\nF71 — la part des INITIÉS (back #876, shape_version 5)');
const FX5 = JSON.parse(readFileSync(join(HERE, 'fixtures', 'tear_sheet_inities_2026_12_05.json'), 'utf-8'));
const INSIDERS_NOTE =
  'dirigeants, administrateurs et gros actionnaires (aux États-Unis, à partir de 10 % du capital) : ce n’est pas la part des seuls dirigeants';
const E5 = rows(tearSheetView(FX5.EOG.body, ok));
const O5 = rows(tearSheetView(FX5.OXY.body, ok));
check('le libellé dit « initiés »', E5.insiders_pct.label, 'Détenu par les initiés');
check('EOG : servi en POURCENTAGE, 0,285 → « 0,29 % » (et non 28,50 %)',
  [FX5.EOG.body.data.shape_version, FX5.EOG.body.data.rubrics.consensus_ownership.insiders_pct.unit, E5.insiders_pct.text],
  [5, 'percent', '0,29 %']);
check('OXY : 26,807 → « 26,81 % »', O5.insiders_pct.text, '26,81 %');
check('la phrase dit que les gros actionnaires y entrent', [E5.insiders_pct.notes, O5.insiders_pct.notes],
  [[INSIDERS_NOTE], [INSIDERS_NOTE]]);
check('provenance : lue dans les actionnaires', E5.insiders_pct.provenance,
  'ticker_holders · yfinance · data.aggregate.insiders_ownership_pct');
check('une fiche d’avant (profil, sans `nature`) ne reçoit pas la phrase', A.insiders_pct.notes, []);
const withInsiders = (entry) => {
  const data = FX5.EOG.body.data;
  const consensus = { ...data.rubrics.consensus_ownership };
  consensus.insiders_pct = { ...consensus.insiders_pct, ...entry };
  return rows(tearSheetView({ data: { ...data, rubrics: { ...data.rubrics, consensus_ownership: consensus } } }, ok)).insiders_pct;
};
check('nature inconnue : dite telle que servie', withInsiders({ nature: 'autre' }).notes, ['nature servie : autre']);
check('valeur absente : aucune phrase sur ce qu’elle compte', withInsiders({ value: null, unavailable_reason: 'out_of_bounds' }).notes, []);
check('les trois raisons du back ont leur phrase',
  ['not_published_by_source', 'out_of_bounds', 'source_unavailable'].map((c) => reasonText(c, 'insiders_pct')),
  [
    'La source ne publie pas ce chiffre pour ce titre.',
    'La source sert une part impossible (hors de 0 à 100 %) : elle n’est pas reprise.',
    'La source n’a pas répondu pour ce chiffre.',
  ]);

console.log('\nF70 — la volatilité vide d’AIXA.DE : un ajustement dégénéré');
const FX6 = JSON.parse(readFileSync(join(HERE, 'fixtures', 'tear_sheet_volatilite_2026_12_05.json'), 'utf-8'));
const A6 = rows(tearSheetView(FX6['AIXA.DE'].body, ok));
check('volatilité vide avec sa raison servie', [A6.volatility.served, A6.volatility.reasonCode], [false, 'degenerate_fit']);
check('la phrase dit le calcul, ni source muette ni historique court', A6.volatility.reasonText,
  'Le calcul n’a pas trouvé de réglage exploitable sur cet historique : la source a répondu et l’historique est assez long.');
check('aucun symbole grec à l’écran', /\p{Script=Greek}/u.test(A6.volatility.reasonText ?? ''), false);

console.log('\nEOG — un émetteur US, qualité muette sur le poste');
const eog = view('EOG');
const E = rows(eog);
check('21 sur 26', [eog.served, eog.total], [21, 26]);
check('cours en dollars', E.price.text, '$ 155,47');
check('rendement 2,83 %', E.dividend_yield.text, '2,83 %');

console.log('\nÉtats');
check('chargement → pending', tearSheetView(undefined, { isLoading: true }).state, 'pending');
check('erreur → failed', tearSheetView(undefined, { isError: true }).state, 'failed');
check('symbole inconnu : 404 nu servi', [FX.INCONNU.http_status, FX.INCONNU.body.detail], [404, 'Ticker ZZZZQX introuvable']);
check('404 nu (remonté en erreur) → failed', tearSheetView(undefined, { isError: true }).state, 'failed');
check('refus servi → refused, AVANT l’erreur', tearSheetView({ unavailable: true, detail: 'x' }, { isError: true }).state, 'refused');
check('corps sans rubriques → failed', tearSheetView({ source: 'composition', data: {} }, ok).state, 'failed');

console.log('\nUnités, heures, raisons');
check('pourcentage servi', unitPercentText(62.259, 'percent'), '62,26 %');
check('fraction servie', unitPercentText(0.01598, 'fraction'), '1,60 %');
check('sans unité : nombre nu, jamais un % deviné', unitPercentText(0.5, undefined), '0,50');
check('null → tiret', unitPercentText(null, 'percent'), '—');
check('heure non UTC : décalage montré, pas converti', isoTimeText('2026-11-16T10:00:00-05:00'), '16/11/2026 à 10:00 (-05:00)');
check('heure illisible → null', isoTimeText('hier'), null);
check('raison inconnue → null (le code s’affiche)', reasonText('raison_jamais_vue'), null);
check('statut de qualité relayé → libellé', reasonText('missing_inputs'), 'Poste manquant.');

console.log('\nRien n’est perdu, rien n’est inventé');
const servedConcepts = new Set(Object.values(FX['AIXA.DE'].body.data.rubrics).flatMap((r) => Object.keys(r)));
check('chaque concept servi a son libellé', [...servedConcepts].filter((c) => !CONCEPT_LABELS[c]), []);
check('chaque rubrique servie a son libellé', Object.keys(FX['AIXA.DE'].body.data.rubrics).filter((r) => !RUBRIC_LABELS[r]), []);
check('chaque outil servi a son libellé', Object.keys(FX['AIXA.DE'].body.data.tools).filter((t) => !TOOL_LABELS[t]), []);
const unknown = tearSheetView({ data: { ...FX['AIXA.DE'].body.data, rubrics: { mystere: { x: { value: 1 } } } } }, ok);
check('rubrique inconnue : rien à l’écran, pas de clé machine', unknown.rubrics, []);
const allRows = [
  ...['AIXA.DE', 'NVO', 'RIO.L', 'TTAN', 'EOG'].map((k) => view(k)),
  ...['TTAN', '6525.T'].map((k) => tearSheetView(FX2[k].body, ok)),
  tearSheetView(FX3.TTAN.body, ok),
  tearSheetView(FX4.TTAN.body, ok),
  ...['EOG', 'OXY'].map((k) => tearSheetView(FX5[k].body, ok)),
  tearSheetView(FX6['AIXA.DE'].body, ok),
].flatMap((v) => Object.values(rows(v)));
check('aucun chiffre absent sans raison servie', allRows.filter((r) => !r.served && !r.reasonCode).length, 0);
check('chaque raison servie dans la fixture a sa phrase',
  [...new Set(allRows.filter((r) => !r.served && !r.reasonText).map((r) => r.reasonCode))], []);

console.log('\nAucun verdict, aucun recalcul, aucune couleur de jugement');
const stripComments = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/\{\/\*[\s\S]*?\*\/\}/g, '');
const code = SRC.map(stripComments).join('\n');
const JUDGMENT = ['note globale', 'score global', 'signal', 'acheter', 'vendre', 'achat', 'vente', 'attractif', 'cher', 'bon marché', 'sous-évalué', 'surévalué', 'solide', 'fragile', 'alerte', 'danger', 'excellent', 'mauvais'];
check('aucun mot de jugement dans ce qui atteint l’écran',
  JUDGMENT.filter((w) => new RegExp(`(^|[^\\p{L}])${w}([^\\p{L}]|$)`, 'iu').test(code)), []);
check('aucune couleur sémantique, aucun badge de tendance',
  /semantic-(positive|negative|warning)|TrendBadge|TrendingUp|TrendingDown|#[0-9a-fA-F]{3,6}\b/.test(code), false);
check('aucun repli numérique « || 0 » ni « ?? 0 »', /\|\|\s*0\b|\?\?\s*0\b/.test(code), false);
check('aucun bornage (Math.min, clamp)', /Math\.min|clamp/.test(code), false);
check('aucun « volatilité 1 an »', /volatilit[ée] (sur )?(1|un) an/i.test(code.replace(/pas une volatilité réalisée sur un an/g, '')), false);

console.log(`\n${failures === 0 ? 'OK' : 'ÉCHEC'} — ${checks - failures}/${checks} vérifications passent`);
process.exit(failures === 0 ? 0 : 1);
