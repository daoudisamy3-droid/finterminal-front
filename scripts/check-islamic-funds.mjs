/**
 * Vérification du bloc « Présence dans les fonds islamiques US » de l'onglet
 * Halal (R14-2), sur `GET /ticker/{s}/islamic-funds` (back #507, corrigé #510).
 *
 * Entrées :
 *  - `scripts/fixtures/islamic_funds_2026_11_23.json`, sorti de la VRAIE route
 *    du back, application montée dans le processus, vrai `EDGARService`
 *    (contact SEC du poste), ISIN d'une base SQLite d'EXEMPLE en mémoire —
 *    `gen_islamic_funds_2026_11_23.py`.
 *  - `scripts/fixtures/islamic_funds_prod_2026_11_23.json`, le corps de RIO
 *    servi par la PRODUCTION, lu au MCP le même jour.
 *
 * Aucun payload écrit à la main : les cas absents (raison ou sens inconnus,
 * rapport ancien, corps sans liste) sont DÉRIVÉS d'un corps réel par une seule
 * modification nommée.
 *
 *     node scripts/check-islamic-funds.mjs   code de sortie 0 si tout passe, 1 sinon
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import { islamicFundsView } from '../src/utils/islamicFunds.js';
import { formatPercent } from '../src/utils/format.js';
import {
  FORBIDDEN_ISLAMIC_FUNDS_WORDS,
  ISIN_REASONS,
  ISIN_SOURCES,
  ISLAMIC_FUNDS_MEANINGS,
  ROW_REASONS,
} from '../src/components/halal/islamicFundsLabels.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const read = (rel) => readFileSync(join(HERE, '..', rel), 'utf-8');
const FX = JSON.parse(readFileSync(join(HERE, 'fixtures', 'islamic_funds_2026_11_23.json'), 'utf-8'));
const PROD = JSON.parse(readFileSync(join(HERE, 'fixtures', 'islamic_funds_prod_2026_11_23.json'), 'utf-8'));
const clone = (o) => JSON.parse(JSON.stringify(o));
const view = (body) => islamicFundsView(body);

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
section('Les fixtures sont celles qu’on croit');

check('neuf cas et la provenance', Object.keys(FX).filter((k) => !k.startsWith('_')).length, 9);
check('la provenance nomme la vraie route et le contact SEC', ['vraie route', 'contact SEC du poste', 'EXEMPLE'].every((s) => FX._provenance.includes(s)), true);
check('SEC muette : la route entière sort en 503', FX.sec_unavailable._http_status, 503);
check('enveloppe { source, data }', [FX.EOG.source, Array.isArray(FX.EOG.data.funds)], ['sec_nport', true]);
const strip = (body) => body.data.funds;
check('RIO : les sept lignes de la vraie route = celles de PRODUCTION, champ pour champ', strip(FX.RIO), strip(PROD.RIO));
check('RIO : seule la provenance de l’ISIN diffère (pas de clé FMP sur le poste)',
  [FX.RIO.data.isin === PROD.RIO.data.isin, FX.RIO.data.isin_source, PROD.RIO.data.isin_source],
  [true, 'portfolio_entry', 'fmp_profile']);
check('RIO : compteurs identiques à la production',
  [FX.RIO.data.funds_answered, FX.RIO.data.funds_holding], [PROD.RIO.data.funds_answered, PROD.RIO.data.funds_holding]);

// =============================================================================
section('Les quatre états');

check('chargement', islamicFundsView(undefined, { isLoading: true }).state, 'pending');
check('erreur (503)', islamicFundsView(undefined, { isError: true }).state, 'failed');
check('chargement passe avant l’erreur', islamicFundsView(undefined, { isLoading: true, isError: true }).state, 'pending');
const sansListe = clone(FX.EOG);
delete sansListe.data.funds;
check('corps sans liste de fonds', view(sansListe).state, 'malformed');
check('réponse nulle', view(null).state, 'malformed');
check('contenu', view(FX.EOG).state, 'content');

// =============================================================================
section('EOG — deux fonds détenus, le pourcentage tel que déposé');

const eog = view(FX.EOG);
check('sept lignes, ordre servi jamais retrié', eog.funds.map((f) => f.seriesId), FX.EOG.data.funds.map((f) => f.series_id));
check('symboles des fonds', eog.funds.map((f) => f.symbols.join('/')), ['SPUS', 'HLAL', 'UMMA', 'AMAGX/AMIGX', 'AMANX/AMINX', 'AMDWX/AMIDX', 'AMAPX/AMIPX']);
check('tri-état held', eog.funds.map((f) => f.held), [true, true, false, false, false, false, null]);
check('compteurs SERVIS', [eog.fundsHolding, eog.fundsAnswered], [2, 6]);
check('pourcentage servi, jamais multiplié', eog.funds[0].percentOfNetAssets, FX.EOG.data.funds[0].percent_of_net_assets);
check('affiché « 0,20 % » (déjà en pour cent)', formatPercent(eog.funds[0].percentOfNetAssets, { alreadyPercent: true, withSign: false }), '0,20 %');
check('HLAL « 0,20 % » aussi', formatPercent(eog.funds[1].percentOfNetAssets, { alreadyPercent: true, withSign: false }), '0,20 %');
check('unité NS traduite', [eog.funds[0].unitsCode, eog.funds[0].unitsText], ['NS', 'actions']);
check('ligne non détenue : aucun montant', [eog.funds[2].percentOfNetAssets, eog.funds[2].valueUsd, eog.funds[2].balance], [null, null, null]);
check('fonds de sukuk : null + sa raison', [eog.funds[6].held, eog.funds[6].reasonText], [null, ROW_REASONS.no_equities]);
check('date du rapport, date de dépôt, âge servis', [eog.funds[0].reportDate, eog.funds[0].filingDate, eog.funds[0].ageDays], ['2026-08-31', '2026-10-26', 84]);
check('aucun rapport ancien', eog.funds.map((f) => f.stale), [false, false, false, false, false, false, false]);
check('chaque ligne garde son lien servi', eog.funds.every((f, i) => f.url === FX.EOG.data.funds[i].url), true);
check('clés distinctes', new Set(eog.funds.map((f) => f.key)).size, 7);
check('sens servi traduit', eog.meaningText, ISLAMIC_FUNDS_MEANINGS.held_by_the_fund_at_its_report_date_not_a_compliance_verdict);
check('ISIN et sa provenance', [eog.isin, eog.isinSourceText, eog.isinReasonText], ['US26875P1012', ISIN_SOURCES.portfolio_entry, null]);

// =============================================================================
section('RIO, NVO, AIXA.DE — aucune gate US, un zéro mesuré');

const rioProd = view(PROD.RIO);
check('RIO (production) : détenu par Amana Developing World seul', rioProd.funds.filter((f) => f.held === true).map((f) => f.symbols.join('/')), ['AMDWX/AMIDX']);
check('RIO : 3,69 % de l’actif net, 7 687 500 $, 75 000 actions',
  [formatPercent(rioProd.funds[5].percentOfNetAssets, { alreadyPercent: true, withSign: false }), rioProd.funds[5].valueUsd, rioProd.funds[5].balance],
  ['3,69 %', 7687500, 75000]);
check('RIO (production) : ISIN du profil', rioProd.isinSourceText, ISIN_SOURCES.fmp_profile);
const nvo = view(FX.NVO);
check('NVO : 0 fonds sur 6, un zéro mesuré', [nvo.fundsHolding, nvo.fundsAnswered], [0, 6]);
check('NVO : six « non détenu », jamais une raison', nvo.funds.slice(0, 6).map((f) => [f.held, f.reasonCode]), Array(6).fill([false, null]));
const aixa = view(FX['AIXA.DE']);
check('AIXA.DE : servi, ISIN saisi au portefeuille', [aixa.state, aixa.isin, aixa.isinSourceCode], ['content', 'DE000A0WMPJ6', 'portfolio_entry']);

// =============================================================================
section('Sans ISIN sûr : rien n’est rapproché, la raison est dite');

for (const [k, code] of [['VOXR', 'isin_conflict'], ['ZZZZQ', 'isin_unknown'], ['ZZZZQ_store_unreachable', 'portfolio_store_unreachable']]) {
  const v = view(FX[k]);
  check(`${k} : raison d’ISIN traduite`, [v.isin, v.isinReasonCode, v.isinReasonText], [null, code, ISIN_REASONS[code]]);
  check(`${k} : aucune ligne détenue ni non détenue`, v.funds.map((f) => f.held), Array(7).fill(null));
  check(`${k} : chaque ligne porte sa raison`, v.funds.map((f) => f.reasonText), [...Array(6).fill(ROW_REASONS[code]), ROW_REASONS.no_equities]);
  check(`${k} : 0 fonds a répondu (servi)`, v.fundsAnswered, 0);
}
check('trois raisons d’ISIN, trois phrases distinctes', new Set(Object.values(ISIN_REASONS)).size, 3);
check('six raisons de ligne traduites (les cinq du service et celle de la route)', Object.keys(ROW_REASONS).sort(), [
  'document_unreadable', 'isin_conflict', 'isin_unknown', 'no_equities', 'no_public_nport', 'portfolio_store_unreachable',
]);

// =============================================================================
section('Cas dérivés d’un corps réel');

const ancien = clone(FX.EOG);
ancien.data.funds[0].stale = true;
ancien.data.funds[0].age_days = 160;
check('rapport ancien : signalé, l’âge servi', [view(ancien).funds[0].stale, view(ancien).funds[0].ageDays], [true, 160]);
const staleTexte = clone(FX.EOG);
staleTexte.data.funds[0].stale = 'true';
check('stale non booléen : null, n’affirme rien', view(staleTexte).funds[0].stale, null);
const heldTexte = clone(FX.EOG);
heldTexte.data.funds[0].held = 'true';
check('held non booléen : null, jamais « détenu »', view(heldTexte).funds[0].held, null);
const raison = clone(FX.EOG);
raison.data.funds[2].held = null;
raison.data.funds[2].held_unavailable_reason = 'raison_future';
check('raison de ligne inconnue : son code, aucune phrase', [view(raison).funds[2].reasonCode, view(raison).funds[2].reasonText], ['raison_future', null]);
const illisible = clone(FX.EOG);
Object.assign(illisible.data.funds[2], { held: null, held_unavailable_reason: 'document_unreadable', report_date: null, age_days: null, stale: null });
const il = view(illisible).funds[2];
check('rapport illisible : raison dite, aucune date inventée', [il.reasonText, il.reportDate, il.ageDays, il.stale], [ROW_REASONS.document_unreadable, null, null, null]);
const sens = clone(FX.EOG);
sens.data.meaning = 'sens_futur';
check('sens inconnu : son code, aucune phrase', [view(sens).meaningCode, view(sens).meaningText], ['sens_futur', null]);
const unites = clone(FX.EOG);
unites.data.funds[0].units = 'PA';
check('unité inconnue : son code, aucune traduction', [view(unites).funds[0].unitsCode, view(unites).funds[0].unitsText], ['PA', null]);
const nonResolus = clone(FX.EOG);
nonResolus.data.unresolved_symbols = ['UMMA'];
check('symboles non résolus servis', view(nonResolus).unresolved, ['UMMA']);
const pctFantome = clone(FX.NVO);
pctFantome.data.funds[0].percent_of_net_assets = 1.5;
check('un pourcentage sur une ligne NON détenue n’est jamais lu', view(pctFantome).funds[0].percentOfNetAssets, null);

// =============================================================================
section('Le code ne juge pas, ne recompte pas, ne multiplie pas');

const SRC = ['src/components/halal/IslamicFundsCard.jsx', 'src/utils/islamicFunds.js', 'src/components/halal/islamicFundsLabels.js'];
const stripComments = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/\{\/\*[\s\S]*?\*\/\}/g, '');
const code = SRC.map((f) => stripComments(read(f))).join('\n');
const codeSansListe = code.replace(/export const FORBIDDEN_ISLAMIC_FUNDS_WORDS = \[[\s\S]*?\];/, '').toLowerCase();
for (const w of FORBIDDEN_ISLAMIC_FUNDS_WORDS) {
  check(`mot interdit absent : « ${w} »`, codeSansListe.includes(w), false);
}
check('aucun recomptage des fonds (filter/reduce sur held)', /held\s*===\s*true\)\.length|reduce\(/.test(code), false);
check('aucune multiplication du pourcentage', /percent\w*\s*\*|\*\s*100/.test(code), false);
check('aucun tri des lignes', /\.sort\(/.test(code), false);
check('aucun repli d’un compteur sur 0', /(funds_answered|funds_holding|fundsAnswered|fundsHolding)\s*(\?\?|\|\|)\s*0/.test(code), false);
check('aucun seuil d’âge recopié du back', /\b150\b/.test(code), false);
check('aucune couleur sémantique, icône de validation ni flèche', /semantic-(positive|negative|warning)|TrendBadge|TrendingUp|TrendingDown|ShieldCheck|CheckCircle|BadgeCheck|#[0-9a-f]{3,6}\b/i.test(code), false);
check('aucun `Boolean(` sur un tri-état', /Boolean\(/.test(code), false);

// =============================================================================
section('Branchement');

// F4-a : la carte du certificateur est passée dans le bloc « Statut halal » de
// la Vue d'ensemble. « Sous la carte du certificateur » se lit donc désormais
// dans l'ordre des écrans de la Synthèse (Vue d'ensemble PUIS Halal), et la
// carte du certificateur n'est plus montée qu'une fois.
const tab = read('src/pages/ticker-tabs/HalalTab.jsx');
const overview = read('src/pages/ticker-tabs/OverviewTab.jsx');
const manifestSrc = read('src/navigation/manifest.js');
check('IslamicFundsCard importée et rendue sous la carte du certificateur',
  [
    /import IslamicFundsCard/.test(tab),
    /<IslamicFundsCard symbol=\{upperSymbol\} \/>/.test(tab),
    /<HalalStatusCard symbol=\{upperSymbol\} framed \/>/.test(overview),
    manifestSrc.includes("screens: [tick('overview'), tick('halal')]"),
    /<HalalStatusCard/.test(tab),
  ],
  [true, true, true, true, false]);
const api = read('src/lib/api.js');
check('famille déclarée', /ISLAMIC_FUNDS: 'islamic-funds'/.test(api), true);
const manifest = read('src/navigation/manifest.js');
check('route déclarée au manifeste', manifest.includes('get(`${T}/islamic-funds`)'), true);

console.log(`\n${checks - failures}/${checks} vérifications passées`);
process.exit(failures === 0 ? 0 : 1);
