/**
 * Vérification du bloc « Prime de terme à 10 ans » de la section « Courbe des
 * taux » (R58-2 ; ligne `term_premium_10y` du groupe `rates` de
 * `/macro/us/extended`, back `#373`, note corrigée par D21).
 *
 * Entrées :
 * - `scripts/fixtures/macro_term_premium_2026_11_18.json`, sorti de la VRAIE
 *   route `macro_extended` du back avec le VRAI `FredClient` (seul l'appel HTTP
 *   est remplacé par l'export public `fredgraph.csv`, le poste n'ayant pas de
 *   clé FRED), produit par `gen_macro_term_premium_2026_11_18.py` ;
 * - `scripts/fixtures/macro_term_premium_prod_2026_11_18.json`, la ligne servie
 *   en production, lue au MCP le même jour.
 *
 * Les cas sans corps réel (clé absente d'un serveur d'avant `#373`, note
 * absente, raison inconnue, corps illisible) sont DÉRIVÉS d'un corps réel par
 * une seule modification nommée.
 *
 *     node scripts/check-macro-term-premium.mjs   code de sortie 0 si tout passe, 1 sinon
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import { termPremiumView } from '../src/utils/macroTermPremium.js';
import {
  FORBIDDEN_TERM_PREMIUM_WORDS,
  TERM_PREMIUM_BADGE,
  TERM_PREMIUM_NOTE_MISSING,
  TERM_PREMIUM_STATES,
} from '../src/components/macro/termPremiumLabels.js';
import { SECTION_INDICATORS, UNAVAILABLE_REASONS } from '../src/components/macro/extendedLabels.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const read = (rel) => readFileSync(join(HERE, '..', rel), 'utf-8');
const FX = JSON.parse(readFileSync(join(HERE, 'fixtures', 'macro_term_premium_2026_11_18.json'), 'utf-8'));
const PROD = JSON.parse(readFileSync(join(HERE, 'fixtures', 'macro_term_premium_prod_2026_11_18.json'), 'utf-8'));
const clone = (o) => JSON.parse(JSON.stringify(o));

let failures = 0;
let checks = 0;
function check(label, actual, expected) {
  checks += 1;
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) failures += 1;
  console.log(`${ok ? '  ok  ' : ' FAIL '} ${label}${ok ? '' : `\n         attendu ${JSON.stringify(expected)}\n         obtenu  ${JSON.stringify(actual)}`}`);
}
const section = (t) => console.log(`\n=== ${t}`);

// =============================================================================
section('La fixture est celle qu’on croit, et elle égale la production');

const L = FX.latest;
const TP = L.data.rates.indicators.term_premium_10y;
check('19 séries lues, dont THREEFYTP10', [FX.series_read.length, FX.series_read.includes('THREEFYTP10')], [19, true]);
check('route : source FRED, groupe ok', [L.source, L.data.rates.status], ['fred', 'ok']);
check('0,9864 % au 13/11/2026', [TP.value, TP.date, TP.unit], [0.9864, '2026-11-13', 'percent']);
check('série THREEFYTP10, quotidienne, échantillonnée à la semaine', [TP.series_id, TP.frequency, TP.history_sampling], ['THREEFYTP10', 'daily', 'weekly_last']);
check('53 points d’historique', TP.history_12mo.length, 53);
check('la ligne de la vraie route = la ligne servie en production', TP, PROD.term_premium_10y);
check('la note servie est la note corrigée par D21 (nomme THREEFY10)', TP.note.includes('THREEFY10'), true);
check('… et plus l’ancienne phrase de #373', TP.note.includes('Elle suit le rendement du Trésor'), false);

// =============================================================================
section('Contenu : la note avant le chiffre, rien de recalculé');

const v = termPremiumView(L);
check('état ok', v.state, 'ok');
check('note rendue VERBATIM', v.note, TP.note);
check('badge posé parce que la note est servie', v.badge, TERM_PREMIUM_BADGE);
check('aucune phrase de note manquante', v.noteMissing, null);
check('libellé servi gardé en entier', v.indicator.fullLabel, 'Prime de terme du Trésor US à 10 ans (modèle Kim-Wright)');
check('valeur : 0,99 %', v.indicator.valueText, '0,99 %');
check('date de l’observation, pas l’heure de lecture', v.indicator.dateText, '13/11/2026');
check('publication quotidienne', v.indicator.frequencyText, 'quotidienne');
check(
  'variations en POINTS (change_*_pct null), signées',
  v.indicator.changes.map((c) => [c.label, c.text]),
  [['3 mois', '+0,16 pt'], ['6 mois', '+0,24 pt'], ['1 an', '+0,49 pt']]
);
check('les variations sont celles servies (pas recalculées)', v.indicator.changes.map((c) => c.isPoints), [true, true, true]);
check('légende : jamais « quotidien »', v.indicator.historyLegend, '12 mois · dernier point de chaque semaine');
check('historique entier, ordre servi', v.indicator.history.map((p) => p.date), TP.history_12mo.map((p) => p.date));
check('source et cache de l’enveloppe', [v.source, v.cached], ['fred', false]);
check('même vue sur le corps de production', termPremiumView({ source: 'fred', cached: false, data: { rates: { status: 'ok', indicators: { term_premium_10y: PROD.term_premium_10y } } } }).indicator.valueText, '0,99 %');

// =============================================================================
section('Absences : chacune sa phrase, aucune ne retire les taux directeurs');

const down = termPremiumView(FX.term_premium_down);
check('série muette : groupe partial par la vraie route', FX.term_premium_down.data.rates.status, 'partial');
check('… les 18 autres séries restent servies', Object.values(FX.term_premium_down.data.rates.indicators).filter((x) => x !== null).length, 18);
check('… phrase « series_down »', [down.state, down.message], ['series_down', TERM_PREMIUM_STATES.series_down]);

const km = termPremiumView(FX.fred_key_missing);
check('clé FRED absente côté back : source none, groupe unavailable', [FX.fred_key_missing.source, FX.fred_key_missing.data.rates.status], ['none', 'unavailable']);
check('… phrase servie de la raison', [km.state, km.message], ['unavailable', UNAVAILABLE_REASONS.fred_key_missing]);

const unk = clone(FX.fred_key_missing);
unk.data.rates.unavailable_reason = 'raison_future';
const uk = termPremiumView(unk);
check('raison inconnue : code gardé, aucune phrase inventée', [uk.reason, uk.message], ['raison_future', null]);

const old = clone(L);
delete old.data.rates.indicators.term_premium_10y;
check('serveur d’avant #373 (clé absente) ≠ série muette', termPremiumView(old).state, 'not_served');

const noNote = clone(L);
delete noNote.data.rates.indicators.term_premium_10y.note;
const nn = termPremiumView(noNote);
check('note absente : ni badge ni note inventée, la phrase le dit', [nn.state, nn.note, nn.badge, nn.noteMissing], ['ok', null, null, TERM_PREMIUM_NOTE_MISSING]);

check('corps sans groupe → malformed', termPremiumView({ source: 'fred', data: {} }).state, 'malformed');
check('rien du tout → malformed', termPremiumView(null).state, 'malformed');

const zero = clone(L);
zero.data.rates.indicators.term_premium_10y.value = 0;
check('un zéro mesuré reste un zéro', termPremiumView(zero).indicator.valueText, '0,00 %');
const neg = clone(L);
neg.data.rates.indicators.term_premium_10y.value = -0.5363;
check('une prime négative s’écrit négative (aucune borne)', termPremiumView(neg).indicator.valueText, '-0,54 %');

// =============================================================================
section('Page : aucune requête de plus, la note AVANT le chiffre');

check('la prime n’entre pas dans la grille de tuiles (qui dirait « historique limité »)', SECTION_INDICATORS.courbe.includes('term_premium_10y'), false);
const curveSrc = read('src/components/macro/CurveSection.jsx');
check('le bloc reçoit la requête `rates` de la section', curveSrc.includes('<TermPremiumBlock query={ratesQuery} />'), true);
check('la section n’ouvre que ses deux requêtes', (curveSrc.match(/use(MacroCurve|MacroExtendedGroup)\(/g) || []).length, 2);
const comp = read('src/components/macro/TermPremiumBlock.jsx');
check('aucun hook de données dans le bloc', /use(Query|Macro\w*)\(/.test(comp), false);
check('la note est rendue AVANT la valeur', comp.indexOf('{note ?? noteMissing}') < comp.indexOf('{indicator.valueText}'), true);
check('… et AVANT l’historique', comp.indexOf('{note ?? noteMissing}') < comp.indexOf('<Sparkline'), true);
check('le badge est rendu AVANT la valeur', comp.indexOf('{badge}') < comp.indexOf('{indicator.valueText}'), true);

// =============================================================================
section('Aucun verdict, aucune couleur de sens, aucun calcul');

const stripComments = (src) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/\{\s*\/\*[\s\S]*?\*\/\s*\}/g, '');
const labelsSrc = read('src/components/macro/termPremiumLabels.js').replace(/export const FORBIDDEN_TERM_PREMIUM_WORDS = \[[\s\S]*?\];/, '');
const FILES = {
  'termPremiumLabels.js': labelsSrc,
  'macroTermPremium.js': read('src/utils/macroTermPremium.js'),
  'TermPremiumBlock.jsx': comp,
};
const wordRe = (w) => new RegExp(`(?<![\\p{L}])${w}(?![\\p{L}])`, 'iu');
// Contrôle du contrôle : une regex accentuée qui ne trouve rien en silence
// passerait pour un succès.
check('témoin positif accentué', wordRe('prévision').test('une prévision ici'), true);
check('témoin négatif (frontière de mot)', wordRe('cher').test('afficherait'), false);
check('la liste contient des mots accentués', FORBIDDEN_TERM_PREMIUM_WORDS.some((x) => /[éèà]/.test(x)), true);
for (const [name, src] of Object.entries(FILES)) {
  const code = stripComments(src);
  check(`${name} : aucun mot de jugement`, FORBIDDEN_TERM_PREMIUM_WORDS.filter((x) => wordRe(x).test(code)), []);
  check(`${name} : aucune teinte de gain ou de perte`, /semantic-(positive|negative)|greenStrong|redStrong|pnlTextHex|heatmapColors|TrendingUp|TrendingDown|TrendBadge/.test(code), false);
  check(`${name} : aucune couleur littérale hexadécimale`, /#[0-9a-fA-F]{3,8}\b/.test(code), false);
}
check('la note servie ne porte aucun mot de jugement', FORBIDDEN_TERM_PREMIUM_WORDS.filter((x) => wordRe(x).test(TP.note)), []);
const logic = stripComments(FILES['macroTermPremium.js'] + FILES['TermPremiumBlock.jsx']);
check('aucun écart recalculé au 10 ans observé', /treasury_10y|DGS10|THREEFY10\b/.test(logic), false);
check('aucune soustraction de champs servis', /(value|change_\w+)\s*-\s*[\w(]/.test(logic), false);
check('… témoin : la garde voit une soustraction', /(value|change_\w+)\s*-\s*[\w(]/.test('a.value - b.value'), true);
check('aucun tri, aucune borne', /\.sort\(|Math\.min|Math\.max|clamp/.test(logic), false);

// =============================================================================
section('Déclaration');
const pkg = JSON.parse(read('package.json'));
check('check:macro-term-premium déclaré dans package.json', pkg.scripts['check:macro-term-premium'], 'node scripts/check-macro-term-premium.mjs');

console.log(`\n${failures === 0 ? 'TOUT PASSE' : `${failures} ÉCHEC(S)`} — ${checks} vérifications`);
process.exit(failures === 0 ? 0 : 1);
