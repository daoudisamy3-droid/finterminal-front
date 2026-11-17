/**
 * Vérification du bloc « Cotation » de Prix & Graphique (R33-2), sur le bloc
 * `listing` de `/profile` (back #337).
 *
 * Entrées :
 *  - `scripts/fixtures/profile_listing_2026_11_17.json`, sorti de la VRAIE
 *    route `get_profile` du back avec les vrais `read_listing` /
 *    `listing_block` et le vrai `YFinanceService` (réseau réel) ; la voie FMP
 *    (EOGF, EOGM) rejoue le corps FMP de production d'EOG ; une panne Yahoo
 *    SIMULÉE (MPWR, EOGM) et quatre `.info` réels d'EOG DÉRIVÉS d'une clé,
 *    nommés dans la provenance — `gen_profile_listing_2026_11_17.py`.
 *  - `scripts/fixtures/profile_listing_prod_2026_11_17.json`, le corps servi
 *    par la PRODUCTION pour EOG, lu au MCP le même jour.
 *
 * Aucun payload n'est écrit à la main : les cas absents (serveur d'avant #337,
 * raison inconnue, forme de date inconnue) sont DÉRIVÉS d'un corps réel par
 * une seule modification nommée.
 *
 *     node scripts/check-listing.mjs   code de sortie 0 si tout passe, 1 sinon
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import { extractProfile } from '../src/utils/tickerData.js';
import { listingView, sessionDateText } from '../src/utils/listing.js';
import {
  BASIS_LABELS,
  FIRST_TRADE_REASONS,
  FORBIDDEN_LISTING_WORDS,
  LISTING_REASONS,
  NOT_SERVED,
} from '../src/components/prices/listingLabels.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const read = (rel) => readFileSync(join(HERE, '..', rel), 'utf-8');
const FX = JSON.parse(readFileSync(join(HERE, 'fixtures', 'profile_listing_2026_11_17.json'), 'utf-8'));
const PROD = JSON.parse(readFileSync(join(HERE, 'fixtures', 'profile_listing_prod_2026_11_17.json'), 'utf-8'));
const clone = (o) => JSON.parse(JSON.stringify(o));
// Le hook passe la réponse de `fetchTickerData` à `extractProfile` : même chemin.
const view = (body) => listingView(extractProfile(body));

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

check('treize cas et la provenance', Object.keys(FX).filter((k) => !k.startsWith('_')).length, 13);
check('la provenance nomme la panne simulée', /panne Yahoo SIMULEE/.test(FX._provenance), true);
check('la provenance nomme les dérivés', /\.info reel d'EOG DERIVE/.test(FX._provenance), true);
check('chemin `.info` (FMP sans clé sur le poste)', FX.EOG.source, 'yfinance');
check('voie FMP rejouée, comme la production', [FX.EOGF.source, PROD.EOG.source], ['fmp', 'fmp']);
check('le bloc est sur l’enveloppe, pas dans `data`', ['listing' in FX.EOG, 'listing' in FX.EOG.data], [true, false]);
check('EOG voie `.info` : bloc = bloc de PRODUCTION, champ pour champ', FX.EOG.listing, PROD.EOG.listing);
check('EOG voie FMP : bloc = bloc de PRODUCTION, champ pour champ', FX.EOGF.listing, PROD.EOG.listing);
check('symbole inconnu : 404 nu de la route', [FX['ZZZQEXEMPLE.DE']._http_status, FX['ZZZQEXEMPLE.DE'].detail], [404, 'Ticker ZZZQEXEMPLE.DE introuvable']);
check('panne totale : 503, le profil entier tombe', FX.MPWR._http_status, 503);

// =============================================================================
section('extractProfile recopie l’enveloppe');

const p = extractProfile(FX.EOGF);
check('le profil reste lu dans `data` (FMP)', [p.symbol, p.companyName], ['EOG', 'EOG Resources, Inc.']);
check('bloc servi', [p.listingServed, p.listing.exchange, p.listingUnavailableReason], [true, 'NYSE', null]);
const pm = extractProfile(FX.EOGM);
check('refus : bloc null ET clé servie', [pm.listingServed, pm.listing, pm.listingUnavailableReason], [true, null, 'source_unavailable']);
check('`ipoDate` FMP reste à part, jamais lu comme première séance', [p.ipoDate, 'first_trade_date' in FX.EOGF.data], ['1989-10-04', false]);

// =============================================================================
section('Cinq places réelles');

for (const [sym, exch, tz, date] of [
  ['EOG', 'NYSE', 'America/New_York', '4 octobre 1989'],
  ['BHP.AX', 'ASX', 'Australia/Sydney', '29 janvier 1988'],
  ['AIXA.DE', 'XETRA', 'Europe/Berlin', '11 novembre 1997'],
  ['6525.T', 'Tokyo', 'Asia/Tokyo', '25 octobre 2023'],
  ['SPY', 'NYSEArca', 'America/New_York', '29 janvier 1993'],
]) {
  const v = view(FX[sym]);
  check(`${sym} : place, fuseau, première séance`, [v.state, ...v.rows.map((r) => r.text)], ['content', exch, tz, date]);
}
const e = view(FX.EOG);
check('trois lignes dans l’ordre fixé', e.rows.map((r) => r.key), ['exchange', 'exchange_timezone', 'first_trade_date']);
check('la date servie en infobulle', row(e, 'first_trade_date').title, '1989-10-04');
check('base de la date dite', [e.basisCode, e.basisText], ['exchange_local_date', BASIS_LABELS.exchange_local_date]);
check('BHP.AX : le jour de Sydney, pas celui d’UTC (28)', row(view(FX['BHP.AX']), 'first_trade_date').text, '29 janvier 1988');
check('le fuseau IANA est servi tel quel, en chasse fixe', [row(e, 'exchange_timezone').text, row(e, 'exchange_timezone').mono], ['America/New_York', true]);

// =============================================================================
section('Première séance non datée : sa raison, jamais un tiret nu');

for (const [sym, code] of [
  ['EOG_SANS_FUSEAU', 'no_exchange_timezone'],
  ['EOG_FUSEAU_INCONNU', 'unknown_timezone'],
  ['EOG_SANS_PREMIERE_SEANCE', 'not_served_by_source'],
]) {
  const r = row(view(FX[sym]), 'first_trade_date');
  check(`${sym} : ${code} → sa phrase`, [r.served, r.reasonCode, r.text], [false, code, FIRST_TRADE_REASONS[code]]);
}
const nt = view(FX.EOG_SANS_FUSEAU);
check('fuseau absent : « non servi », la place reste servie', [row(nt, 'exchange_timezone').text, row(nt, 'exchange').text], [NOT_SERVED, 'NYSE']);
check('fuseau inconnu servi tel quel', row(view(FX.EOG_FUSEAU_INCONNU), 'exchange_timezone').text, 'Europe/Atlantide');
check('trois phrases de date distinctes', new Set(Object.values(FIRST_TRADE_REASONS)).size, 3);

// =============================================================================
section('Trois refus, trois phrases');

check('EOGM : source_unavailable → sa phrase, réessayable', (() => {
  const v = view(FX.EOGM);
  return [v.state, v.reasonCode, v.reasonText, v.retryable];
})(), ['refused', 'source_unavailable', LISTING_REASONS.source_unavailable, true]);
check('EOG_INFO_VIDE : not_served_by_source → sa phrase, définitive', (() => {
  const v = view(FX.EOG_INFO_VIDE);
  return [v.state, v.reasonCode, v.reasonText, v.retryable];
})(), ['refused', 'not_served_by_source', LISTING_REASONS.not_served_by_source, false]);
const nf = clone(FX.EOGM);
nf.listing_unavailable_reason = 'not_found_by_source';
check('not_found_by_source (dérivé d’EOGM, une clé) → sa phrase', view(nf).reasonText, LISTING_REASONS.not_found_by_source);
check('trois phrases distinctes', new Set(Object.values(LISTING_REASONS)).size, 3);

// =============================================================================
section('Dérivés : chacun une seule modification nommée');

const old = clone(FX.EOG);
delete old.listing;
delete old.listing_unavailable_reason;
check('serveur d’avant #337 (clé absente) → rien, pas un refus', view(old), { state: 'absent' });
const unk = clone(FX.EOGM);
unk.listing_unavailable_reason = 'raison_future';
const uv = view(unk);
check('raison inconnue : aucune phrase inventée, code gardé', [uv.state, uv.reasonText, uv.reasonCode], ['refused', null, 'raison_future']);
const odd = clone(FX.EOG);
odd.listing.first_trade_date = '1989-10';
check('forme de date inconnue : servie telle quelle, jamais devinée', row(view(odd), 'first_trade_date').text, '1989-10');
const unkTr = clone(FX.EOG_SANS_FUSEAU);
unkTr.listing.first_trade_date_unavailable_reason = 'raison_future';
const ur = row(view(unkTr), 'first_trade_date');
check('raison de date inconnue : code gardé, aucune phrase', [ur.text, ur.reasonCode], [null, 'raison_future']);
const unkBasis = clone(FX.EOG);
unkBasis.listing.first_trade_date_basis = 'base_future';
check('base inconnue : code gardé, aucune phrase', [view(unkBasis).basisText, view(unkBasis).basisCode], [null, 'base_future']);
check('rien → null (chargement)', listingView(null), null);

// =============================================================================
section('sessionDateText');

check('29 février 2024 (bissextile)', sessionDateText('2024-02-29'), '29 février 2024');
check('29 février 2023 n’existe pas → null', sessionDateText('2023-02-29'), null);
check('horodatage refusé (pas une date de séance)', sessionDateText('1989-10-04T00:00:00Z'), null);
check('null → null', sessionDateText(null), null);
// Le jour servi ne bouge pas avec le fuseau du lecteur : construit et écrit en UTC.
check('1er janvier écrit 1er janvier', sessionDateText('2000-01-01'), '1 janvier 2000');

// =============================================================================
section('L’onglet : le bloc branché sur la requête du profil');

const code = (src) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/\{\s*\/\*[\s\S]*?\*\/\s*\}/g, '');
const tab = code(read('src/pages/ticker-tabs/PricesTab.jsx'));
check('le bloc est monté sur la requête du profil', tab.includes('<ListingCard query={profileQuery} />'), true);
check('aucun hook de plus : une seule lecture du profil', (tab.match(/useTickerProfile\(/g) ?? []).length, 1);
check('le bloc suit le graphique', tab.indexOf('<PricesChart') < tab.indexOf('<ListingCard'), true);
const card = read('src/components/prices/ListingCard.jsx');
check('le chargement passe en premier', card.indexOf('isLoading') < card.indexOf("'refused'"), true);
check('le refus passe AVANT l’erreur', card.indexOf("'refused'") < card.indexOf('isError ||'), true);
const logic = code(read('src/utils/listing.js'));
check('aucune lecture d’`ipoDate` dans le bloc', /ipoDate/.test(logic) || /ipoDate/.test(code(card)), false);
check('aucune conversion vers le fuseau du lecteur', /toLocale(Date)?String|getTimezoneOffset|new Date\(iso\)/.test(logic), false);

// =============================================================================
section('Aucun verdict, aucune couleur directionnelle');

const labelsSrc = read('src/components/prices/listingLabels.js').replace(/export const FORBIDDEN_LISTING_WORDS = \[[\s\S]*?\];/, '');
const FILES = {
  'listingLabels.js': labelsSrc,
  'listing.js': read('src/utils/listing.js'),
  'ListingCard.jsx': card,
};
const wordRe = (w) => new RegExp(`(?<![\\p{L}])${w}(?![\\p{L}])`, 'iu');
check('témoin positif accentué', wordRe('risqué').test('un pari risqué ici'), true);
check('témoin négatif (frontière de mot)', wordRe('bon').test('bonjour, carbone'), false);
check('la liste contient des mots accentués', FORBIDDEN_LISTING_WORDS.some((w) => /[éèûà]/.test(w)), true);
for (const [name, src] of Object.entries(FILES)) {
  const c = code(src);
  check(`${name} : aucun mot de jugement`, FORBIDDEN_LISTING_WORDS.filter((w) => wordRe(w).test(c)), []);
  check(`${name} : aucune teinte de gain ou de perte`, /semantic-(positive|negative|warning)|TrendingUp|TrendingDown|TrendBadge/.test(c), false);
  check(`${name} : aucune couleur littérale hexadécimale`, /#[0-9a-fA-F]{3,8}\b/.test(c), false);
}

// =============================================================================
section('Déclaration');
const pkg = JSON.parse(read('package.json'));
check('check:listing déclaré dans package.json', pkg.scripts['check:listing'], 'node scripts/check-listing.mjs');

console.log(`\n${failures === 0 ? 'TOUT PASSE' : `${failures} ÉCHEC(S)`} — ${checks} vérifications`);
process.exit(failures === 0 ? 0 : 1);
