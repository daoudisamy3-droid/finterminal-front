/**
 * Vérification du bloc « Auditeur et contrôle interne » de l'onglet Qualité
 * (R12-2), sur le bloc `auditor` de `/quality` (back #500).
 *
 * Entrées :
 *  - `scripts/fixtures/quality_auditor_2026_11_23.json`, sorti de la VRAIE route
 *    `/quality?years=1` du back, application montée dans le processus, vrais
 *    `EDGARService` (contact SEC du poste) et `YFinanceService` —
 *    `gen_quality_auditor_2026_11_23.py`. RIO y sort `source_unavailable` :
 *    sa lecture a dépassé deux fois le plafond de 10 s depuis le poste.
 *  - `scripts/fixtures/quality_auditor_prod_2026_11_23.json`, les blocs servis
 *    par la PRODUCTION pour RIO (deux auditeurs) et EOG, lus au MCP le même jour.
 *
 * Aucun payload écrit à la main : les cas absents (serveur d'avant #500, raison
 * ou valeur inconnue, champ non déposé) sont DÉRIVÉS d'un corps réel par une
 * seule modification nommée.
 *
 *     node scripts/check-auditor.mjs   code de sortie 0 si tout passe, 1 sinon
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import { qualityView } from '../src/utils/quality.js';
import { auditorView } from '../src/utils/auditor.js';
import {
  AUDITOR_REASONS,
  CIK_BASIS_LABELS,
  FIELD_REASONS,
  FORBIDDEN_AUDITOR_WORDS,
  ICFR_FALSE,
  ICFR_TRUE,
} from '../src/components/quality/auditorLabels.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const read = (rel) => readFileSync(join(HERE, '..', rel), 'utf-8');
const FX = JSON.parse(readFileSync(join(HERE, 'fixtures', 'quality_auditor_2026_11_23.json'), 'utf-8'));
const PROD = JSON.parse(readFileSync(join(HERE, 'fixtures', 'quality_auditor_prod_2026_11_23.json'), 'utf-8'));
const clone = (o) => JSON.parse(JSON.stringify(o));
const view = (body) => auditorView(qualityView(body));
// Le corps EOG de la vraie route avec le bloc de production d'un autre titre.
const withBlock = (sym) => {
  const b = clone(FX.EOG);
  b.auditor = clone(PROD[sym].auditor);
  b.auditor_unavailable_reason = PROD[sym].auditor_unavailable_reason;
  return b;
};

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

check('sept cas et la provenance', Object.keys(FX).filter((k) => !k.startsWith('_')).length, 7);
check('la provenance nomme la vraie route et le contact SEC', ['vraie route', 'contact SEC du poste'].every((s) => FX._provenance.includes(s)), true);
check('le bloc est sur l’enveloppe, pas dans `data`', ['auditor' in FX.EOG, 'auditor' in FX.EOG.data], [true, false]);
check('EOG : bloc de la vraie route = bloc de PRODUCTION, champ pour champ', FX.EOG.auditor, PROD.EOG.auditor);
check('RIO : la vraie route depuis le poste a dépassé le plafond', [FX.RIO.auditor, FX.RIO.auditor_unavailable_reason], [null, 'source_unavailable']);

// =============================================================================
section('qualityView recopie l’enveloppe');

const q = qualityView(FX.EOG);
check('bloc servi', [q.auditorServed, q.auditor.auditors.length, q.auditorUnavailableReason], [true, 1, null]);
const qa = qualityView(FX['AIXA.DE']);
check('refus : bloc null ET clé servie', [qa.auditorServed, qa.auditor, qa.auditorUnavailableReason], [true, null, 'out_of_coverage']);
check('les scores restent servis sur un refus d’auditeur', Array.isArray(qa.years) && qa.years.length > 0, true);
check('les étagères restent lues à côté', qa.shelfServed, true);

// =============================================================================
section('EOG — un auditeur, attestation déposée à vrai');

const eog = view(FX.EOG);
check('contenu, un auditeur', [eog.state, eog.auditors.length, eog.empty, eog.several], ['content', 1, false, false]);
check('auditeur tel que servi', [eog.auditors[0].name, eog.auditors[0].firmId, eog.auditors[0].location],
  ['DELOITTE & TOUCHE LLP', '34', 'Houston, Texas']);
check('rapport tel que servi', [eog.form, eog.reportDate, eog.filingDate, eog.accession],
  ['10-K', '2025-12-31', '2026-02-24', '0000821189-26-000054']);
check('forme traduite', eog.formText, '10-K (rapport annuel)');
check('attestation vraie', [eog.icfr.state, eog.icfr.text], ['true', ICFR_TRUE]);
check('CIK de la table : aucune phrase', [eog.cikBasisCode, eog.cikBasisText, eog.cikBasisKnown], ['company_tickers_table', null, true]);
check('lien EDGAR servi', eog.edgarUrl, 'https://www.sec.gov/Archives/edgar/data/821189/0000821189-26-000054-index.html');

// =============================================================================
section('RIO (production) — deux auditeurs, ordre servi');

const rio = view(withBlock('RIO'));
check('deux auditeurs, dans l’ordre servi', rio.auditors.map((r) => [r.name, r.firmId, r.location]),
  [['KPMG LLP', '1118', 'London, United Kingdom'], ['KPMG', '1020', 'Perth, Australia']]);
check('plusieurs auditeurs : signalé', rio.several, true);
check('20-F traduit', rio.formText, '20-F (rapport annuel, émetteur étranger)');
check('deux clés distinctes', new Set(rio.auditors.map((r) => r.key)).size, 2);

// =============================================================================
section('DMRC et XOM — attestation à faux, CIK déclarant');

const dmrc = view(FX.DMRC);
check('DMRC : attestation fausse DÉPOSÉE, pas une absence', [dmrc.icfr.state, dmrc.icfr.text, dmrc.icfr.reasonCode], ['false', ICFR_FALSE, null]);
check('DMRC : CIK déclarant dit', [dmrc.cikBasisCode, dmrc.cikBasisText], ['reporting_cik', CIK_BASIS_LABELS.reporting_cik]);
const xom = view(FX.XOM);
check('XOM : CIK déclarant, rapport lu sous 0000034088', [xom.cikBasisCode, FX.XOM.auditor.report.cik], ['reporting_cik', '0000034088']);
const crwd = view(FX.CRWD);
check('CRWD : exercice clos en janvier, lu tel que servi', crwd.reportDate, '2026-01-31');

// =============================================================================
section('Champs absents : leur raison, jamais un tiret nu');

const nonDepose = clone(FX.EOG);
nonDepose.auditor.icfr_auditor_attestation = null;
nonDepose.auditor.icfr_auditor_attestation_unavailable_reason = 'not_filed';
const nd = view(nonDepose);
check('attestation non déposée : absence + raison traduite', [nd.icfr.state, nd.icfr.reasonCode, nd.icfr.text], ['absent', 'not_filed', FIELD_REASONS.not_filed]);
const contradiction = clone(FX.EOG);
contradiction.auditor.icfr_auditor_attestation = null;
contradiction.auditor.icfr_auditor_attestation_unavailable_reason = 'conflicting_values';
check('valeurs contradictoires : leur phrase', view(contradiction).icfr.text, FIELD_REASONS.conflicting_values);
const nonBool = clone(FX.EOG);
nonBool.auditor.icfr_auditor_attestation = 'true';
check('attestation non booléenne : ni vraie ni fausse', view(nonBool).icfr.state, 'absent');
const sansAuditeur = clone(FX.EOG);
sansAuditeur.auditor.auditors = [];
sansAuditeur.auditor.auditors_unavailable_reason = 'not_filed';
const sa = view(sansAuditeur);
check('aucun auditeur nommé : liste vide + raison', [sa.empty, sa.auditorsReasonCode, sa.auditorsReasonText], [true, 'not_filed', FIELD_REASONS.not_filed]);
const lieuVide = clone(FX.EOG);
lieuVide.auditor.auditors[0].location = null;
check('lieu null : null, jamais une chaîne vide', view(lieuVide).auditors[0].location, null);

// =============================================================================
section('Refus : une phrase par raison, refus avant erreur');

const aixa = view(FX['AIXA.DE']);
check('hors couverture', [aixa.state, aixa.reasonCode, aixa.reasonText, aixa.retryable], ['refused', 'out_of_coverage', AUDITOR_REASONS.out_of_coverage, false]);
const rioRoute = view(FX.RIO);
check('SEC muette (RIO depuis le poste) : seule raison à relancer', [rioRoute.reasonCode, rioRoute.reasonText, rioRoute.retryable], ['source_unavailable', AUDITOR_REASONS.source_unavailable, true]);
check('symbole inconnu : la route entière sort en 404, pas le bloc', FX.ZZZZQ._http_status, 404);
const inconnue = clone(FX['AIXA.DE']);
inconnue.auditor_unavailable_reason = 'raison_future';
const ri = view(inconnue);
check('raison inconnue : son code, aucune phrase', [ri.reasonCode, ri.reasonText, ri.retryable], ['raison_future', null, false]);
check('huit raisons, huit phrases distinctes', new Set(Object.values(AUDITOR_REASONS)).size, 8);
check('les huit raisons du back sont traduites', Object.keys(AUDITOR_REASONS).sort(), [
  'annual_report_outside_recent_index', 'empty_submissions', 'no_annual_report_filed', 'no_xbrl_in_report',
  'not_in_sec_ticker_table', 'out_of_coverage', 'report_unreadable', 'source_unavailable',
]);

// =============================================================================
section('Cas dérivés d’un corps réel');

const avant = clone(FX.EOG);
delete avant.auditor;
delete avant.auditor_unavailable_reason;
check('serveur d’avant #500 (clé absente) : rien', view(avant), { state: 'absent' });
const baseInconnue = clone(FX.EOG);
baseInconnue.auditor.cik_basis = 'base_future';
const bi = view(baseInconnue);
check('base de CIK inconnue : son code, aucune phrase', [bi.cikBasisCode, bi.cikBasisText, bi.cikBasisKnown], ['base_future', null, false]);
const formeInconnue = clone(FX.EOG);
formeInconnue.auditor.report.form = '10-KT';
check('forme inconnue : telle que servie', view(formeInconnue).formText, '10-KT');
check('réponse nulle : rien', auditorView(null), null);

// =============================================================================
section('Le code ne juge pas et ne complète rien');

const SRC = ['src/components/quality/AuditorBlock.jsx', 'src/utils/auditor.js', 'src/components/quality/auditorLabels.js'];
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
const code = SRC.map((f) => strip(read(f))).join('\n');
const codeSansListe = code.replace(/export const FORBIDDEN_AUDITOR_WORDS = \[[\s\S]*?\];/, '').toLowerCase();
for (const w of FORBIDDEN_AUDITOR_WORDS) {
  check(`mot interdit absent : « ${w} »`, codeSansListe.includes(w), false);
}
check('aucune couleur sémantique ni flèche de tendance', /semantic-(positive|negative)|TrendBadge|TrendingUp|TrendingDown|#[0-9a-f]{3,6}\b/i.test(code), false);
check('aucun `Boolean(` sur le tri-état', /Boolean\(/.test(code), false);
check('aucune comparaison de cabinet par le nom', /\.name\s*===|toLowerCase\(\)\s*===/.test(code), false);
check('aucune icône de validation (ni coche ni bouclier)', /ShieldCheck|CheckCircle|BadgeCheck/.test(code), false);

// =============================================================================
section('Branchement dans l’onglet');

const tab = read('src/pages/ticker-tabs/QualityTab.jsx');
check('AuditorBlock importé et rendu dans les deux états', [/import AuditorBlock/.test(tab), (tab.match(/<AuditorBlock view=\{view\} \/>/g) || []).length], [true, 2]);

console.log(`\n${checks - failures}/${checks} vérifications passées`);
process.exit(failures === 0 ? 0 : 1);
