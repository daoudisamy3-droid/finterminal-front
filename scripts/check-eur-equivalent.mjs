/**
 * Vérification de R8-2 — l'équivalent en euro au cours du jour, sous chaque
 * montant de l'historique long (onglet Fondamentaux).
 *
 * ## LE CONTRAT (back #273, arbitrage #266 tranché par Daoudi le 2026-11-16)
 *
 * Le montant reste dans la devise publiée ; l'écran ajoute « (≈ x €) », au
 * cours actuel, indicatif, avec le taux, la source et l'heure. Le back sert un
 * TAUX à côté de `data` (`eur_equivalent.rate`, euros pour UNE unité de
 * `data.currency`) et la liste des unités où il s'applique — jamais un nombre
 * d'actions. Trois refus nommés : `amount_in_eur`, `amount_currency_unknown`,
 * `fx_unavailable`.
 *
 * ## ENTRÉES
 *
 *   fundamentals_long_eur_2026_11_16.json  — sortie de la VRAIE route
 *       `get_fundamentals_long` avec les vrais YFinanceService, FXService et
 *       EcbClient (réseau réel) : NOVO-B.CO (DKK), 6525.T (JPY), RIO.L
 *       (cotation GBp, comptes USD), AIXA.DE (euro), 2330.TW (TWD), symbole
 *       inconnu ; pannes simulées et nommées (spot muet → BCE, aucun service
 *       → `fx_unavailable`) ; deux blocs de la vraie fonction
 *       `build_eur_equivalent` (spot de huit jours, devise absente) —
 *       `gen_fundamentals_long_eur_2026_11_16.py`.
 *   fundamentals_long_eur_prod_2026_11_16.json — extrait du corps de
 *       production de NVO (chemin SEC) lu par le MCP.
 *
 *     node scripts/check-eur-equivalent.mjs
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import { extractFundamentalsLong } from '../src/utils/tickerData.js';
import {
  eurEquivalentView,
  eurAmount,
  eurEquivalentText,
  eurRateLine,
  asOfText,
  formatRate,
  EUR_UNAVAILABLE_LABELS,
  SPOT_REASON_LABELS,
} from '../src/utils/eurEquivalent.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const load = (f) => JSON.parse(readFileSync(join(HERE, 'fixtures', f), 'utf-8'));
const FIX = load('fundamentals_long_eur_2026_11_16.json');
const PROD = load('fundamentals_long_eur_prod_2026_11_16.json');
const read = (...p) => readFileSync(join(HERE, '..', ...p), 'utf-8');
const strip = (src) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\{\/\*[\s\S]*?\*\/\}/g, '').replace(/^\s*\/\/.*$/gm, '');

let failures = 0;
let checks = 0;

function check(label, actual, expected) {
  checks += 1;
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) failures += 1;
  console.log(`${ok ? 'OK ' : 'KO '} ${label}`);
  if (!ok) {
    console.log(`     attendu : ${JSON.stringify(expected)}`);
    console.log(`     obtenu  : ${JSON.stringify(actual)}`);
  }
}

const long = (body) => extractFundamentalsLong(body);
const cell = (d, key, year) => {
  const c = d.concepts.find((x) => x.key === key);
  return eurEquivalentText(c?.byYear[year]?.value ?? null, c?.unit, d.eurEquivalent);
};

// 1. Taux du jour servi : NOVO-B.CO, couronne danoise, spot Yahoo.
{
  const d = long(FIX['NOVO-B.CO']);
  const v = d.eurEquivalent;
  check('NOVO-B.CO : le taux est servi', [v.served, v.available], [true, true]);
  check('NOVO-B.CO : taux lu tel quel, jamais recalculé depuis `quoted`', v.rate, FIX['NOVO-B.CO'].eur_equivalent.rate);
  check('NOVO-B.CO : chiffre d’affaires 2025 (309 064 M DKK)', cell(d, 'revenues', 2025), '(≈ 41,35 Md €)');
  check('NOVO-B.CO : BPA dilué 2025 (23,03 DKK) — unité par action couverte', cell(d, 'eps_diluted', 2025), '(≈ 3,08 €)');
  check('NOVO-B.CO : un nombre d’actions n’est JAMAIS converti', cell(d, 'shares_outstanding_end', 2025), null);
  check(
    'NOVO-B.CO : la ligne porte le taux dans les deux sens, la source, la paire et l’heure',
    eurRateLine(v),
    '1 DKK = 0,133777 € (1 € = 7,4751 DKK) — cours de change Yahoo EURDKK=X, 16/11/2026 16:52 UTC'
  );
  check('NOVO-B.CO : aucune raison de repli', v.spotReasonText, null);
}

// 2. Le yen garde ses chiffres significatifs, et le BPA sous l'euro aussi.
{
  const d = long(FIX['6525.T']);
  check('6525.T : un taux de 0,0057 n’est pas arrondi à 0,01', formatRate(d.eurEquivalent.rate), '0,00569139');
  check('6525.T : chiffre d’affaires 2026', cell(d, 'revenues', 2026), '(≈ 1,34 Md €)');
  check('6525.T : BPA 2026 sous l’euro', cell(d, 'eps_diluted', 2026), '(≈ 0,73 €)');
}

// 3. RIO.L : le taux est celui des COMPTES (USD), jamais celui de la cotation (GBp).
{
  const d = long(FIX['RIO.L']);
  const v = d.eurEquivalent;
  check('RIO.L : comptes en USD', d.currency, 'USD');
  check('RIO.L : le taux porte sur l’USD, pas sur le GBp de cotation', [v.amountCurrency, v.rateCurrency, v.quotedOn], ['USD', 'USD', 'EURUSD=X']);
  check('RIO.L : pas de facteur de sous-unité sur des comptes en dollars', v.minorUnitFactor, null);
  check('RIO.L : chiffre d’affaires 2025', cell(d, 'revenues', 2025), '(≈ 52,35 Md €)');
}

// 4. Comptes en euro : un refus nommé, aucun équivalent ajouté.
{
  const d = long(FIX['AIXA.DE']);
  const v = d.eurEquivalent;
  check('AIXA.DE : refus `amount_in_eur`', [v.served, v.available, v.reason], [true, false, 'amount_in_eur']);
  check('AIXA.DE : aucune parenthèse sous un montant déjà en euro', cell(d, 'revenues', 2025), null);
  check('AIXA.DE : la phrase dit pourquoi', v.reasonText, EUR_UNAVAILABLE_LABELS.amount_in_eur);
}

// 5. TWD : mesuré servi au spot le 2026-11-16, contrairement au relevé de R8-1.
{
  const v = long(FIX['2330.TW']).eurEquivalent;
  check('2330.TW : spot TWD servi ce jour-là (le relevé de R8-1 n’en avait pas)', [v.available, v.source], [true, 'yahoo_spot']);
}

// 6. Repli BCE : la source change, l'heure devient une date, la raison est dite.
for (const [key, reason] of [['spot_down:NOVO-B.CO', 'spot_unavailable'], ['spot_stale:NOVO-B.CO', 'spot_stale']]) {
  const v = long(FIX[key]).eurEquivalent;
  check(`${key} : source BCE`, [v.source, v.quotedOn], ['ecb_reference_rate', 'EXR.D.DKK.EUR.SP00.A']);
  check(`${key} : raison du repli servie`, v.spotUnavailableReason, reason);
  check(`${key} : raison du repli traduite`, v.spotReasonText, SPOT_REASON_LABELS[reason]);
  check(`${key} : un fixing est daté du jour, sans heure inventée`, v.asOfText, '16/11/2026');
}

// 7. Les deux autres refus servis.
for (const [key, reason] of [['no_fx:NOVO-B.CO', 'fx_unavailable'], ['currency_unknown:NOVO-B.CO', 'amount_currency_unknown']]) {
  const d = long(FIX[key]);
  check(`${key} : refus nommé`, [d.eurEquivalent.available, d.eurEquivalent.reason], [false, reason]);
  check(`${key} : la phrase vient de la table`, d.eurEquivalent.reasonText, EUR_UNAVAILABLE_LABELS[reason]);
  check(`${key} : les comptes restent servis`, d.concepts.find((c) => c.key === 'revenues').byYear[2025].value, 309064000000);
  check(`${key} : aucun équivalent fabriqué`, cell(d, 'revenues', 2025), null);
}
check('fx_unavailable : la phrase dit qu’aucun taux croisé n’est fabriqué', /aucun taux croisé/.test(EUR_UNAVAILABLE_LABELS.fx_unavailable), true);

// 8. Symbole inconnu : un 404 nu, que `fetchTickerData` laisse lever (pas `out_of_coverage`).
check('ZZZQEXEMPLE.DE : 404 sans marqueur de couverture', [FIX['ZZZQEXEMPLE.DE']._http_status, FIX['ZZZQEXEMPLE.DE'].error ?? null], [404, null]);

// 9. Production, chemin SEC : NVO lu au MCP.
{
  const d = long(PROD.NVO);
  check('production NVO : même chiffre d’affaires converti que NOVO-B.CO', cell(d, 'revenues', 2025), '(≈ 41,35 Md €)');
  check('production NVO : BPA dilué', cell(d, 'eps_diluted', 2025), '(≈ 3,08 €)');
  check('production NVO : actions non converties', cell(d, 'shares_outstanding_end', 2025), null);
  check('production NVO : heure servie, sans conversion de fuseau', d.eurEquivalent.asOfText, '16/11/2026 16:51 UTC');
}

// 10. Les bords du lecteur.
check('corps antérieur à #273 (clé absente) : rien à l’écran', eurEquivalentView({ source: 'edgar', data: {} }), { served: false });
check('raison inconnue : son code est gardé, aucune phrase inventée', eurEquivalentView({ eur_equivalent: null, eur_equivalent_unavailable_reason: 'xyz' }).reasonText, null);
check('taux nul ou négatif : jamais appliqué', eurEquivalentView({ eur_equivalent: { rate: 0, applies_to_units: ['DKK'] } }).available, false);
{
  const v = eurEquivalentView(FIX['NOVO-B.CO']);
  check('valeur absente : pas d’équivalent (null n’est pas 0)', eurAmount(null, 'DKK', v), null);
  check('zéro publié : son équivalent est zéro', eurAmount(0, 'DKK', v), 0);
  check('unité absente de `applies_to_units` : pas d’équivalent', eurAmount(100, 'USD', v), null);
}
check('heure avec décalage non nul : décalage dit, jamais converti', asOfText('2026-11-16T17:52:00+01:00'), '16/11/2026 17:52 UTC+01:00');

// 11. Le code servi.
const UTIL = strip(read('src', 'utils', 'eurEquivalent.js'));
const NOTE = strip(read('src', 'components', 'fundamentals', 'EurEquivalentNote.jsx'));
const TABLE = strip(read('src', 'components', 'fundamentals', 'LongHistoryTable.jsx'));
const TAB = strip(read('src', 'pages', 'ticker-tabs', 'FundamentalsTab.jsx'));
check('le lecteur n’inverse jamais `quoted` pour fabriquer un taux', /1\s*\/\s*(view\.|block\.)?quoted/.test(UTIL), false);
check('aucun taux croisé par le dollar dans le lecteur', /USD/.test(UTIL), false);
check('la table pose l’équivalent SOUS le montant, pas à sa place', TABLE.includes('{formatCell(concept, point)}') && TABLE.includes('eurEquivalentText('), true);
check('la note est montée dans la section de l’historique long', TAB.includes('<EurEquivalentNote view={data.eurEquivalent} />'), true);
check('la note dit que le taux du jour n’est pas le cours de l’époque', NOTE.includes('ce n’est pas') && NOTE.includes('le cours de l’époque'), true);
check('aucune couleur sémantique dans la note', /semantic-(positive|negative)/.test(NOTE), false);

console.log(`\n${checks - failures}/${checks} vérifications passent`);
if (failures > 0) {
  console.log(`${failures} échec(s)`);
  process.exit(1);
}
