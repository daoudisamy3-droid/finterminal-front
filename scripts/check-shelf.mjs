/**
 * Vérification du bloc « Étagères d'émission en vigueur » de l'onglet Qualité
 * (R13-2), sur le bloc `shelf_registration` de `/quality` (back #291).
 *
 * Entrées :
 *  - `scripts/fixtures/quality_shelf_2026_11_16.json`, sorti de la VRAIE route
 *    `get_quality_scores` du back avec les vrais `read_shelf_registration` /
 *    `build_shelf_registration` et le vrai `YFinanceService` ; index REJOUÉS
 *    depuis les gels du back (le poste n'a pas de contact SEC) ; pannes et cas
 *    dérivés nommés dans `_provenance` — `gen_quality_shelf_2026_11_16.py`.
 *  - `scripts/fixtures/quality_shelf_prod_2026_11_16.json`, le bloc servi par la
 *    PRODUCTION pour EOG, lu au MCP le même jour.
 *
 * Aucun payload écrit à la main : les cas absents (serveur d'avant #291, raison
 * ou valeur inconnue, drapeau de complétude non booléen) sont DÉRIVÉS d'un corps
 * réel par une seule modification nommée.
 *
 *     node scripts/check-shelf.mjs   code de sortie 0 si tout passe, 1 sinon
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import { qualityView } from '../src/utils/quality.js';
import { shelfView } from '../src/utils/shelfRegistration.js';
import {
  EMPTY_COMPLETE,
  EMPTY_COMPLETENESS_UNKNOWN,
  EMPTY_INCOMPLETE,
  FORBIDDEN_SHELF_WORDS,
  LIMIT_REASONS,
  SHELF_MEANINGS,
  SHELF_REASONS,
} from '../src/components/quality/shelfLabels.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const read = (rel) => readFileSync(join(HERE, '..', rel), 'utf-8');
const FX = JSON.parse(readFileSync(join(HERE, 'fixtures', 'quality_shelf_2026_11_16.json'), 'utf-8'));
const PROD = JSON.parse(readFileSync(join(HERE, 'fixtures', 'quality_shelf_prod_2026_11_16.json'), 'utf-8'));
const clone = (o) => JSON.parse(JSON.stringify(o));
const view = (body) => shelfView(qualityView(body));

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

check('onze cas et la provenance', Object.keys(FX).filter((k) => !k.startsWith('_')).length, 11);
check('la provenance nomme les cas simulés et dérivés',
  ['MPWR (source_unavailable) et KEX', 'DMRC_SANS_AVIS : DMRC sans ses lignes EFFECT', 'TMDX_INCOMPLET : TMDX avec une page'].every((s) => FX._provenance.includes(s)), true);
check('le bloc est sur l’enveloppe, pas dans `data`', ['shelf_registration' in FX.EOG, 'shelf_registration' in FX.EOG.data], [true, false]);
check('EOG : bloc de la vraie route = bloc de PRODUCTION, champ pour champ', FX.EOG.shelf_registration, PROD.EOG.shelf_registration);

// =============================================================================
section('qualityView recopie l’enveloppe');

const q = qualityView(FX.EOG);
check('bloc servi', [q.shelfServed, q.shelf.registrations.length, q.shelfUnavailableReason], [true, 1, null]);
const qa = qualityView(FX['AIXA.DE']);
check('refus : bloc null ET clé servie', [qa.shelfServed, qa.shelf, qa.shelfUnavailableReason], [true, null, 'out_of_coverage']);
check('les scores restent servis sur un refus d’étagère', Array.isArray(qa.years) && qa.years.length > 0, true);

// =============================================================================
section('EOG — une étagère automatique');

const eog = view(FX.EOG);
check('contenu, une ligne', [eog.state, eog.rows.length, eog.empty], ['content', 1, false]);
check('ligne telle que servie', [eog.rows[0].form, eog.rows[0].filingDate, eog.rows[0].effectiveDate, eog.rows[0].limitDate, eog.rows[0].automatic],
  ['S-3ASR', '2024-12-20', '2024-12-20', '2027-12-20', true]);
check('base de la date d’effet traduite', eog.rows[0].basisText, 'effective au dépôt (étagère automatique)');
check('le sens servi est traduit en capacité', eog.meaningText, SHELF_MEANINGS.capacity_to_issue_not_an_issuance);
check('la règle et la fenêtre sont celles du payload', [eog.rule, eog.windowStart, eog.asOf], ['17 CFR 230.415(a)(5)', '2023-11-16', '2026-11-16']);
check('production : même lecture', shelfView({ shelfServed: true, shelf: PROD.EOG.shelf_registration, shelfUnavailableReason: PROD.EOG.shelf_registration_unavailable_reason }).rows, eog.rows);

// =============================================================================
section('Autres titres');

const mstr = view(FX.MSTR);
check('MSTR : deux étagères, ordre SERVI conservé', mstr.rows.map((r) => r.filingDate), ['2025-01-27', '2024-08-01']);
check('MSTR : une limite par ligne', mstr.rows.map((r) => r.limitDate), ['2028-01-27', '2027-08-01']);
const rio = view(FX.RIO);
check('RIO : forme F-3ASR traduite', [rio.rows[0].form, rio.rows[0].formText.startsWith('F-3ASR')], ['F-3ASR', true]);
const dmrc = view(FX.DMRC);
check('DMRC : S-3 non automatique, effet = premier avis', [dmrc.rows[0].form, dmrc.rows[0].automatic, dmrc.rows[0].effectiveDate, dmrc.rows[0].basisText],
  ['S-3', false, '2026-07-13', 'premier avis d’effet du même dossier']);
const sans = view(FX.DMRC_SANS_AVIS);
check('DMRC sans avis : effet et limite null, raison traduite',
  [sans.rows[0].effectiveDate, sans.rows[0].limitDate, sans.rows[0].limitReasonCode, sans.rows[0].limitReasonText],
  [null, null, 'no_effect_notice_in_index', LIMIT_REASONS.no_effect_notice_in_index]);

// =============================================================================
section('Liste vide : « aucune » seulement si l’index est complet');

const vide = view(FX.TMDX);
check('TMDX : vide + index complet → « aucune étagère »', [vide.empty, vide.completeness, vide.emptyText], [true, 'complete', EMPTY_COMPLETE]);
const inc = view(FX.TMDX_INCOMPLET);
check('index incomplet : la phrase ne dit PAS « aucune »', [inc.empty, inc.completeness, inc.emptyText], [true, 'incomplete', EMPTY_INCOMPLETE]);
const nonBool = clone(FX.TMDX);
nonBool.shelf_registration.index_complete_for_window = 'true';
const nb = view(nonBool);
check('drapeau non booléen : ni complet ni incomplet', [nb.completeness, nb.emptyText], ['unknown', EMPTY_COMPLETENESS_UNKNOWN]);
const absentFlag = clone(FX.TMDX);
delete absentFlag.shelf_registration.index_complete_for_window;
check('drapeau absent : même issue', view(absentFlag).completeness, 'unknown');

// =============================================================================
section('Refus : une phrase par raison, refus avant erreur');

const aixa = view(FX['AIXA.DE']);
check('hors couverture', [aixa.state, aixa.reasonCode, aixa.reasonText, aixa.retryable], ['refused', 'out_of_coverage', SHELF_REASONS.out_of_coverage, false]);
const mp = view(FX.MPWR);
check('SEC muette : seule raison à relancer', [mp.reasonCode, mp.reasonText, mp.retryable], ['source_unavailable', SHELF_REASONS.source_unavailable, true]);
const kex = view(FX.KEX);
check('index vide', [kex.reasonCode, kex.reasonText, kex.retryable], ['empty_submissions', SHELF_REASONS.empty_submissions, false]);
const inconnue = clone(FX.KEX);
inconnue.shelf_registration_unavailable_reason = 'raison_future';
const inc2 = view(inconnue);
check('raison inconnue : son code, aucune phrase', [inc2.reasonCode, inc2.reasonText, inc2.retryable], ['raison_future', null, false]);
check('quatre raisons, quatre phrases distinctes', new Set(Object.values(SHELF_REASONS)).size, 4);

// =============================================================================
section('Cas dérivés d’un corps réel');

const avant = clone(FX.EOG);
delete avant.shelf_registration;
delete avant.shelf_registration_unavailable_reason;
check('serveur d’avant #291 (clé absente) : rien', view(avant), { state: 'absent' });
const sensInconnu = clone(FX.EOG);
sensInconnu.shelf_registration.meaning = 'autre_sens';
const si = view(sensInconnu);
check('sens inconnu : aucune phrase', [si.meaningCode, si.meaningText], ['autre_sens', null]);
const baseInconnue = clone(FX.EOG);
baseInconnue.shelf_registration.registrations[0].effective_date_basis = 'base_future';
const bi = view(baseInconnue).rows[0];
check('base inconnue : son code, aucune phrase', [bi.basisCode, bi.basisText], ['base_future', null]);
const formeInconnue = clone(FX.EOG);
formeInconnue.shelf_registration.registrations[0].form = 'S-3D';
check('forme inconnue : telle que servie', view(formeInconnue).rows[0].formText, 'S-3D');
check('réponse nulle : rien', shelfView(null), null);

// =============================================================================
section('Le code ne juge pas, ne calcule pas, ne dit pas « dilution »');

const SRC = ['src/components/quality/ShelfBlock.jsx', 'src/utils/shelfRegistration.js', 'src/components/quality/shelfLabels.js'];
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
const code = SRC.map((f) => strip(read(f))).join('\n');
// Les mots interdits sont cherchés dans le code SANS le tableau qui les liste.
const codeSansListe = code.replace(/export const FORBIDDEN_SHELF_WORDS = \[[\s\S]*?\];/, '').toLowerCase();
for (const w of FORBIDDEN_SHELF_WORDS) {
  check(`mot interdit absent : « ${w} »`, codeSansListe.includes(w), false);
}
check('aucune date calculée (la limite est servie)', /new Date\(|Date\.now|setFullYear|addYears|addMonths/.test(code), false);
check('aucune couleur sémantique ni flèche de tendance', /semantic-(positive|negative)|TrendBadge|TrendingUp|TrendingDown|#[0-9a-f]{3,6}\b/i.test(code), false);
check('aucun `Boolean(` sur le tri-état', /Boolean\(/.test(code), false);

// =============================================================================
section('Branchement dans l’onglet');

const tab = read('src/pages/ticker-tabs/QualityTab.jsx');
check('ShelfBlock importé et rendu dans les deux états', [/import ShelfBlock/.test(tab), (tab.match(/<ShelfBlock view=\{view\} \/>/g) || []).length], [true, 2]);

console.log(`\n${checks - failures}/${checks} vérifications passées`);
process.exit(failures === 0 ? 0 : 1);
