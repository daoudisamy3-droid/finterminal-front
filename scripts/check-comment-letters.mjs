/**
 * Vérification du bloc « Lettres de commentaires de la SEC » de l'onglet
 * Qualité (R39-2), sur `GET /ticker/{s}/comment-letters` (back #350).
 *
 * Entrées :
 *  - `scripts/fixtures/comment_letters_2026_11_23.json`, sorti de la VRAIE route
 *    du back, application montée dans le processus, vrai `EDGARService`
 *    (contact SEC du poste) — `gen_comment_letters_2026_11_23.py`.
 *  - `scripts/fixtures/comment_letters_prod_2026_11_23.json`, le corps d'EOG
 *    servi par la PRODUCTION, lu au MCP le même jour.
 *
 * Aucun payload écrit à la main : les cas absents (index complet, index
 * illisible, forme inconnue, comptes absents) sont DÉRIVÉS d'un corps réel par
 * une seule modification nommée.
 *
 *     node scripts/check-comment-letters.mjs   code de sortie 0 si tout passe, 1 sinon
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import { commentLettersView } from '../src/utils/commentLetters.js';
import {
  COMPLETE_NOTE,
  EMPTY_WINDOW,
  FORBIDDEN_LETTERS_WORDS,
  FORM_LABELS,
  INCOMPLETE_NOTE,
} from '../src/components/quality/commentLettersLabels.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const read = (rel) => readFileSync(join(HERE, '..', rel), 'utf-8');
const FX = JSON.parse(readFileSync(join(HERE, 'fixtures', 'comment_letters_2026_11_23.json'), 'utf-8'));
const PROD = JSON.parse(readFileSync(join(HERE, 'fixtures', 'comment_letters_prod_2026_11_23.json'), 'utf-8'));
const clone = (o) => JSON.parse(JSON.stringify(o));
const view = (body) => commentLettersView(body);

// Ce que `fetchTickerData` rend sur un 404 `out_of_coverage` (lib/api.js).
const asFetched = (body) => ({ unavailable: true, detail: body.detail ?? null, symbol: body.symbol ?? null });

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

check('six cas et la provenance', Object.keys(FX).filter((k) => !k.startsWith('_')).length, 6);
check('la provenance nomme la vraie route et le contact SEC', ['vraie route', 'contact SEC du poste'].every((s) => FX._provenance.includes(s)), true);
check('enveloppe { source, data }', [FX.EOG.source, Array.isArray(FX.EOG.data.letters)], ['edgar', true]);
check('EOG : les 17 lignes de la vraie route = celles de PRODUCTION, champ pour champ', FX.EOG.data.letters, PROD.EOG.data.letters);
check('EOG : comptes et fenêtre identiques à la production',
  [FX.EOG.data.counts, FX.EOG.data.window], [PROD.EOG.data.counts, PROD.EOG.data.window]);
check('AIXA.DE : 404 out_of_coverage', [FX['AIXA.DE']._http_status, FX['AIXA.DE'].error], [404, 'out_of_coverage']);
check('ZZZZQ : 404 nu (symbole inconnu), pas un refus de couverture', [FX.ZZZZQ._http_status, FX.ZZZZQ.error ?? null], [404, null]);

// =============================================================================
section('Les cinq états');

check('chargement', commentLettersView(undefined, { isLoading: true }).state, 'pending');
check('erreur (404 nu, SEC muette)', commentLettersView(undefined, { isError: true }).state, 'failed');
check('chargement passe avant l’erreur', commentLettersView(undefined, { isLoading: true, isError: true }).state, 'pending');
const refus = view(asFetched(FX['AIXA.DE']));
check('hors US : refus, avec la phrase du serveur', [refus.state, refus.detail], ['refused', FX['AIXA.DE'].detail]);
check('le refus passe avant l’erreur', commentLettersView(asFetched(FX['AIXA.DE']), { isError: true }).state, 'refused');
const sansListe = clone(FX.EOG);
delete sansListe.data.letters;
check('corps sans liste', view(sansListe).state, 'malformed');
check('réponse nulle', view(null).state, 'malformed');
check('contenu', view(FX.EOG).state, 'content');

// =============================================================================
section('EOG — des lignes, dans l’ordre servi');

const eog = view(PROD.EOG);
check('17 lignes, ordre servi jamais retrié', eog.letters.map((l) => l.accession), PROD.EOG.data.letters.map((l) => l.accession_number));
check('première ligne : lettre de la SEC du 30/09/2022', [eog.letters[0].filingDate, eog.letters[0].formLabel], ['2022-09-30', FORM_LABELS.UPLOAD]);
check('comptes SERVIS 8 / 9 / 17', [eog.counts.map((c) => c.count), eog.total], [[8, 9], 17]);
check('dernière ligne et son âge servis', [eog.latestFilingDate, eog.latestAgeDays], ['2022-09-30', 1515]);
check('fenêtre lue et tri-état complete', eog.window, { from: '2020-04-16', to: '2026-11-19', complete: false, extraPages: 2, extraFilings: 2617 });
check('pas vide', eog.empty, false);
check('chaque ligne garde son lien servi', eog.letters.every((l, i) => l.url === PROD.EOG.data.letters[i].url), true);
check('clés distinctes', new Set(eog.letters.map((l) => l.key)).size, 17);
check('phrase d’index incomplet', INCOMPLETE_NOTE(2, 2617), 'Des pages plus anciennes de l’index n’ont pas été lues (2 pages, 2617 dépôts) : rien n’est dit avant le début de la fenêtre.');

// =============================================================================
section('MPWR — un bloc vide se lit dans sa fenêtre');

const mpwr = view(FX.MPWR);
check('vide, total servi à 0', [mpwr.empty, mpwr.total, mpwr.letters.length], [true, 0, 0]);
check('fenêtre depuis le 15/01/2020, incomplète', [mpwr.window.from, mpwr.window.complete], ['2020-01-15', false]);
check('phrase « rien dans la fenêtre lue depuis »', EMPTY_WINDOW('15/01/2020'), 'Rien dans la fenêtre lue depuis le 15/01/2020.');
check('aucune dernière ligne, aucun âge inventé', [mpwr.latestFilingDate, mpwr.latestAgeDays], [null, null]);

// =============================================================================
section('RIO et ARDX — le plus chargé, des courriers seuls');

const rio = view(FX.RIO);
check('RIO : 38 lignes, 18 + 20', [rio.letters.length, rio.counts.map((c) => c.count)], [38, [18, 20]]);
check('RIO : dernière ligne 2015-06-09', rio.latestFilingDate, '2015-06-09');
const ardx = view(FX.ARDX);
check('ARDX : 9 lignes, 4 + 5', [ardx.letters.length, ardx.counts.map((c) => c.count)], [9, [4, 5]]);

// =============================================================================
section('Cas dérivés d’un corps réel');

const complet = clone(FX.MPWR);
Object.assign(complet.data.window, { complete: true, extra_pages_not_fetched: 0, filings_in_extra_pages: 0 });
check('index complet : tri-état vrai', view(complet).window.complete, true);
check('phrase d’index complet existe', typeof COMPLETE_NOTE, 'string');
const illisible = clone(FX.MPWR);
Object.assign(illisible.data.window, { complete: null, covers_from: null, covers_to: null });
check('index illisible : complete null, aucune fenêtre', [view(illisible).window.complete, view(illisible).window.from], [null, null]);
const texte = clone(FX.MPWR);
texte.data.window.complete = 'false';
check('complete non booléen : null, n’affirme rien', view(texte).window.complete, null);
const forme = clone(FX.EOG);
forme.data.letters[0].form = 'FORME_FUTURE';
check('forme inconnue : son code, aucun libellé', [view(forme).letters[0].form, view(forme).letters[0].formLabel], ['FORME_FUTURE', null]);
const sansComptes = clone(FX.MPWR);
delete sansComptes.data.counts;
check('comptes absents : null, jamais 0, et jamais « rien »', [view(sansComptes).total, view(sansComptes).counts.map((c) => c.count), view(sansComptes).empty], [null, [null, null], false]);
const sansAge = clone(FX.EOG);
sansAge.data.latest_age_days = null;
check('âge absent : null', view(sansAge).latestAgeDays, null);

// =============================================================================
section('Le code ne juge pas, ne regroupe pas, ne recompte pas');

const SRC = ['src/components/quality/CommentLettersBlock.jsx', 'src/utils/commentLetters.js', 'src/components/quality/commentLettersLabels.js'];
const stripComments = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/\{\/\*[\s\S]*?\*\/\}/g, '');
const code = SRC.map((f) => stripComments(read(f))).join('\n');
const codeSansListe = code.replace(/export const FORBIDDEN_LETTERS_WORDS = \[[\s\S]*?\];/, '').toLowerCase();
for (const w of FORBIDDEN_LETTERS_WORDS) {
  check(`mot interdit absent : « ${w} »`, codeSansListe.includes(w), false);
}
check('aucun recomptage (filter/reduce sur les lignes)', /letters\.filter\(|reduce\(/.test(code), false);
check('aucun tri des lignes', /\.sort\(/.test(code), false);
check('aucun repli d’un compte sur 0', /(count|total)\w*\s*(\?\?|\|\|)\s*0/.test(code), false);
check('aucun calcul d’âge côté front', /Date\.now\(|new Date\(/.test(code), false);
check('aucune couleur sémantique, icône de validation ni flèche', /semantic-(positive|negative|warning)|TrendBadge|TrendingUp|TrendingDown|ShieldCheck|CheckCircle|BadgeCheck|AlertTriangle|#[0-9a-f]{3,6}\b/i.test(code), false);
check('aucun `Boolean(` sur un tri-état', /Boolean\(/.test(code), false);

// =============================================================================
section('Branchement');

const tab = read('src/pages/ticker-tabs/QualityTab.jsx');
check('bloc importé', /import CommentLettersBlock/.test(tab), true);
check('rendu dans les DEUX états (vide et contenu), après le programme au fil du marché',
  (tab.match(/<AtmProgramBlock view=\{view\} \/>\s*<CommentLettersBlock symbol=\{upperSymbol\} \/>/g) || []).length, 2);
const api = read('src/lib/api.js');
check('famille déclarée', /COMMENT_LETTERS: 'comment-letters'/.test(api), true);
const manifest = read('src/navigation/manifest.js');
check('route déclarée au manifeste', manifest.includes('get(`${T}/comment-letters`)'), true);
check('route sortie de PENDING_ROUTES', /PENDING_ROUTES = \{[\s\S]*?comment-letters[\s\S]*?\n\};/.test(manifest), false);

console.log(`\n${checks - failures}/${checks} vérifications passées`);
process.exit(failures === 0 ? 0 : 1);
