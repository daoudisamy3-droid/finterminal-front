/**
 * Vérification du bloc « Identité déclarée à la SEC » de la Vue d'ensemble
 * (R7-2), sur le bloc `sec_entity` de `/profile` (back #264).
 *
 * Entrées :
 *  - `scripts/fixtures/profile_sec_entity_2026_11_16.json`, sorti de la VRAIE
 *    route `get_profile` du back avec les vrais `read_sec_entity` /
 *    `build_sec_entity` et le vrai `YFinanceService` ; l'index `submissions`
 *    REJOUÉ depuis le gel de la Phase 0 du back (le poste n'a pas de contact
 *    SEC) ; deux pannes SIMULÉES par le rejoueur (MPWR, KEX), nommées dans la
 *    provenance — `gen_profile_sec_entity_2026_11_16.py`.
 *  - `scripts/fixtures/profile_sec_entity_prod_2026_11_16.json`, les blocs
 *    servis par la PRODUCTION (TTAN, SPY, TCEHY), lus au MCP le même jour.
 *
 * Aucun payload n'est écrit à la main : les cas absents (serveur d'avant #264,
 * raison inconnue, listes de longueurs différentes, forme de date inconnue)
 * sont DÉRIVÉS d'un corps réel par une seule modification nommée.
 *
 *     node scripts/check-sec-entity.mjs   code de sortie 0 si tout passe, 1 sinon
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import { extractProfile } from '../src/utils/tickerData.js';
import { fiscalYearEndText, secEntityView } from '../src/utils/secEntity.js';
import {
  FILER_CATEGORY_LABELS,
  FORBIDDEN_SEC_ENTITY_WORDS,
  LISTINGS_REASONS,
  NOT_DECLARED,
  NO_LISTING,
  SEC_ENTITY_REASONS,
} from '../src/components/overview/secEntityLabels.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const read = (rel) => readFileSync(join(HERE, '..', rel), 'utf-8');
const FX = JSON.parse(readFileSync(join(HERE, 'fixtures', 'profile_sec_entity_2026_11_16.json'), 'utf-8'));
const PROD = JSON.parse(readFileSync(join(HERE, 'fixtures', 'profile_sec_entity_prod_2026_11_16.json'), 'utf-8'));
const clone = (o) => JSON.parse(JSON.stringify(o));
// Le hook passe la réponse de `fetchTickerData` à `extractProfile` : même chemin.
const view = (body) => secEntityView(extractProfile(body));
const prodView = (e) =>
  secEntityView({ secEntityServed: true, secEntity: e.sec_entity, secEntityUnavailableReason: e.sec_entity_unavailable_reason });

let failures = 0;
let checks = 0;
function check(label, actual, expected) {
  checks += 1;
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) failures += 1;
  console.log(`${ok ? '  ok  ' : ' FAIL '} ${label}${ok ? '' : `\n         attendu ${JSON.stringify(expected)}\n         obtenu  ${JSON.stringify(actual)}`}`);
}
const section = (t) => console.log(`\n=== ${t}`);
const row = (v, k) => v.rows.find((r) => r.key === k);

// =============================================================================
section('Les fixtures sont celles qu’on croit');

check('neuf symboles et la provenance', Object.keys(FX).filter((k) => !k.startsWith('_')).length, 9);
check('la provenance nomme les deux pannes simulées', /MPWR \(source_unavailable\) et KEX \(empty_submissions\) : pannes SIMULEES/.test(FX._provenance), true);
check('chemin `.info` (FMP sans clé sur le poste)', FX.TTAN.source, 'yfinance');
check('le bloc est sur l’enveloppe, pas dans `data`', ['sec_entity' in FX.TTAN, 'sec_entity' in FX.TTAN.data], [true, false]);
check('TTAN : bloc de la vraie route = bloc de PRODUCTION, champ pour champ', FX.TTAN.sec_entity, PROD.TTAN.sec_entity);
check('TCEHY : même raison que la production', FX.TCEHY.sec_entity_unavailable_reason, PROD.TCEHY.sec_entity_unavailable_reason);
check('symbole inconnu : 404 nu de la route', [FX['ZZZQEXEMPLE.DE']._http_status, FX['ZZZQEXEMPLE.DE'].detail], [404, 'Ticker ZZZQEXEMPLE.DE introuvable']);

// =============================================================================
section('extractProfile recopie l’enveloppe');

const p = extractProfile(FX.TTAN);
check('le profil reste lu dans `data`', [p.symbol, p.companyName, p.currency], ['TTAN', 'ServiceTitan, Inc.', 'USD']);
check('bloc servi', [p.secEntityServed, p.secEntity.cik, p.secEntityUnavailableReason], [true, '0001638826', null]);
const pa = extractProfile(FX['AIXA.DE']);
check('refus : bloc null ET clé servie', [pa.secEntityServed, pa.secEntity, pa.secEntityUnavailableReason], [true, null, 'out_of_coverage']);

// =============================================================================
section('TTAN — fin d’exercice au 31 janvier');

const t = view(FX.TTAN);
check('contenu', t.state, 'content');
check('cinq lignes dans l’ordre fixé', t.rows.map((r) => r.key), ['sic', 'filer_category', 'fiscal_year_end', 'listings', 'state_of_incorporation']);
check('fin d’exercice lue sur la forme ISO servie, jamais supposée en décembre', row(t, 'fiscal_year_end').text, '31 janvier');
check('… la forme brute de la SEC gardée en infobulle', row(t, 'fiscal_year_end').title, '0131');
check('SIC : code (chaîne) et description servie', row(t, 'sic').text, '7372 — Services-Prepackaged Software');
check('statut traduit, texte de la SEC en infobulle', [row(t, 'filer_category').text, row(t, 'filer_category').title], ['Grand déposant accéléré', 'Large accelerated filer']);
check('une place', row(t, 'listings').text, 'TTAN (Nasdaq)');
check('code de constitution servi tel quel', row(t, 'state_of_incorporation').text, 'DE');
check('CIK et base', [t.cik, t.cikBasis], ['0001638826', 'company_tickers_table']);

// =============================================================================
section('RIO, DMRC, RS — servis sans correction');

const r = view(FX.RIO);
check('RIO : deux symboles, deux places, jamais deux places pour un', row(r, 'listings').text, 'RIO (NYSE) · RTPPF (OTC)');
check('RIO : code pays EDGAR « X0 », non traduit', row(r, 'state_of_incorporation').text, 'X0');
check('RIO : 31 décembre', row(r, 'fiscal_year_end').text, '31 décembre');
const d = view(FX.DMRC);
check('DMRC : deux statuts (`<br>` coupé par le back)', row(d, 'filer_category').text, 'Déposant non accéléré · Petite société déclarante');
const s = view(FX.RS);
check('RS : la coquille de la SEC reste telle que servie', row(s, 'sic').text, '5051 — Wholesale-Metals Service Centers & of fices');

// =============================================================================
section('Production — SPY : ni SIC ni statut déclarés');

const spy = prodView(PROD.SPY);
check('SIC null : « non déclaré », jamais un tiret nu', [row(spy, 'sic').text, row(spy, 'sic').declared], [NOT_DECLARED, false]);
check('statut null : « non déclaré »', [row(spy, 'filer_category').text, row(spy, 'filer_category').declared], [NOT_DECLARED, false]);
check('exercice clos le 30 septembre', row(spy, 'fiscal_year_end').text, '30 septembre');
check('les autres champs restent servis', [row(spy, 'listings').text, row(spy, 'state_of_incorporation').text], ['SPY (NYSE)', 'NY']);
check('TTAN de production identique à la vraie route', prodView(PROD.TTAN), view(FX.TTAN));

// =============================================================================
section('Quatre refus, quatre phrases');

for (const [sym, code] of [
  ['AIXA.DE', 'out_of_coverage'],
  ['TCEHY', 'not_in_sec_ticker_table'],
  ['MPWR', 'source_unavailable'],
  ['KEX', 'empty_submissions'],
]) {
  const v = view(FX[sym]);
  check(`${sym} : ${code} → sa phrase`, [v.state, v.reasonCode, v.reasonText], ['refused', code, SEC_ENTITY_REASONS[code]]);
}
check('seule la panne SEC se réessaie', ['AIXA.DE', 'TCEHY', 'MPWR', 'KEX'].map((x) => view(FX[x]).retryable), [false, false, true, false]);
check('quatre phrases distinctes', new Set(Object.values(SEC_ENTITY_REASONS)).size, 4);
check('aucune phrase maison de couverture SEC « limitée »', Object.values(SEC_ENTITY_REASONS).some((x) => /couverture SEC limitée/.test(x)), false);

// =============================================================================
section('Dérivés : chacun une seule modification nommée');

const old = clone(FX.TTAN);
delete old.sec_entity;
delete old.sec_entity_unavailable_reason;
check('serveur d’avant #264 (clé absente) → rien, pas un refus', view(old), { state: 'absent' });
const unk = clone(FX.TCEHY);
unk.sec_entity_unavailable_reason = 'raison_future';
const uv = view(unk);
check('raison inconnue : aucune phrase inventée, code gardé', [uv.state, uv.reasonText, uv.reasonCode], ['refused', null, 'raison_future']);
const mis = clone(FX.RIO);
mis.sec_entity.listings = null;
mis.sec_entity.listings_unavailable_reason = 'tickers_exchanges_length_mismatch';
const mr = row(view(mis), 'listings');
check('listes de longueurs différentes : phrase, aucun appariement', [mr.text, mr.reasonText], [null, LISTINGS_REASONS.tickers_exchanges_length_mismatch]);
const none = clone(FX.TTAN);
none.sec_entity.listings = [];
check('liste vide : « aucune place déclarée »', row(view(none), 'listings').text, NO_LISTING);
const odd = clone(FX.TTAN);
odd.sec_entity.fiscal_year_end = '13XX';
odd.sec_entity.fiscal_year_end_iso = null;
check('forme ISO absente : la forme brute servie, nommée', row(view(odd), 'fiscal_year_end').text, '13XX (forme non reconnue, servie telle quelle)');
const unkCat = clone(FX.TTAN);
unkCat.sec_entity.filer_category = ['Statut futur'];
check('statut inconnu : rendu tel que servi', row(view(unkCat), 'filer_category').text, 'Statut futur');
const zero = clone(FX.TTAN);
zero.sec_entity.sic = '0100';
check('« 0100 » reste « 0100 » (chaîne, pas un nombre)', row(view(zero), 'sic').text.startsWith('0100 '), true);
check('rien → null (chargement)', secEntityView(null), null);

// =============================================================================
section('fiscalYearEndText');

check('29 février (année bissextile de référence)', fiscalYearEndText('--02-29'), '29 février');
check('31 avril n’existe pas → null', fiscalYearEndText('--04-31'), null);
check('forme MMDD brute refusée', fiscalYearEndText('0131'), null);
check('null → null', fiscalYearEndText(null), null);
check('les cinq statuts connus traduits', Object.keys(FILER_CATEGORY_LABELS).length, 5);

// =============================================================================
section('L’onglet : le bloc branché sur la requête du profil');

const code = (src) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/\{\s*\/\*[\s\S]*?\*\/\s*\}/g, '');
const tab = code(read('src/pages/ticker-tabs/OverviewTab.jsx'));
check('le bloc est monté sur la requête du profil', tab.includes('<SecEntityCard query={profileQuery} />'), true);
check('aucun hook de plus : une seule lecture du profil', (tab.match(/useTickerProfile\(/g) ?? []).length, 1);
const card = read('src/components/overview/SecEntityCard.jsx');
check('le chargement passe en premier', card.indexOf('isLoading') < card.indexOf("'refused'"), true);
check('le refus passe AVANT l’erreur', card.indexOf("'refused'") < card.indexOf('isError ||'), true);

// =============================================================================
section('Aucun verdict, aucune couleur directionnelle');

const labelsSrc = read('src/components/overview/secEntityLabels.js').replace(/export const FORBIDDEN_SEC_ENTITY_WORDS = \[[\s\S]*?\];/, '');
const FILES = {
  'secEntityLabels.js': labelsSrc,
  'secEntity.js': read('src/utils/secEntity.js'),
  'SecEntityCard.jsx': card,
};
const wordRe = (w) => new RegExp(`(?<![\\p{L}])${w}(?![\\p{L}])`, 'iu');
check('témoin positif accentué', wordRe('risqué').test('un pari risqué ici'), true);
check('témoin négatif (frontière de mot)', wordRe('bon').test('bonjour, carbone'), false);
check('la liste contient des mots accentués', FORBIDDEN_SEC_ENTITY_WORDS.some((w) => /[éèûà]/.test(w)), true);
for (const [name, src] of Object.entries(FILES)) {
  const c = code(src);
  check(`${name} : aucun mot de jugement`, FORBIDDEN_SEC_ENTITY_WORDS.filter((w) => wordRe(w).test(c)), []);
  check(`${name} : aucune teinte de gain ou de perte`, /semantic-(positive|negative|warning)|TrendingUp|TrendingDown|TrendBadge/.test(c), false);
  check(`${name} : aucune couleur littérale hexadécimale`, /#[0-9a-fA-F]{3,8}\b/.test(c), false);
}
check('aucun tri des places', /\.sort\(/.test(code(FILES['secEntity.js'])), false);
check('le code SIC n’est jamais converti en nombre', /(Number|parseInt|parseFloat)\(\s*(block\.)?sic\b/.test(code(FILES['secEntity.js'])), false);

// =============================================================================
section('Déclaration');
const pkg = JSON.parse(read('package.json'));
check('check:sec-entity déclaré dans package.json', pkg.scripts['check:sec-entity'], 'node scripts/check-sec-entity.mjs');

console.log(`\n${failures === 0 ? 'TOUT PASSE' : `${failures} ÉCHEC(S)`} — ${checks} vérifications`);
process.exit(failures === 0 ? 0 : 1);
